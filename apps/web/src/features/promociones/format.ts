import type { StatusTone } from '@promos/ui-kit';
import { formatIsoDate } from '@/lib/dates';
import type { TipoPromocion, Vigencia } from './schema';
import type { SnapshotPromocion } from './types';

export const TIPO_LABELS: Record<TipoPromocion, string> = {
  PORCENTAJE: 'Porcentaje',
  MONTO_FIJO: 'Monto fijo',
  DOS_POR_UNO: '2x1',
  PRECIO_ESPECIAL: 'Precio especial',
};

export const VIGENCIA_LABELS: Record<Vigencia, string> = {
  VIGENTE: 'Vigente',
  PROXIMA: 'Próxima',
  VENCIDA: 'Vencida',
};

export const VIGENCIA_TONES: Record<Vigencia, StatusTone> = {
  VIGENTE: 'success',
  PROXIMA: 'info',
  VENCIDA: 'neutral',
};

const dinero = new Intl.NumberFormat('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatMoney(value: number): string {
  return `$ ${dinero.format(value)}`;
}

function num(value: unknown): number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  return undefined;
}

/** Texto legible de los parámetros de una promoción. */
export function describirParametros(
  tipo: TipoPromocion,
  parametros: Record<string, unknown>,
  nombreProducto?: (id: number) => string | undefined,
): string {
  switch (tipo) {
    case 'PORCENTAJE': {
      const porcentaje = num(parametros.porcentaje);
      const tope = num(parametros.tope);
      const base = `${porcentaje ?? '?'}% de descuento`;
      return tope !== undefined ? `${base} · tope ${formatMoney(tope)}` : base;
    }
    case 'MONTO_FIJO': {
      const monto = num(parametros.monto);
      const minima = num(parametros.compraMinima);
      return `${monto !== undefined ? formatMoney(monto) : '?'} menos en compras desde ${
        minima !== undefined ? formatMoney(minima) : '?'
      }`;
    }
    case 'DOS_POR_UNO': {
      const id = num(parametros.productoId);
      if (id === undefined) return '2x1';
      return `2x1 en ${nombreProducto?.(id) ?? `producto #${id}`}`;
    }
    case 'PRECIO_ESPECIAL': {
      const precio = num(parametros.precio);
      return `Precio especial ${precio !== undefined ? formatMoney(precio) : '?'}`;
    }
  }
}

export const CAMPO_LABELS: Record<keyof SnapshotPromocion, string> = {
  codigo: 'Código',
  nombre: 'Nombre',
  categoria_id: 'Categoría',
  tipo: 'Tipo',
  parametros: 'Parámetros',
  vigente_desde: 'Vigente desde',
  vigente_hasta: 'Vigente hasta',
  activo: 'Activa',
};

export interface Catalogos {
  nombreCategoria: (id: number) => string | undefined;
  nombreProducto: (id: number) => string | undefined;
}

/** Formatea un valor de una fotografía del historial para mostrarlo. */
export function formatearValorCampo(
  campo: keyof SnapshotPromocion,
  snapshot: SnapshotPromocion,
  catalogos: Catalogos,
): string {
  switch (campo) {
    case 'categoria_id':
      return catalogos.nombreCategoria(snapshot.categoria_id) ?? `#${snapshot.categoria_id}`;
    case 'tipo':
      return TIPO_LABELS[snapshot.tipo] ?? snapshot.tipo;
    case 'parametros':
      return describirParametros(snapshot.tipo, snapshot.parametros, catalogos.nombreProducto);
    case 'vigente_desde':
    case 'vigente_hasta':
      return formatIsoDate(snapshot[campo]);
    case 'activo':
      return snapshot.activo ? 'Sí' : 'No';
    default:
      return String(snapshot[campo]);
  }
}
