import { describe, expect, it, vi } from 'vitest';
import { ejecutarSimulacion, type SimuladorDeps } from './simulador';

/** Generador de "aleatorios" predecible para las pruebas. */
function secuencia(...valores: number[]) {
  let i = 0;
  return () => valores[Math.min(i++, valores.length - 1)] ?? 0;
}

function crearDeps(aleatorio: () => number): SimuladorDeps & {
  reportarProgreso: ReturnType<typeof vi.fn>;
  finalizar: ReturnType<typeof vi.fn>;
  esperar: ReturnType<typeof vi.fn>;
} {
  return {
    reportarProgreso: vi.fn().mockResolvedValue(undefined),
    finalizar: vi.fn().mockResolvedValue(undefined),
    esperar: vi.fn().mockResolvedValue(undefined),
    aleatorio,
  };
}

const opciones = { duracionMs: 10_000, tasaFallo: 0.2, intervaloMs: 1_000 };

describe('ejecutarSimulacion', () => {
  it('avanza el progreso y termina OK cuando el sorteo no falla', async () => {
    const deps = crearDeps(secuencia(0.5)); // 0.5 >= 0.2 → no falla
    const resultado = await ejecutarSimulacion(7, 40, deps, opciones);

    expect(resultado).toBe('OK');
    expect(deps.esperar).toHaveBeenCalledTimes(10);
    // 9 latidos intermedios con progreso creciente; el 100 % lo marca la finalización.
    expect(deps.reportarProgreso).toHaveBeenCalledTimes(9);
    expect(deps.reportarProgreso).toHaveBeenNthCalledWith(1, 7, 10, 4);
    expect(deps.reportarProgreso).toHaveBeenLastCalledWith(7, 90, 36);
    expect(deps.finalizar).toHaveBeenCalledWith(7, 'OK', 40, 'Recálculo completado.');
  });

  it('falla a mitad del proceso cuando el sorteo cae dentro de la tasa de fallo', async () => {
    // 0.1 < 0.2 → falla; 0.5 → paso floor(10 * (0.1 + 0.5 * 0.8)) = 5; 0 → primer mensaje.
    const deps = crearDeps(secuencia(0.1, 0.5, 0));
    const resultado = await ejecutarSimulacion(8, 40, deps, opciones);

    expect(resultado).toBe('ERROR');
    expect(deps.reportarProgreso).toHaveBeenCalledTimes(4);
    expect(deps.finalizar).toHaveBeenCalledTimes(1);
    expect(deps.finalizar).toHaveBeenCalledWith(8, 'ERROR', 20, expect.stringContaining('T-014'));
  });

  it('se detiene sin finalizar si la ejecución ya no está activa en la BD (50002)', async () => {
    const deps = crearDeps(secuencia(0.9));
    deps.reportarProgreso
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(Object.assign(new Error('no activa'), { number: 50002 }));

    const resultado = await ejecutarSimulacion(9, 40, deps, opciones);

    expect(resultado).toBe('ABANDONADA');
    expect(deps.finalizar).not.toHaveBeenCalled();
  });

  it('ante una falla inesperada marca la ejecución como ERROR', async () => {
    const deps = crearDeps(secuencia(0.9));
    deps.reportarProgreso.mockRejectedValueOnce(new Error('conexión perdida'));

    const resultado = await ejecutarSimulacion(10, 40, deps, opciones);

    expect(resultado).toBe('ERROR');
    expect(deps.finalizar).toHaveBeenCalledWith(
      10,
      'ERROR',
      4,
      'Falla inesperada del proceso de recálculo.',
    );
  });

  it('falla en ~20 % de las ejecuciones con Math.random', async () => {
    let errores = 0;
    const total = 2_000;
    for (let i = 0; i < total; i += 1) {
      const deps = crearDeps(Math.random);
      if ((await ejecutarSimulacion(i, 10, deps, { ...opciones, duracionMs: 2_000 })) === 'ERROR') {
        errores += 1;
      }
    }
    expect(errores / total).toBeGreaterThan(0.15);
    expect(errores / total).toBeLessThan(0.25);
  });
});
