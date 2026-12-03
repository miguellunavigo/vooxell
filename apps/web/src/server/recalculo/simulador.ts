/**
 * Proceso de recálculo SIMULADO. En producción el recálculo lo hace otro
 * sistema; esta pieza lo reemplaza respetando el mismo contrato: recibe el id
 * de la ejecución, reporta avance (latido) y la finaliza con OK o ERROR.
 *
 * Es una función pura respecto a sus dependencias (`deps`), así se prueba con
 * Vitest sin base de datos ni esperas reales.
 */

export interface SimuladorDeps {
  reportarProgreso: (id: number, progreso: number, procesados: number) => Promise<void>;
  finalizar: (
    id: number,
    estado: 'OK' | 'ERROR',
    procesados: number,
    mensaje: string,
  ) => Promise<void>;
  esperar: (ms: number) => Promise<void>;
  /** Número aleatorio en [0, 1). */
  aleatorio: () => number;
  log?: (mensaje: string, error?: unknown) => void;
}

export interface SimuladorOpciones {
  /** Duración total aproximada (por defecto ~60 s). */
  duracionMs: number;
  /** Probabilidad de que la ejecución falle (por defecto 0.2). */
  tasaFallo: number;
  /** Cada cuánto se reporta avance. */
  intervaloMs?: number;
}

export type ResultadoSimulacion = 'OK' | 'ERROR' | 'ABANDONADA';

const ERRORES_SIMULADOS = [
  'La tienda T-014 no respondió al publicar los precios.',
  'Tiempo de espera agotado con el servicio de precios.',
  'Lote de productos rechazado por una validación de margen.',
  'Se perdió la conexión con el servidor de tiendas.',
];

/** Error que indica que la ejecución ya no está activa en la BD (p. ej. se cerró como huérfana). */
function esEjecucionInactiva(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'number' in error &&
    (error as { number: unknown }).number === 50002
  );
}

export async function ejecutarSimulacion(
  id: number,
  productosTotal: number,
  deps: SimuladorDeps,
  opciones: SimuladorOpciones,
): Promise<ResultadoSimulacion> {
  const intervaloMs = opciones.intervaloMs ?? 1_000;
  const pasos = Math.max(1, Math.round(opciones.duracionMs / intervaloMs));

  // Se decide al inicio si esta ejecución fallará y en qué punto (entre el 10 % y el 90 %).
  const fallara = deps.aleatorio() < opciones.tasaFallo;
  const pasoFallo = fallara ? Math.max(1, Math.floor(pasos * (0.1 + deps.aleatorio() * 0.8))) : -1;

  let procesados = 0;
  try {
    for (let paso = 1; paso <= pasos; paso += 1) {
      await deps.esperar(intervaloMs);
      procesados = Math.floor((productosTotal * paso) / pasos);
      const progreso = Math.floor((paso / pasos) * 100);

      if (paso === pasoFallo) {
        const mensaje =
          ERRORES_SIMULADOS[Math.floor(deps.aleatorio() * ERRORES_SIMULADOS.length)] ??
          'Error simulado.';
        await deps.finalizar(id, 'ERROR', procesados, mensaje);
        return 'ERROR';
      }

      if (paso < pasos) {
        await deps.reportarProgreso(id, progreso, procesados);
      }
    }

    await deps.finalizar(id, 'OK', productosTotal, 'Recálculo completado.');
    return 'OK';
  } catch (error) {
    if (esEjecucionInactiva(error)) {
      deps.log?.(`[recalculo] La ejecución #${id} ya no está activa; se detiene el proceso.`);
      return 'ABANDONADA';
    }
    deps.log?.(`[recalculo] Falla inesperada en la ejecución #${id}`, error);
    try {
      await deps.finalizar(id, 'ERROR', procesados, 'Falla inesperada del proceso de recálculo.');
    } catch (finalError) {
      // Si tampoco se puede finalizar, la ejecución se cerrará como huérfana por falta de latido.
      deps.log?.(`[recalculo] No se pudo finalizar la ejecución #${id}`, finalError);
    }
    return 'ERROR';
  }
}
