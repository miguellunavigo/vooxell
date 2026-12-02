import type { PromocionInput } from './schema';
import type { SnapshotPromocion } from './types';

/** Convierte los datos de una promoción al formato de las fotografías del historial. */
export function toSnapshot(p: PromocionInput): SnapshotPromocion {
  return {
    codigo: p.codigo.trim().toUpperCase(),
    nombre: p.nombre.trim(),
    categoria_id: p.categoriaId,
    tipo: p.tipo,
    parametros: Object.fromEntries(
      Object.entries(p.parametros).map(([k, v]) => [k, v ?? null]),
    ) as Record<string, unknown>,
    vigente_desde: p.vigenteDesde,
    vigente_hasta: p.vigenteHasta,
    activo: p.activo,
  };
}

export const CAMPOS_SNAPSHOT: readonly (keyof SnapshotPromocion)[] = [
  'codigo',
  'nombre',
  'categoria_id',
  'tipo',
  'parametros',
  'vigente_desde',
  'vigente_hasta',
  'activo',
];

/** Serialización estable (claves ordenadas) para comparar objetos JSON. */
function estable(valor: unknown): string {
  if (valor === null || typeof valor !== 'object') return JSON.stringify(valor ?? null);
  if (Array.isArray(valor)) return `[${valor.map(estable).join(',')}]`;
  const obj = valor as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${estable(obj[k])}`)
    .join(',')}}`;
}

/**
 * Campos que cambiaron entre dos fotografías. En una creación (`anteriores` null)
 * se devuelven todos los campos.
 */
export function camposModificados(
  anteriores: SnapshotPromocion | null,
  nuevos: SnapshotPromocion,
): (keyof SnapshotPromocion)[] {
  if (!anteriores) return [...CAMPOS_SNAPSHOT];
  return CAMPOS_SNAPSHOT.filter((campo) => estable(anteriores[campo]) !== estable(nuevos[campo]));
}
