import 'server-only';
import { setTimeout as esperar } from 'node:timers/promises';
import { getConfig } from '@/config/env';
import type { EjecucionRecalculo } from '@/features/recalculo/types';
import { finalizarEjecucion, iniciarEjecucion, reportarProgreso } from './repository';
import { ejecutarSimulacion } from './simulador';

// Ejecuciones en curso en este proceso de Node (globalThis sobrevive al hot reload de `next dev`).
const globalForRecalculo = globalThis as typeof globalThis & {
  __recalculosEnCurso?: Map<number, Promise<unknown>>;
};
const enCurso = (globalForRecalculo.__recalculosEnCurso ??= new Map());

/**
 * Inicia el recálculo y devuelve la ejecución de inmediato, SIN esperar a que
 * termine: el proceso corre en segundo plano y la pantalla consulta su estado.
 *
 * Si ya hay una ejecución activa, la BD lo impide (409). En producción, aquí se
 * llamaría al sistema externo (cola de mensajes o API) en lugar del simulador.
 */
export async function lanzarRecalculo(): Promise<EjecucionRecalculo> {
  const ejecucion = await iniciarEjecucion();
  const { recalculo } = getConfig();

  const proceso = ejecutarSimulacion(
    ejecucion.id,
    ejecucion.productosTotal,
    {
      reportarProgreso,
      finalizar: finalizarEjecucion,
      esperar: (ms) => esperar(ms),
      aleatorio: Math.random,
      log: (mensaje, error) => console.error(mensaje, error ?? ''),
    },
    { duracionMs: recalculo.durationMs, tasaFallo: recalculo.failureRate },
  )
    .then((resultado) => {
      console.info(`[recalculo] Ejecución #${ejecucion.id} terminó: ${resultado}`);
    })
    .finally(() => enCurso.delete(ejecucion.id));

  enCurso.set(ejecucion.id, proceso);
  return ejecucion;
}
