'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Button } from '@promos/ui-kit';
import { formatDateTime } from '@/lib/dates';
import { CAMPO_LABELS, formatearValorCampo, type Catalogos } from '../format';
import { camposModificados, toSnapshot } from '../historial';
import type { PromocionInput } from '../schema';
import type { Categoria, Producto, Promocion } from '../types';
import styles from './ConflictoPanel.module.scss';
import { IconAlert } from '@/icons';

interface Props {
  actual: Promocion;
  mios: PromocionInput;
  categorias: Categoria[];
  productos: Producto[];
  guardando: boolean;
  onUsarActual: () => void;
  onSobrescribir: () => void;
}

/**
 * Se muestra cuando otra persona guardó la promoción mientras se editaba.
 * Compara campo a campo y deja que el usuario decida explícitamente:
 * nunca se sobrescribe en silencio.
 */
export function ConflictoPanel({
  actual,
  mios,
  categorias,
  productos,
  guardando,
  onUsarActual,
  onSobrescribir,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // Lleva el foco al aviso para que teclado y lector de pantalla lo encuentren.
  useEffect(() => {
    ref.current?.focus();
  }, [actual.version]);

  const catalogos = useMemo<Catalogos>(() => {
    const cats = new Map(categorias.map((c) => [c.id, c.nombre]));
    const prods = new Map(productos.map((p) => [p.id, p.nombre]));
    return { nombreCategoria: (id) => cats.get(id), nombreProducto: (id) => prods.get(id) };
  }, [categorias, productos]);

  const snapshotActual = toSnapshot(actual);
  const snapshotMio = toSnapshot(mios);
  const diferencias = camposModificados(snapshotActual, snapshotMio);

  return (
    <div
      ref={ref}
      className={styles.panel}
      role="alert"
      tabIndex={-1}
      aria-labelledby="conflicto-titulo"
    >
      <h2 id="conflicto-titulo" className={styles.title}>
        <IconAlert />
        Otra persona modificó esta promoción
      </h2>
      <p>
        <strong>{actual.actualizadoPor}</strong> guardó cambios el{' '}
        <time dateTime={actual.actualizadoEn} suppressHydrationWarning>
          {formatDateTime(actual.actualizadoEn)}
        </time>
        , mientras tú la editabas. Tus cambios <strong>no se guardaron</strong>.
      </p>

      {diferencias.length > 0 ? (
        <table className={styles.table}>
          <caption className="sr-only">Diferencias entre tu versión y la versión actual</caption>
          <thead>
            <tr>
              <th scope="col">Campo</th>
              <th scope="col">Tu versión</th>
              <th scope="col">Versión actual</th>
            </tr>
          </thead>
          <tbody>
            {diferencias.map((campo) => (
              <tr key={campo}>
                <th scope="row">{CAMPO_LABELS[campo]}</th>
                <td>{formatearValorCampo(campo, snapshotMio, catalogos)}</td>
                <td>{formatearValorCampo(campo, snapshotActual, catalogos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>Tus valores coinciden con la versión actual.</p>
      )}

      <div className={styles.actions}>
        <Button variant="secondary" onClick={onUsarActual} disabled={guardando}>
          Descartar mis cambios y cargar la versión actual
        </Button>
        <Button variant="danger" onClick={onSobrescribir} loading={guardando}>
          Guardar mis cambios sobre la versión actual
        </Button>
      </div>
    </div>
  );
}
