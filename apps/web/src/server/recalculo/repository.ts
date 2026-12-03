import 'server-only';
import { getConfig } from '@/config/env';
import type { PaginaResultado } from '@/features/promociones/types';
import type { EjecucionRecalculo, EstadoRecalculo } from '@/features/recalculo/types';
import { execProc, sql } from '@/server/db';

interface EjecucionRow {
  id: number;
  estado: EstadoRecalculo;
  progreso: number;
  iniciado_por: string;
  inicio: Date;
  fin: Date | null;
  productos_procesados: number;
  productos_total: number;
  mensaje: string | null;
  actualizado_en: Date;
  activa: boolean;
}

function toEjecucion(row: EjecucionRow): EjecucionRecalculo {
  return {
    id: row.id,
    estado: row.estado,
    progreso: row.progreso,
    iniciadoPor: row.iniciado_por,
    inicio: row.inicio.toISOString(),
    fin: row.fin ? row.fin.toISOString() : null,
    productosProcesados: row.productos_procesados,
    productosTotal: row.productos_total,
    mensaje: row.mensaje,
    actualizadoEn: row.actualizado_en.toISOString(),
    activa: row.activa,
  };
}

/** Registra una ejecución PENDIENTE. Lanza 50005 (409) si ya hay una activa. */
export async function iniciarEjecucion(): Promise<EjecucionRecalculo> {
  const { auditUser, recalculo } = getConfig();
  const { rows } = await execProc<EjecucionRow>('dbo.usp_recalculo_iniciar', {
    usuario: { type: sql.NVarChar(100), value: auditUser },
    minutos_huerfana: { type: sql.Int, value: recalculo.orphanMinutes },
  });
  const row = rows[0];
  if (!row) throw new Error('usp_recalculo_iniciar no devolvió la ejecución.');
  return toEjecucion(row);
}

export async function reportarProgreso(
  id: number,
  progreso: number,
  productosProcesados: number,
): Promise<void> {
  await execProc('dbo.usp_recalculo_reportar_progreso', {
    id: { type: sql.Int, value: id },
    progreso: { type: sql.TinyInt, value: Math.max(0, Math.min(100, Math.round(progreso))) },
    productos_procesados: { type: sql.Int, value: productosProcesados },
  });
}

export async function finalizarEjecucion(
  id: number,
  estado: 'OK' | 'ERROR',
  productosProcesados: number,
  mensaje: string,
): Promise<void> {
  await execProc('dbo.usp_recalculo_finalizar', {
    id: { type: sql.Int, value: id },
    estado: { type: sql.VarChar(10), value: estado },
    productos_procesados: { type: sql.Int, value: productosProcesados },
    mensaje: { type: sql.NVarChar(500), value: mensaje.slice(0, 500) },
  });
}

export async function obtenerEjecucion(id: number): Promise<EjecucionRecalculo | null> {
  const { rows } = await execProc<EjecucionRow>('dbo.usp_recalculo_obtener', {
    id: { type: sql.Int, value: id },
  });
  const row = rows[0];
  return row ? toEjecucion(row) : null;
}

/**
 * Ejecución activa, si la hay. Antes cierra las huérfanas (sin latido): así la
 * pantalla no queda mostrando "en curso" para siempre si el proceso murió.
 */
export async function obtenerEjecucionActiva(): Promise<EjecucionRecalculo | null> {
  await execProc('dbo.usp_recalculo_cerrar_huerfanas', {
    minutos: { type: sql.Int, value: getConfig().recalculo.orphanMinutes },
  });
  const { rows } = await execProc<EjecucionRow>('dbo.usp_recalculo_activa');
  const row = rows[0];
  return row ? toEjecucion(row) : null;
}

export async function listarEjecuciones(
  page: number,
  pageSize: number,
): Promise<PaginaResultado<EjecucionRecalculo>> {
  const { rows, output } = await execProc<EjecucionRow>(
    'dbo.usp_recalculo_listar',
    {
      pagina: { type: sql.Int, value: page },
      tamano_pagina: { type: sql.Int, value: pageSize },
    },
    { total_registros: sql.Int },
  );
  return {
    items: rows.map(toEjecucion),
    total: Number(output.total_registros ?? 0),
    page,
    pageSize,
  };
}
