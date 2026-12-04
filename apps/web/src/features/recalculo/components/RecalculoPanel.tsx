'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, StatusBadge } from '@promos/ui-kit';
import { ConfirmDialog } from '@/components/ConfirmDialog/ConfirmDialog';
import { ApiError, apiFetch } from '@/lib/api-client';
import { formatDateTime } from '@/lib/dates';
import {
  ESTADO_LABELS,
  ESTADO_TONES,
  anuncioAccesible,
  formatDuracion,
  type EjecucionRecalculo,
} from '../types';
import styles from './RecalculoPanel.module.scss';
import { IconPlay } from '@/icons';

interface Props {
  /** Ejecución activa o, si no hay, la más reciente (para mostrar su resultado). */
  inicial: EjecucionRecalculo | null;
  /** Intervalo de sondeo según el ambiente (src/config/environments.ts). */
  pollIntervalMs: number;
  timeZone: string;
}

/**
 * Lanza el recálculo y sigue su avance por sondeo (polling) al route handler
 * GET /api/recalculo/:id hasta que termina.
 */
export function RecalculoPanel({ inicial, pollIntervalMs, timeZone }: Props) {
  const router = useRouter();
  const [ejecucion, setEjecucion] = useState(inicial);
  const [confirmando, setConfirmando] = useState(false);
  const [lanzando, setLanzando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorSondeo, setErrorSondeo] = useState<string | null>(null);

  const idActiva = ejecucion?.activa ? ejecucion.id : null;

  // Sondeo: un setTimeout encadenado (no setInterval) para que nunca haya dos
  // consultas en vuelo si el servidor tarda más que el intervalo.
  useEffect(() => {
    if (idActiva === null) return;
    let cancelado = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const consultar = async () => {
      try {
        const actual = await apiFetch<EjecucionRecalculo>(`/api/recalculo/${idActiva}`);
        if (cancelado) return;
        setEjecucion(actual);
        setErrorSondeo(null);
        if (!actual.activa) {
          router.refresh(); // actualiza el listado de ejecuciones anteriores
          return;
        }
      } catch {
        if (cancelado) return;
        setErrorSondeo('No se pudo consultar el estado. Reintentando…');
      }
      timer = setTimeout(consultar, pollIntervalMs);
    };

    timer = setTimeout(consultar, pollIntervalMs);
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [idActiva, pollIntervalMs, router]);

  const lanzar = async () => {
    setLanzando(true);
    setError(null);
    try {
      const nueva = await apiFetch<EjecucionRecalculo>('/api/recalculo', { method: 'POST' });
      setEjecucion(nueva);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RECALCULO_EN_CURSO') {
        // Otra persona lo lanzó: se muestra y se sigue la ejecución que ya está en curso.
        const activa = await apiFetch<EjecucionRecalculo | null>('/api/recalculo/activa').catch(
          () => null,
        );
        if (activa) setEjecucion(activa);
      }
      setError(err instanceof Error ? err.message : 'No se pudo iniciar el recálculo.');
    } finally {
      setLanzando(false);
      setConfirmando(false);
    }
  };

  const enCurso = ejecucion?.activa ?? false;

  return (
    <section className={styles.panel} aria-labelledby="recalculo-estado-titulo">
      <div className={styles.header}>
        <h2 id="recalculo-estado-titulo">Estado del recálculo</h2>
        <Button
          onClick={() => setConfirmando(true)}
          disabled={enCurso || lanzando}
          icon={<IconPlay />}
        >
          Lanzar recálculo de precios
        </Button>
      </div>

      {enCurso ? (
        <p className={styles.hint}>
          Hay una ejecución en curso. No se puede lanzar otra hasta que termine.
        </p>
      ) : null}

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {/* Región viva: anuncia cambios de estado e hitos de avance (no cada segundo). */}
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {ejecucion ? anuncioAccesible(ejecucion) : ''}
      </p>

      {ejecucion ? (
        <div className={styles.card} aria-busy={enCurso}>
          <div className={styles.cardHeader}>
            <h3>Ejecución #{ejecucion.id}</h3>
            <StatusBadge
              label={ESTADO_LABELS[ejecucion.estado]}
              tone={ESTADO_TONES[ejecucion.estado]}
              pulse={enCurso}
            />
          </div>

          <div className={styles.progressRow}>
            <div
              className={styles.progress}
              role="progressbar"
              aria-label={`Progreso de la ejecución #${ejecucion.id}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={ejecucion.progreso}
              aria-valuetext={`${ejecucion.progreso} %`}
            >
              <div
                className={styles.progressFill}
                data-estado={ejecucion.estado}
                style={{ width: `${ejecucion.progreso}%` }}
              />
            </div>
            <span className={styles.percent} aria-hidden="true">
              {ejecucion.progreso} %
            </span>
          </div>

          <dl className={styles.datos}>
            <div>
              <dt>Productos</dt>
              <dd>
                {ejecucion.productosProcesados} de {ejecucion.productosTotal}
              </dd>
            </div>
            <div>
              <dt>Iniciado por</dt>
              <dd>{ejecucion.iniciadoPor}</dd>
            </div>
            <div>
              <dt>Inicio</dt>
              <dd>
                <time dateTime={ejecucion.inicio}>
                  {formatDateTime(ejecucion.inicio, timeZone)}
                </time>
              </dd>
            </div>
            <div>
              <dt>{ejecucion.fin ? 'Duración' : 'Tiempo transcurrido'}</dt>
              <dd suppressHydrationWarning>{formatDuracion(ejecucion.inicio, ejecucion.fin)}</dd>
            </div>
          </dl>

          {ejecucion.mensaje ? (
            <p
              className={ejecucion.estado === 'ERROR' ? styles.error : styles.ok}
              role={ejecucion.estado === 'ERROR' ? 'alert' : undefined}
            >
              {ejecucion.mensaje}
            </p>
          ) : null}

          {errorSondeo ? <p className={styles.hint}>{errorSondeo}</p> : null}
        </div>
      ) : (
        <p className={styles.hint}>Todavía no se ha ejecutado ningún recálculo.</p>
      )}

      <ConfirmDialog
        open={confirmando}
        title="¿Lanzar el recálculo de precios?"
        confirmLabel="Sí, lanzar recálculo"
        confirming={lanzando}
        onConfirm={lanzar}
        onCancel={() => setConfirmando(false)}
      >
        <p>
          Se recalcularán los precios de venta de todos los productos en todas las tiendas aplicando
          las promociones activas. El proceso tarda alrededor de un minuto.
        </p>
        <p>Mientras esté en curso no se podrá lanzar otra ejecución.</p>
      </ConfirmDialog>
    </section>
  );
}
