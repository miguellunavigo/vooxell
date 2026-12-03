import { describe, expect, it } from 'vitest';
import { anuncioAccesible, esFinal, formatDuracion, type EjecucionRecalculo } from './types';

const base: EjecucionRecalculo = {
  id: 3,
  estado: 'EN_CURSO',
  progreso: 0,
  iniciadoPor: 'usuario.demo',
  inicio: '2026-12-02T10:00:00.000Z',
  fin: null,
  productosProcesados: 0,
  productosTotal: 40,
  mensaje: null,
  actualizadoEn: '2026-12-02T10:00:00.000Z',
  activa: true,
};

describe('recálculo: utilidades', () => {
  it('formatea la duración', () => {
    expect(formatDuracion(base.inicio, '2026-12-02T10:00:45.000Z')).toBe('45 s');
    expect(formatDuracion(base.inicio, '2026-12-02T10:01:02.400Z')).toBe('1 min 02 s');
  });

  it('el anuncio accesible solo cambia en hitos del 25 %', () => {
    const a = anuncioAccesible({ ...base, progreso: 26 });
    const b = anuncioAccesible({ ...base, progreso: 49 });
    const c = anuncioAccesible({ ...base, progreso: 50 });
    expect(a).toBe(b);
    expect(c).toBe('Recálculo #3 en curso: 50 % completado.');
  });

  it('anuncia el resultado final', () => {
    expect(
      anuncioAccesible({ ...base, estado: 'OK', progreso: 100, productosProcesados: 40 }),
    ).toBe('Recálculo #3 completado: 40 productos procesados.');
    expect(anuncioAccesible({ ...base, estado: 'ERROR', mensaje: 'Sin conexión' })).toBe(
      'Recálculo #3 terminó con error: Sin conexión.',
    );
  });

  it('distingue estados finales', () => {
    expect(esFinal('OK')).toBe(true);
    expect(esFinal('ERROR')).toBe(true);
    expect(esFinal('EN_CURSO')).toBe(false);
    expect(esFinal('PENDIENTE')).toBe(false);
  });
});
