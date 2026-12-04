import type { ComponentPropsWithRef } from 'react';
import { cx } from '../../utils/cx';
import styles from './StatusBadge.module.scss';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface StatusBadgeProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  /** Texto visible del estado. El color nunca es la única señal: siempre hay texto. */
  label: string;
  /** Tono de color. Por defecto `neutral`. */
  tone?: StatusTone;
  /** Muestra un punto animado para estados "en proceso". */
  pulse?: boolean;
}

/** Etiqueta de estado (p. ej. EN_CURSO, OK, ERROR, VIGENTE). */
export function StatusBadge({
  label,
  tone = 'neutral',
  pulse = false,
  className,
  ...rest
}: StatusBadgeProps) {
  return (
    <span className={cx(styles.badge, styles[tone], className)} data-tone={tone} {...rest}>
      <span className={cx(styles.dot, pulse && styles.pulse)} aria-hidden="true" />
      {label}
    </span>
  );
}
