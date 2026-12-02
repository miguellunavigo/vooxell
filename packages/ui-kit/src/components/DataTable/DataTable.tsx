import { useId, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Pagination } from './Pagination';
import type { ColumnAlign, DataTableColumn, DataTablePagination } from './types';
import styles from './DataTable.module.scss';

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  /** Clave estable de cada fila (normalmente su id). */
  getRowKey: (row: T) => string | number;
  /** Título de la tabla (`<caption>`); obligatorio por accesibilidad. */
  caption: string;
  /** Oculta visualmente el caption pero lo mantiene para lectores de pantalla. */
  hideCaption?: boolean;
  emptyMessage?: ReactNode;
  /** Marca la tabla como ocupada (`aria-busy`) y atenúa el contenido. */
  loading?: boolean;
  /** Si se indica, muestra la paginación (los datos se paginan en el servidor). */
  pagination?: DataTablePagination;
  className?: string;
}

const alignClass: Record<ColumnAlign, string | undefined> = {
  start: undefined,
  center: styles.alignCenter,
  end: styles.alignEnd,
};

function renderCell<T>(column: DataTableColumn<T>, row: T, index: number): ReactNode {
  if (column.render) return column.render(row, index);
  const value = row[column.field];
  if (column.format) {
    // El tipo de `format` está ligado a `field` en FieldColumn<T>; aquí se pierde
    // la correlación entre ambos, por eso el cast es seguro.
    return (column.format as (v: unknown, r: T) => ReactNode)(value, row);
  }
  return value == null ? '' : String(value);
}

/**
 * Tabla genérica y tipada. Accesible: `<caption>`, encabezados con `scope`,
 * contenedor desplazable enfocable con teclado y `aria-busy` mientras carga.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  hideCaption = false,
  emptyMessage = 'No hay registros para mostrar.',
  loading = false,
  pagination,
  className,
}: DataTableProps<T>) {
  const captionId = useId();

  return (
    <div className={cx(styles.wrapper, className)}>
      <div
        className={styles.scroll}
        role="region"
        aria-labelledby={captionId}
        // Permite desplazar horizontalmente con el teclado en pantallas pequeñas.
        tabIndex={0}
      >
        <table className={cx(styles.table, loading && styles.loading)} aria-busy={loading}>
          <caption id={captionId} className={cx(styles.caption, hideCaption && styles.srOnly)}>
            {caption}
          </caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className={alignClass[column.align ?? 'start']}
                  style={column.width ? { width: column.width } : undefined}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className={styles.empty} colSpan={columns.length}>
                  {loading ? 'Cargando…' : emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={getRowKey(row)}>
                  {columns.map((column) => {
                    const content = renderCell(column, row, index);
                    const className = alignClass[column.align ?? 'start'];
                    return column.rowHeader ? (
                      <th key={column.id} scope="row" className={className}>
                        {content}
                      </th>
                    ) : (
                      <td key={column.id} className={className}>
                        {content}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {pagination ? <Pagination {...pagination} disabled={loading} /> : null}
    </div>
  );
}
