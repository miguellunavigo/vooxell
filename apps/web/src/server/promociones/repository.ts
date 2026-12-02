import 'server-only';
import { getConfig } from '@/config/env';
import { todayInTimeZone, toIsoDate } from '@/lib/dates';
import type {
  FiltrosPromocion,
  PromocionInput,
  TipoPromocion,
  Vigencia,
} from '@/features/promociones/schema';
import type {
  Categoria,
  HistorialEntrada,
  PaginaResultado,
  Producto,
  Promocion,
  SnapshotPromocion,
} from '@/features/promociones/types';
import { execProc, sql } from '@/server/db';
import { AppError, toAppError } from '@/server/errors';

/* ------------------------------------------------------ filas de la BD */

interface PromocionRow {
  id: number;
  codigo: string;
  nombre: string;
  categoria_id: number;
  categoria_nombre: string;
  tipo: TipoPromocion;
  parametros: string;
  vigente_desde: Date;
  vigente_hasta: Date;
  activo: boolean;
  estado_vigencia: Vigencia;
  version: Buffer;
  creado_por: string;
  creado_en: Date;
  actualizado_por: string;
  actualizado_en: Date;
}

interface CategoriaRow {
  id: number;
  codigo: string;
  nombre: string;
}

interface ProductoRow {
  id: number;
  sku: string;
  nombre: string;
  categoria_id: number;
  precio_base: number;
}

interface HistorialRow {
  id: number;
  operacion: 'CREAR' | 'ACTUALIZAR';
  valores_anteriores: string | null;
  valores_nuevos: string;
  usuario: string;
  fecha: Date;
}

function toPromocion(row: PromocionRow): Promocion {
  return {
    id: row.id,
    codigo: row.codigo,
    nombre: row.nombre,
    categoriaId: row.categoria_id,
    categoriaNombre: row.categoria_nombre,
    // La BD garantiza (CHECK) que los parámetros corresponden al tipo.
    tipo: row.tipo,
    parametros: JSON.parse(row.parametros),
    vigenteDesde: toIsoDate(row.vigente_desde),
    vigenteHasta: toIsoDate(row.vigente_hasta),
    activo: row.activo,
    estadoVigencia: row.estado_vigencia,
    version: row.version.toString('hex'),
    creadoPor: row.creado_por,
    creadoEn: row.creado_en.toISOString(),
    actualizadoPor: row.actualizado_por,
    actualizadoEn: row.actualizado_en.toISOString(),
  } as Promocion;
}

/** DATE de SQL a partir de `YYYY-MM-DD` (medianoche UTC, coherente con useUTC). */
function sqlDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function hoy(): Date {
  return sqlDate(todayInTimeZone(getConfig().timeZone));
}

/** Parámetros comunes de crear/actualizar. */
function datosPromocion(input: PromocionInput) {
  return {
    codigo: { type: sql.VarChar(30), value: input.codigo.trim().toUpperCase() },
    nombre: { type: sql.NVarChar(150), value: input.nombre.trim() },
    categoria_id: { type: sql.Int, value: input.categoriaId },
    tipo: { type: sql.VarChar(20), value: input.tipo },
    parametros: { type: sql.NVarChar(4000), value: JSON.stringify(input.parametros) },
    vigente_desde: { type: sql.Date, value: sqlDate(input.vigenteDesde) },
    vigente_hasta: { type: sql.Date, value: sqlDate(input.vigenteHasta) },
    activo: { type: sql.Bit, value: input.activo },
    usuario: { type: sql.NVarChar(100), value: getConfig().auditUser },
    hoy: { type: sql.Date, value: hoy() },
  };
}

/* ------------------------------------------------------------ consultas */

