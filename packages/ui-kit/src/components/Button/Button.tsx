import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './Button.module.scss';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  /** Estilo visual. Por defecto `primary`. */
  variant?: ButtonVariant;
  /** Tamaño. Por defecto `md`. */
  size?: ButtonSize;
  /** Muestra un indicador de carga, deshabilita el botón y marca `aria-busy`. */
  loading?: boolean;
  /** Icono decorativo a la izquierda del texto (se oculta a lectores de pantalla). */
  icon?: ReactNode;
}

/**
 * Botón nativo (`<button>`) accesible por teclado. Por defecto `type="button"`
 * para que no envíe formularios por accidente.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(styles.button, styles[variant], styles[size], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-variant={variant}
      {...rest}
    >
      {loading ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : icon ? (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}
