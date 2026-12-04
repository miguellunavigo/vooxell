import { describe, expect, it } from 'vitest';
import { filtrosToQuery, parseFiltros, promocionInputSchema } from './schema';

const base = {
  codigo: 'PROMO-100',
  nombre: 'Descuento de prueba',
  categoriaId: 1,
  vigenteDesde: '2026-12-01',
  vigenteHasta: '2026-12-31',
  activo: true,
};

function errores(valor: unknown) {
  const result = promocionInputSchema.safeParse(valor);
  return result.success ? {} : result.error.flatten().fieldErrors;
}

function mensajes(valor: unknown): string[] {
  const result = promocionInputSchema.safeParse(valor);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
}

describe('promocionInputSchema', () => {
  it('acepta una promoción PORCENTAJE válida con tope opcional', () => {
    expect(
      promocionInputSchema.safeParse({
        ...base,
        tipo: 'PORCENTAJE',
        parametros: { porcentaje: 15 },
      }).success,
    ).toBe(true);
    expect(
      promocionInputSchema.safeParse({
        ...base,
        tipo: 'PORCENTAJE',
        parametros: { porcentaje: 15, tope: 30.5 },
      }).success,
    ).toBe(true);
  });

  it.each([0, 0.5, 90.01, 95])('rechaza porcentaje fuera de 1..90 (%s)', (porcentaje) => {
    expect(mensajes({ ...base, tipo: 'PORCENTAJE', parametros: { porcentaje } })).toContain(
      'parametros.porcentaje: El porcentaje debe estar entre 1 y 90.',
    );
  });

  it('exige monto y compra mínima en MONTO_FIJO', () => {
    expect(mensajes({ ...base, tipo: 'MONTO_FIJO', parametros: {} })).toEqual(
      expect.arrayContaining([
        'parametros.monto: El monto es obligatorio.',
        'parametros.compraMinima: La compra mínima es obligatoria.',
      ]),
    );
  });

  it('exige el producto en DOS_POR_UNO', () => {
    expect(mensajes({ ...base, tipo: 'DOS_POR_UNO', parametros: {} })).toContain(
      'parametros.productoId: Selecciona el producto.',
    );
  });

  it('exige un precio mayor que 0 en PRECIO_ESPECIAL y máximo 2 decimales', () => {
    expect(mensajes({ ...base, tipo: 'PRECIO_ESPECIAL', parametros: { precio: 0 } })).toContain(
      'parametros.precio: El precio especial debe ser mayor que 0.',
    );
    expect(mensajes({ ...base, tipo: 'PRECIO_ESPECIAL', parametros: { precio: 1.999 } })).toContain(
      'parametros.precio: El precio especial admite como máximo 2 decimales.',
    );
  });

  it('rechaza una fecha de fin anterior a la de inicio', () => {
    expect(
      errores({
        ...base,
        vigenteDesde: '2026-12-10',
        vigenteHasta: '2026-12-01',
        tipo: 'PRECIO_ESPECIAL',
        parametros: { precio: 3 },
      }).vigenteHasta,
    ).toEqual(['La fecha de fin no puede ser anterior a la de inicio.']);
  });

  it('acepta la misma fecha de inicio y fin', () => {
    expect(
      promocionInputSchema.safeParse({
        ...base,
        vigenteDesde: '2026-12-10',
        vigenteHasta: '2026-12-10',
        tipo: 'PRECIO_ESPECIAL',
        parametros: { precio: 3 },
      }).success,
    ).toBe(true);
  });

  it('valida el formato del código', () => {
    expect(
      errores({ ...base, codigo: 'promo 1!', tipo: 'PRECIO_ESPECIAL', parametros: { precio: 3 } })
        .codigo,
    ).toEqual(['El código solo admite letras, números y guiones.']);
  });

  it('descarta parámetros que no corresponden al tipo', () => {
    const result = promocionInputSchema.parse({
      ...base,
      tipo: 'PRECIO_ESPECIAL',
      parametros: { precio: 3, porcentaje: 50 },
    });
    expect(result.parametros).toEqual({ precio: 3 });
  });
});

describe('filtros del listado', () => {
  it('ignora valores inválidos y aplica valores por defecto', () => {
    expect(
      parseFiltros({ tipo: 'NO_EXISTE', page: '-3', pageSize: '7', categoria: 'abc', q: '' }),
    ).toEqual({ page: 1, pageSize: 10 });
  });

  it('lee filtros válidos (y el primer valor si se repiten)', () => {
    expect(
      parseFiltros({
        tipo: 'DOS_POR_UNO',
        activo: 'false',
        vigencia: 'VIGENTE',
        categoria: ['3', '4'],
        page: '2',
        pageSize: '20',
        q: ' leche ',
      }),
    ).toEqual({
      tipo: 'DOS_POR_UNO',
      activo: 'false',
      vigencia: 'VIGENTE',
      categoria: 3,
      page: 2,
      pageSize: 20,
      q: 'leche',
    });
  });

  it('construye el query string omitiendo vacíos y valores por defecto', () => {
    expect(filtrosToQuery({ tipo: 'PORCENTAJE', page: 1, pageSize: 10 })).toBe('tipo=PORCENTAJE');
    expect(filtrosToQuery({ q: 'pan', page: 3, pageSize: 50 })).toBe('q=pan&page=3&pageSize=50');
  });
});
