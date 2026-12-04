import type { ReactNode } from 'react';

export type ColumnAlign = 'start' | 'center' | 'end';

interface ColumnBase {
  /** Identificador único de la columna (se usa como `key`). */
  id: string;
  /** Encabezado visible. */
  header: ReactNode;
  align?: ColumnAlign;
  /** Ancho CSS opcional, p. ej. `"8rem"` o `"20%"`. */
  width?: string;
  /** Marca la celda como encabezado de fila (`<th scope="row">`), útil para lectores de pantalla. */
  rowHeader?: boolean;
}

/**
 * Columna ligada a un campo de la fila. `format` recibe el valor con su tipo
 * exacto (`T[K]`), así TypeScript detecta campos inexistentes o mal usados.
 */
export type FieldColumn<T> = {
  [K in keyof T & string]: ColumnBase & {
    field: K;
    format?: (value: T[K], row: T) => ReactNode;
    render?: never;
  };
}[keyof T & string];

/** Columna calculada a partir de la fila completa (acciones, combinaciones, etc.). */
export type RenderColumn<T> = ColumnBase & {
  field?: never;
  format?: never;
  render: (row: T, index: number) => ReactNode;
};

export type DataTableColumn<T> = FieldColumn<T> | RenderColumn<T>;

export interface DataTablePagination {
  /** Página actual, empezando en 1. */
  page: number;
  pageSize: number;
  /** Total de registros en el servidor (no solo los de la página). */
  total: number;
  onPageChange: (page: number) => void;
}
