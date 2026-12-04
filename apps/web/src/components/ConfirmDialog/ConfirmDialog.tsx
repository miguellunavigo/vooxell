'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '@promos/ui-kit';
import styles from './ConfirmDialog.module.scss';

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirming?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Diálogo de confirmación sobre el `<dialog>` nativo con `showModal()`: el
 * navegador ya atrapa el foco, cierra con Escape, vuelve el foco al botón que
 * lo abrió y marca el resto de la página como inerte.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancelar',
  confirming = false,
  onConfirm,
  onCancel,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => {
        // Escape: se cierra a través del estado de React para mantenerlo sincronizado.
        event.preventDefault();
        if (!confirming) onCancel();
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div id={bodyId} className={styles.body}>
        {children}
      </div>
      <div className={styles.actions}>
        {/* El foco inicial va a "Cancelar": la opción segura. */}
        <Button variant="secondary" onClick={onCancel} disabled={confirming} autoFocus>
          {cancelLabel}
        </Button>
        <Button onClick={onConfirm} loading={confirming}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