export async function listarPromociones(
  filtros: FiltrosPromocion,
): Promise<PaginaResultado<Promocion>> {
  const { rows, output } = await execProc<PromocionRow>(
    'dbo.usp_promocion_listar',
    {
      categoria_id: { type: sql.Int, value: filtros.categoria ?? null },
      tipo: { type: sql.VarChar(20), value: filtros.tipo ?? null },
      activo: {
        type: sql.Bit,
        value: filtros.activo === undefined ? null : filtros.activo === 'true',
      },
      vigencia: { type: sql.VarChar(10), value: filtros.vigencia ?? null },
      busqueda: { type: sql.NVarChar(100), value: filtros.q ?? null },
      hoy: { type: sql.Date, value: hoy() },
      pagina: { type: sql.Int, value: filtros.page },
      tamano_pagina: { type: sql.Int, value: filtros.pageSize },
    },
    { total_registros: sql.Int },
  );

  return {
    items: rows.map(toPromocion),
    total: Number(output.total_registros ?? 0),
    page: filtros.page,
    pageSize: filtros.pageSize,
  };
}

export async function obtenerPromocion(id: number): Promise<Promocion | null> {
  const { rows } = await execProc<PromocionRow>('dbo.usp_promocion_obtener', {
    id: { type: sql.Int, value: id },
    hoy: { type: sql.Date, value: hoy() },
  });
  const row = rows[0];
  return row ? toPromocion(row) : null;
}

export async function crearPromocion(input: PromocionInput): Promise<Promocion> {
  const { rows } = await execProc<PromocionRow>('dbo.usp_promocion_crear', datosPromocion(input));
  const row = rows[0];
  if (!row) throw new Error('usp_promocion_crear no devolvió la promoción creada.');
  return toPromocion(row);
}

/**
 * Actualiza con control de concurrencia. Si otra persona guardó antes, el SP
 * lanza 50003 y aquí se adjunta la versión actual para que la pantalla
 * muestre el conflicto en lugar de sobrescribir.
 */
export async function actualizarPromocion(
  id: number,
  version: string,
  input: PromocionInput,
): Promise<Promocion> {
  try {
    const { rows } = await execProc<PromocionRow>('dbo.usp_promocion_actualizar', {
      id: { type: sql.Int, value: id },
      version: { type: sql.VarBinary(8), value: Buffer.from(version, 'hex') },
      ...datosPromocion(input),
    });
    const row = rows[0];
    if (!row) throw new Error('usp_promocion_actualizar no devolvió la promoción.');
    return toPromocion(row);
  } catch (error) {
    const appError = toAppError(error);
    if (appError.code === 'CONFLICTO_CONCURRENCIA') {
      const actual = await obtenerPromocion(id);
      throw new AppError(appError.code, appError.message, appError.status, { actual });
    }
    throw error;
  }
}

export async function historialPromocion(id: number): Promise<HistorialEntrada[]> {
  const { rows } = await execProc<HistorialRow>('dbo.usp_promocion_historial', {
    promocion_id: { type: sql.Int, value: id },
  });
  return rows.map((row) => ({
    id: Number(row.id),
    operacion: row.operacion,
    usuario: row.usuario,
    fecha: row.fecha.toISOString(),
    anteriores: row.valores_anteriores
      ? (JSON.parse(row.valores_anteriores) as SnapshotPromocion)
      : null,
    nuevos: JSON.parse(row.valores_nuevos) as SnapshotPromocion,
  }));
}

/* ------------------------------------------------------------ catálogos */

export async function listarCategorias(): Promise<Categoria[]> {
  const { rows } = await execProc<CategoriaRow>('dbo.usp_categoria_listar');
  return rows.map(({ id, codigo, nombre }) => ({ id, codigo, nombre }));
}

export async function listarProductos(): Promise<Producto[]> {
  const { rows } = await execProc<ProductoRow>('dbo.usp_producto_listar');
  return rows.map((row) => ({
    id: row.id,
    sku: row.sku,
    nombre: row.nombre,
    categoriaId: row.categoria_id,
    precioBase: Number(row.precio_base),
  }));
}
