import type { Metadata } from 'next';
import { getConfig } from '@/config/env';
import { RecalculoHistorial } from '@/features/recalculo/components/RecalculoHistorial';
import { RecalculoPanel } from '@/features/recalculo/components/RecalculoPanel';
import { listarEjecuciones, obtenerEjecucionActiva } from '@/server/recalculo/repository';
import styles from './recalculo.module.scss';

export const metadata: Metadata = { title: 'Recálculo de precios' };
export const dynamic = 'force-dynamic';

const TAMANO_PAGINA = 10;

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RecalculoPage({ searchParams }: Props) {
  const raw = (await searchParams).page;
  const pageNum = Number(Array.isArray(raw) ? raw[0] : raw);
  const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;

  const [activa, historial] = await Promise.all([
    obtenerEjecucionActiva(),
    listarEjecuciones(page, TAMANO_PAGINA),
  ]);

  // Si no hay una activa se muestra la última, para ver su resultado al volver a la pantalla.
  const ultima =
    activa ?? (page === 1 ? historial.items[0] : (await listarEjecuciones(1, 1)).items[0]) ?? null;

  const { recalculo, timeZone } = getConfig();

  return (
    <>
      <h1>Recálculo de precios</h1>
      <p className={styles.intro}>
        Lanza el proceso que recalcula los precios de venta en todas las tiendas y sigue su avance
        en tiempo casi real.
      </p>

      <RecalculoPanel
        // key: si el servidor trae otra ejecución activa (p. ej. tras recargar), se reinicia el panel.
        key={activa?.id ?? 'sin-activa'}
        inicial={ultima}
        pollIntervalMs={recalculo.pollIntervalMs}
        timeZone={timeZone}
      />

      <section aria-labelledby="ejecuciones-titulo">
        <h2 id="ejecuciones-titulo">Ejecuciones anteriores</h2>
        <RecalculoHistorial resultado={historial} timeZone={timeZone} />
      </section>
    </>
  );
}
