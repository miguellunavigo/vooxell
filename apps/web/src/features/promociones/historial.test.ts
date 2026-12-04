import { describe, expect, it } from 'vitest';
import { describirParametros, formatearValorCampo } from './format';
import { CAMPOS_SNAPSHOT, camposModificados, toSnapshot } from './historial';
import type { SnapshotPromocion } from './types';

const snapshot: SnapshotPromocion = {
  codigo: 'PROMO-001',
  nombre: 'Descuento',
  categoria_id: 1,
  tipo: 'PORCENTAJE',
  parametros: { porcentaje: 12, tope: null },
  vigente_desde: '2026-12-01',
  vigente_hasta: '2026-12-31',
  activo: true,
};

describe('camposModificados', () => {
  it('en una creación devuelve todos los campos', () => {
    expect(camposModificados(null, snapshot)).toEqual(CAMPOS_SNAPSHOT);
  });

  it('detecta solo los campos que cambiaron (parámetros por contenido, no por orden)', () => {
    const nuevo: SnapshotPromocion = {
      ...snapshot,
      nombre: 'Otro nombre',
      parametros: { tope: null, porcentaje: 12 },
      activo: false,
    };
    expect(camposModificados(snapshot, nuevo)).toEqual(['nombre', 'activo']);
  });

  it('toSnapshot normaliza código y parámetros opcionales para comparar con la BD', () => {
    const desdeFormulario = toSnapshot({
      codigo: ' promo-001 ',
      nombre: 'Descuento',
      categoriaId: 1,
      tipo: 'PORCENTAJE',
      parametros: { porcentaje: 12, tope: undefined },
      vigenteDesde: '2026-12-01',
      vigenteHasta: '2026-12-31',
      activo: true,
    });
    expect(camposModificados(snapshot, desdeFormulario)).toEqual([]);
  });
});

describe('formato', () => {
  it('describe los parámetros de cada tipo', () => {
    expect(describirParametros('PORCENTAJE', { porcentaje: 15, tope: 20 })).toBe(
      '15% de descuento · tope $ 20,00',
    );
    expect(describirParametros('MONTO_FIJO', { monto: 5, compraMinima: 50 })).toBe(
      '$ 5,00 menos en compras desde $ 50,00',
    );
    expect(describirParametros('DOS_POR_UNO', { productoId: 7 }, () => 'Leche')).toBe(
      '2x1 en Leche',
    );
    expect(describirParametros('PRECIO_ESPECIAL', { precio: 1.5 })).toBe('Precio especial $ 1,50');
  });

  it('formatea los valores del historial con los catálogos', () => {
    const catalogos = { nombreCategoria: () => 'Lácteos', nombreProducto: () => undefined };
    expect(formatearValorCampo('categoria_id', snapshot, catalogos)).toBe('Lácteos');
    expect(formatearValorCampo('activo', snapshot, catalogos)).toBe('Sí');
    expect(formatearValorCampo('tipo', snapshot, catalogos)).toBe('Porcentaje');
  });
});
