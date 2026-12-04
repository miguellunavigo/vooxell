/** Utilidades de fechas compartidas por servidor y cliente. */

/** Fecha de calendario (sin hora) en formato ISO `YYYY-MM-DD`. */
export type IsoDate = string;

/**
 * Convierte un DATE de SQL Server (llega como Date a medianoche UTC con useUTC)
 * a `YYYY-MM-DD` sin desplazamientos por zona horaria.
 */
export function toIsoDate(value: Date | string): IsoDate {
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

/** Día actual en la zona horaria del negocio, como `YYYY-MM-DD`. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): IsoDate {
  // en-CA formatea como YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

const dateFormatter = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** `2026-12-02` → `02 dic 2026` (la fecha se interpreta sin zona horaria). */
export function formatIsoDate(value: IsoDate): string {
  return dateFormatter.format(new Date(`${value}T00:00:00Z`));
}

/**
 * Fecha y hora en la zona horaria indicada. Se pasa la zona del negocio
 * explícitamente para que el HTML del servidor y del navegador coincidan.
 */
export function formatDateTime(value: string | Date, timeZone?: string): string {
  return new Intl.DateTimeFormat('es', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone,
  }).format(typeof value === 'string' ? new Date(value) : value);
}
