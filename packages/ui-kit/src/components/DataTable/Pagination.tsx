import { Button } from '../Button';
import { cx } from '../../utils/cx';
import type { DataTablePagination } from './types';
import styles from './DataTable.module.scss';

export interface PaginationProps extends DataTablePagination {
  /** Nombre accesible del `<nav>`. */
  label?: string;
  disabled?: boolean;
  className?: string;
}

/** Paginación pensada para datos paginados en el servidor. */
export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  label = 'Paginación',
  disabled = false,
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const current = Math.min(Math.max(1, page), totalPages);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);

  return (
    <nav className={cx(styles.pagination, className)} aria-label={label}>
      <p className={styles.paginationInfo} aria-live="polite">
        {total === 0
          ? 'Sin registros'
          : `Mostrando ${from}–${to} de ${total} · Página ${current} de ${totalPages}`}
      </p>
      <div className={styles.paginationButtons}>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(1)}
          disabled={disabled || current <= 1}
          aria-label="Primera página"
        >
          «
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(current - 1)}
          disabled={disabled || current <= 1}
        >
          Anterior
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(current + 1)}
          disabled={disabled || current >= totalPages}
        >
          Siguiente
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(totalPages)}
          disabled={disabled || current >= totalPages}
          aria-label="Última página"
        >
          »
        </Button>
      </div>
    </nav>
  );
}
