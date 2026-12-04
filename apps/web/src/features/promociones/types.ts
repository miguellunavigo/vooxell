import type { PromocionInput, TipoPromocion, Vigencia } from './schema';

export interface Categoria {
  id: number;
  codigo: string;
  nombre: string;
}

export interface Producto {
  id: number;
  sku: string;
  nombre: string;
  categoriaId: number;
  precioBase: number;
}

/** Promoción tal como la expone la API (camelCase, fechas ISO, versión en hex). */
export type Promocion = PromocionInput & {
  id: number;
  categoriaNombre: string;
  estadoVigencia: Vigencia;
  /** rowversion en hexadecimal: se devuelve al guardar para detectar conflictos. */
  version: string;
  creadoPor: string;
  creadoEn: string;
  actualizadoPor: string;
  actualizadoEn: string;
};

export interface PaginaResultado<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Fotografía de la promoción guardada en el historial (claves tal como las escribe SQL). */
export interface SnapshotPromocion {
  codigo: string;
  nombre: string;
  categoria_id: number;
  tipo: TipoPromocion;
  parametros: Record<string, unknown>;
  vigente_desde: string;
  vigente_hasta: string;
  activo: boolean;
}

export interface HistorialEntrada {
  id: number;
  operacion: 'CREAR' | 'ACTUALIZAR';
  usuario: string;
  fecha: string;
  anteriores: SnapshotPromocion | null;
  nuevos: SnapshotPromocion;
}
