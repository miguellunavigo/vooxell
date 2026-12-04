'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useTransition } from 'react';
import { DataTable, StatusBadge, type DataTableColumn } from '@promos/ui-kit';
import { formatDateTime } from '@/lib/dates';
import type { PaginaResultado } from '@/features/promociones/types';
import { ESTADO_LABELS, ESTADO_TONES, formatDuracion, type EjecucionRecalculo } from '../types';

interface Props {
  resultado: PaginaResultado<EjecucionRecalculo>;
  timeZone: string;
}

/** Ejecuciones anteriores del recálculo, paginadas en el servidor. */
export function RecalculoHistorial({ resultado, timeZone }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const columns = useMemo<DataTableColumn<EjecucionRecalculo>[]>(
    () => [
      { id: 'id', header: 'N.º', field: 'id', rowHeader: true, format: (id) => `#${id}` },
      {
        id: 'estado',
        header: 'Estado',
        field: 'estado',
        format: (estado) => (
          <StatusBadge label={ESTADO_LABELS[estado]} tone={ESTADO_TONES[estado]} />
        ),
      },
      {
        id: 'progreso',
        header: 'Progreso',
        field: 'progreso',
        align: 'end',
        format: (p) => `${p} %`,
      },
      {
        id: 'productos',
        header: 'Productos',
        align: 'end',
        render: (e) => `${e.productosProcesados} / ${e.productosTotal}`,
      },
      { id: 'usuario', header: 'Iniciado por', field: 'iniciadoPor' },
      {
        id: 'inicio',
        header: 'Inicio',
        field: 'inicio',
        format: (inicio) => <time dateTime={inicio}>{formatDateTime(inicio, timeZone)}</time>,
      },
      {
        id: 'duracion',
        header: 'Duración',
        render: (e) => (e.fin ? formatDuracion(e.inicio, e.fin) : 'En curso'),
      },
      { id: 'mensaje', header: 'Mensaje', field: 'mensaje', format: (m) => m ?? '—' },
    ],
    [timeZone],
  );

  return (
    <DataTable
      caption="Ejecuciones anteriores"
      hideCaption
      columns={columns}
      rows={resultado.items}
      getRowKey={(e) => e.id}
      loading={pending}
      emptyMessage="Todavía no hay ejecuciones."
      pagination={{
        page: resultado.page,
        pageSize: resultado.pageSize,
        total: resultado.total,
        onPageChange: (page) =>
          startTransition(() => router.push(page > 1 ? `${pathname}?page=${page}` : pathname)),
      }}
    />
  );
}
