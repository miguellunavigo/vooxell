import type { StatusTone } from '@promos/ui-kit';

export const ESTADOS_RECALCULO = ['PENDIENTE', 'EN_CURSO', 'OK', 'ERROR'] as const;
export type EstadoRecalculo = (typeof ESTADOS_RECALCULO)[number];

export interface EjecucionRecalculo {
  id: number;
  estado: EstadoRecalculo;
  /** 0 a 100. */
  progreso: number;
  iniciadoPor: string;
  inicio: string;
  fin: string | null;
  productosProcesados: number;
  productosTotal: number;
  mensaje: string | null;
  /** Último latido del proceso. */
  actualizadoEn: string;
  /** true mientras está PENDIENTE o EN_CURSO. */
  activa: boolean;
}

export const ESTADO_LABELS: Record<EstadoRecalculo, string> = {
  PENDIENTE: 'Pendiente',
  EN_CURSO: 'En curso',
  OK: 'Completado',
  ERROR: 'Con error',
};

export const ESTADO_TONES: Record<EstadoRecalculo, StatusTone> = {
  PENDIENTE: 'neutral',
  EN_CURSO: 'info',
  OK: 'success',
  ERROR: 'danger',
};

export function esFinal(estado: EstadoRecalculo): boolean {
  return estado === 'OK' || estado === 'ERROR';
}

/** Duración legible entre dos instantes: "1 min 02 s", "45 s". */
export function formatDuracion(
  inicio: string,
  fin: string | null,
  ahora: Date = new Date(),
): string {
  const ms = Math.max(0, (fin ? new Date(fin) : ahora).getTime() - new Date(inicio).getTime());
  const totalSeg = Math.round(ms / 1000);
  const min = Math.floor(totalSeg / 60);
  const seg = totalSeg % 60;
  return min > 0 ? `${min} min ${String(seg).padStart(2, '0')} s` : `${seg} s`;
}

/**
 * Texto para anunciar con aria-live. Solo cambia en hitos (cambio de estado y
 * cada 25 %) para no saturar al lector de pantalla con un anuncio por segundo.
 */
export function anuncioAccesible(ejecucion: EjecucionRecalculo): string {
  const base = `Recálculo #${ejecucion.id}`;
  switch (ejecucion.estado) {
    case 'PENDIENTE':
      return `${base} iniciado, en espera de que el proceso comience.`;
    case 'EN_CURSO': {
      const hito = Math.floor(ejecucion.progreso / 25) * 25;
      return hito > 0 ? `${base} en curso: ${hito} % completado.` : `${base} en curso.`;
    }
    case 'OK':
      return `${base} completado: ${ejecucion.productosProcesados} productos procesados.`;
    case 'ERROR':
      return `${base} terminó con error: ${ejecucion.mensaje ?? 'sin detalle'}.`;
  }
}
