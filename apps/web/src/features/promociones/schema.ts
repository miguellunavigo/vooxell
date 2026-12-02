import { z } from 'zod';

/**
 * Esquemas compartidos por el formulario (cliente) y los route handlers (servidor):
 * la misma regla valida en ambos lados. El procedimiento almacenado vuelve a
 * validar como última barrera.
 */

export const TIPOS_PROMOCION = [
  'PORCENTAJE',
  'MONTO_FIJO',
  'DOS_POR_UNO',
  'PRECIO_ESPECIAL',
] as const;
export type TipoPromocion = (typeof TIPOS_PROMOCION)[number];

export const VIGENCIAS = ['VIGENTE', 'PROXIMA', 'VENCIDA'] as const;
export type Vigencia = (typeof VIGENCIAS)[number];

/** DECIMAL(12,2) en la base de datos. */
const MAX_MONTO = 9_999_999_999.99;

const tieneHastaDosDecimales = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

const monto = (campo: string) =>
  z
    .number({ error: `${campo} es obligatorio.` })
    .positive(`${campo} debe ser mayor que 0.`)
    .max(MAX_MONTO, `${campo} es demasiado grande.`)
    .refine(tieneHastaDosDecimales, `${campo} admite como máximo 2 decimales.`);

const fechaIso = (campo: string) =>
  z
    .string({ error: `${campo} es obligatoria.` })
    .min(1, `${campo} es obligatoria.`)
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${campo} no es una fecha válida.`);

export const parametrosPorcentajeSchema = z.object({
  porcentaje: z
    .number({ error: 'El porcentaje es obligatorio.' })
    .min(1, 'El porcentaje debe estar entre 1 y 90.')
    .max(90, 'El porcentaje debe estar entre 1 y 90.')
    .refine(tieneHastaDosDecimales, 'El porcentaje admite como máximo 2 decimales.'),
  // Opcional: en la BD se guarda como null cuando no hay tope.
  tope: monto('El tope').nullish(),
});

export const parametrosMontoFijoSchema = z.object({
  monto: monto('El monto'),
  compraMinima: z
    .number({ error: 'La compra mínima es obligatoria.' })
    .min(0, 'La compra mínima no puede ser negativa.')
    .max(MAX_MONTO, 'La compra mínima es demasiado grande.')
    .refine(tieneHastaDosDecimales, 'La compra mínima admite como máximo 2 decimales.'),
});

export const parametrosDosPorUnoSchema = z.object({
  productoId: z
    .number({ error: 'Selecciona el producto.' })
    .int('Selecciona el producto.')
    .positive('Selecciona el producto.'),
});

export const parametrosPrecioEspecialSchema = z.object({
  precio: monto('El precio especial'),
});

const promocionBaseSchema = z.object({
  codigo: z
    .string()
    .trim()
    .min(3, 'El código debe tener entre 3 y 30 caracteres.')
    .max(30, 'El código debe tener entre 3 y 30 caracteres.')
    .regex(/^[A-Za-z0-9-]+$/, 'El código solo admite letras, números y guiones.'),
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre debe tener entre 3 y 150 caracteres.')
    .max(150, 'El nombre debe tener entre 3 y 150 caracteres.'),
  categoriaId: z
    .number({ error: 'Selecciona una categoría.' })
    .int()
    .positive('Selecciona una categoría.'),
  vigenteDesde: fechaIso('La fecha de inicio'),
  vigenteHasta: fechaIso('La fecha de fin'),
  activo: z.boolean(),
});

/** Los parámetros cambian según el tipo: unión discriminada por `tipo`. */
export const promocionInputSchema = z
  .discriminatedUnion('tipo', [
    promocionBaseSchema.extend({
      tipo: z.literal('PORCENTAJE'),
      parametros: parametrosPorcentajeSchema,
    }),
    promocionBaseSchema.extend({
      tipo: z.literal('MONTO_FIJO'),
      parametros: parametrosMontoFijoSchema,
    }),
    promocionBaseSchema.extend({
      tipo: z.literal('DOS_POR_UNO'),
      parametros: parametrosDosPorUnoSchema,
    }),
    promocionBaseSchema.extend({
      tipo: z.literal('PRECIO_ESPECIAL'),
      parametros: parametrosPrecioEspecialSchema,
    }),
  ])
  .superRefine((valor, ctx) => {
    // Las fechas ISO (YYYY-MM-DD) se pueden comparar como texto.
    if (valor.vigenteDesde && valor.vigenteHasta && valor.vigenteHasta < valor.vigenteDesde) {
      ctx.addIssue({
        code: 'custom',
        path: ['vigenteHasta'],
        message: 'La fecha de fin no puede ser anterior a la de inicio.',
      });
    }
  });

export type PromocionInput = z.output<typeof promocionInputSchema>;
export type PromocionFormValues = z.input<typeof promocionInputSchema>;
export type ParametrosPromocion = PromocionInput['parametros'];

/** rowversion de SQL Server (8 bytes) en hexadecimal. */
export const versionSchema = z
  .string({ error: 'La versión es obligatoria.' })
  .regex(/^[0-9a-fA-F]{16}$/, 'La versión no es válida.');

export const actualizarPromocionSchema = z.object({ version: versionSchema });

/** Valores iniciales de los parámetros al elegir un tipo en el formulario. */
export const PARAMETROS_VACIOS: Record<TipoPromocion, Record<string, undefined>> = {
  PORCENTAJE: { porcentaje: undefined, tope: undefined },
  MONTO_FIJO: { monto: undefined, compraMinima: undefined },
  DOS_POR_UNO: { productoId: undefined },
  PRECIO_ESPECIAL: { precio: undefined },
};

/* ------------------------------------------------------------- filtros */

export const TAMANOS_PAGINA = [10, 20, 50] as const;

/**
 * Filtros del listado (vienen de la URL). Cualquier valor inválido se ignora
 * en lugar de romper la página.
 */
export const filtrosPromocionSchema = z.object({
  categoria: z.coerce.number().int().positive().optional().catch(undefined),
  tipo: z.enum(TIPOS_PROMOCION).optional().catch(undefined),
  activo: z.enum(['true', 'false']).optional().catch(undefined),
  vigencia: z.enum(VIGENCIAS).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
  pageSize: z.coerce
    .number()
    .refine((n) => (TAMANOS_PAGINA as readonly number[]).includes(n))
    .catch(10),
});

export type FiltrosPromocion = z.output<typeof filtrosPromocionSchema>;

/** Normaliza searchParams de Next (pueden traer arreglos) y valida los filtros. */
export function parseFiltros(
  searchParams: Record<string, string | string[] | undefined> | URLSearchParams,
): FiltrosPromocion {
  const plano: Record<string, string | undefined> = {};
  if (searchParams instanceof URLSearchParams) {
    searchParams.forEach((value, key) => {
      plano[key] ??= value;
    });
  } else {
    for (const [key, value] of Object.entries(searchParams)) {
      plano[key] = Array.isArray(value) ? value[0] : value;
    }
  }
  // Los parámetros vacíos en la URL equivalen a "sin filtro".
  for (const key of Object.keys(plano)) {
    if (plano[key] === '') plano[key] = undefined;
  }
  return filtrosPromocionSchema.parse(plano);
}

/** Construye el query string del listado omitiendo valores vacíos o por defecto. */
export function filtrosToQuery(filtros: Partial<FiltrosPromocion>): string {
  const params = new URLSearchParams();
  if (filtros.categoria) params.set('categoria', String(filtros.categoria));
  if (filtros.tipo) params.set('tipo', filtros.tipo);
  if (filtros.activo) params.set('activo', filtros.activo);
  if (filtros.vigencia) params.set('vigencia', filtros.vigencia);
  if (filtros.q) params.set('q', filtros.q);
  if (filtros.page && filtros.page > 1) params.set('page', String(filtros.page));
  if (filtros.pageSize && filtros.pageSize !== 10) params.set('pageSize', String(filtros.pageSize));
  return params.toString();
}
