'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useTransition } from 'react';
import { DataTable, StatusBadge, type DataTableColumn } from '@promos/ui-kit';
import { formatIsoDate } from '@/lib/dates';
import { TIPO_LABELS, VIGENCIA_LABELS, VIGENCIA_TONES, describirParametros } from '../format';
import { filtrosToQuery, type FiltrosPromocion } from '../schema';
import type { PaginaResultado, Promocion } from '../types';
import styles from './PromocionesTabla.module.scss';
import { IconPencil } from '@/icons';

interface Props {
  resultado: PaginaResultado<Promocion>;
  filtros: FiltrosPromocion;
  productos: { id: number; nombre: string }[];
}

export function PromocionesTabla({ resultado, filtros, productos }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const nombreProducto = useMemo(() => {
    const mapa = new Map(productos.map((p) => [p.id, p.nombre]));
    return (id: number) => mapa.get(id);
  }, [productos]);

  const columns = useMemo<DataTableColumn<Promocion>[]>(
    () => [
      {
        id: 'codigo',
        header: 'Código',
        field: 'codigo',
        rowHeader: true,
        format: (codigo, p) => <Link href={`/promociones/${p.id}`}>{codigo}</Link>,
      },
      { id: 'nombre', header: 'Nombre', field: 'nombre' },
      { id: 'categoria', header: 'Categoría', field: 'categoriaNombre' },
      { id: 'tipo', header: 'Tipo', field: 'tipo', format: (tipo) => TIPO_LABELS[tipo] },
      {
        id: 'detalle',
        header: 'Detalle',
        render: (p) => describirParametros(p.tipo, p.parametros, nombreProducto),
      },
      {
        id: 'vigencia',
        header: 'Vigencia',
        render: (p) => (
          <div className={styles.vigencia}>
            <span>
              {formatIsoDate(p.vigenteDesde)} – {formatIsoDate(p.vigenteHasta)}
            </span>
            <StatusBadge
              label={VIGENCIA_LABELS[p.estadoVigencia]}
              tone={VIGENCIA_TONES[p.estadoVigencia]}
            />
          </div>
        ),
      },
      {
        id: 'estado',
        header: 'Estado',
        field: 'activo',
        format: (activo) => (
          <StatusBadge
            label={activo ? 'Activa' : 'Inactiva'}
            tone={activo ? 'success' : 'neutral'}
          />
        ),
      },
      {
        id: 'acciones',
        header: <span className="sr-only">Acciones</span>,
        align: 'end',
        render: (p) => (
          <Link
            href={`/promociones/${p.id}`}
            aria-label={`Editar ${p.codigo}`}
            className={styles.editLink}
          >
            <IconPencil />
            Editar
          </Link>
        ),
      },
    ],
    [nombreProducto],
  );

  const irAPagina = (page: number) => {
    const query = filtrosToQuery({ ...filtros, page });
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname));
  };

  return (
    <DataTable
      caption="Listado de promociones"
      hideCaption
      columns={columns}
      rows={resultado.items}
      getRowKey={(p) => p.id}
      loading={pending}
      emptyMessage="No hay promociones que coincidan con los filtros."
      pagination={{
        page: resultado.page,
        pageSize: resultado.pageSize,
        total: resultado.total,
        onPageChange: irAPagina,
      }}
    />
  );
}
