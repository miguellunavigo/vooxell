'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@promos/ui-kit';
import { TIPO_LABELS, VIGENCIA_LABELS } from '../format';
import {
  TAMANOS_PAGINA,
  TIPOS_PROMOCION,
  VIGENCIAS,
  filtrosToQuery,
  type FiltrosPromocion,
} from '../schema';
import type { Categoria } from '../types';
import styles from './PromocionesFiltros.module.scss';

interface FiltrosForm {
  q: string;
  categoria: string;
  tipo: string;
  activo: string;
  vigencia: string;
  pageSize: string;
}

function toForm(filtros: FiltrosPromocion): FiltrosForm {
  return {
    q: filtros.q ?? '',
    categoria: filtros.categoria ? String(filtros.categoria) : '',
    tipo: filtros.tipo ?? '',
    activo: filtros.activo ?? '',
    vigencia: filtros.vigencia ?? '',
    pageSize: String(filtros.pageSize),
  };
}

interface Props {
  filtros: FiltrosPromocion;
  categorias: Categoria[];
}

/** Filtros del listado. Al aplicar, actualiza la URL y el servidor vuelve a consultar. */
export function PromocionesFiltros({ filtros, categorias }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset } = useForm<FiltrosForm>({
    values: toForm(filtros),
  });

  const navegar = (valores: FiltrosForm) => {
    const query = filtrosToQuery({
      q: valores.q.trim() || undefined,
      categoria: valores.categoria ? Number(valores.categoria) : undefined,
      tipo: (valores.tipo || undefined) as FiltrosPromocion['tipo'],
      activo: (valores.activo || undefined) as FiltrosPromocion['activo'],
      vigencia: (valores.vigencia || undefined) as FiltrosPromocion['vigencia'],
      pageSize: Number(valores.pageSize),
      page: 1, // un filtro nuevo siempre vuelve a la primera página
    });
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname));
  };

  const limpiar = () => {
    reset(toForm({ page: 1, pageSize: 10 }));
    startTransition(() => router.push(pathname));
  };

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit(navegar)}
      role="search"
      aria-label="Filtrar promociones"
    >
      <div className={styles.field}>
        <label htmlFor="filtro-q">Buscar</label>
        <input id="filtro-q" type="search" placeholder="Código o nombre" {...register('q')} />
      </div>

      <div className={styles.field}>
        <label htmlFor="filtro-categoria">Categoría</label>
        <select id="filtro-categoria" {...register('categoria')}>
          <option value="">Todas</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filtro-tipo">Tipo</label>
        <select id="filtro-tipo" {...register('tipo')}>
          <option value="">Todos</option>
          {TIPOS_PROMOCION.map((t) => (
            <option key={t} value={t}>
              {TIPO_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filtro-activo">Estado</label>
        <select id="filtro-activo" {...register('activo')}>
          <option value="">Todos</option>
          <option value="true">Activa</option>
          <option value="false">Inactiva</option>
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filtro-vigencia">Vigencia</label>
        <select id="filtro-vigencia" {...register('vigencia')}>
          <option value="">Todas</option>
          {VIGENCIAS.map((v) => (
            <option key={v} value={v}>
              {VIGENCIA_LABELS[v]}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="filtro-page-size">Por página</label>
        <select id="filtro-page-size" {...register('pageSize')}>
          {TAMANOS_PAGINA.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.actions}>
        <Button type="submit" loading={pending}>
          Aplicar filtros
        </Button>
        <Button variant="secondary" onClick={limpiar} disabled={pending}>
          Limpiar
        </Button>
      </div>
    </form>
  );
}
