'use client';

import { useMemo } from 'react';
import { DataTable, StatusBadge, type DataTableColumn } from '@promos/ui-kit';
import { formatDateTime } from '@/lib/dates';
import { CAMPO_LABELS, formatearValorCampo, type Catalogos } from '../format';
import { camposModificados } from '../historial';
import type { Categoria, HistorialEntrada, Producto } from '../types';
import styles from './HistorialPromocion.module.scss';

interface Props {
  entradas: HistorialEntrada[];
  categorias: Categoria[];
  productos: Producto[];
  timeZone: string;
}

/** Auditoría de una promoción: quién cambió qué y cuándo. */
export function HistorialPromocion({ entradas, categorias, productos, timeZone }: Props) {
  const catalogos = useMemo<Catalogos>(() => {
    const cats = new Map(categorias.map((c) => [c.id, c.nombre]));
    const prods = new Map(productos.map((p) => [p.id, p.nombre]));
    return { nombreCategoria: (id) => cats.get(id), nombreProducto: (id) => prods.get(id) };
  }, [categorias, productos]);

  const columns = useMemo<DataTableColumn<HistorialEntrada>[]>(
    () => [
      {
        id: 'fecha',
        header: 'Fecha',
        field: 'fecha',
        rowHeader: true,
        width: '12rem',
        format: (fecha) => <time dateTime={fecha}>{formatDateTime(fecha, timeZone)}</time>,
      },
      { id: 'usuario', header: 'Usuario', field: 'usuario', width: '10rem' },
      {
        id: 'operacion',
        header: 'Operación',
        field: 'operacion',
        width: '9rem',
        format: (op) =>
          op === 'CREAR' ? (
            <StatusBadge label="Creación" tone="info" />
          ) : (
            <StatusBadge label="Modificación" tone="warning" />
          ),
      },
      {
        id: 'cambios',
        header: 'Cambios',
        render: (entrada) => {
          const campos = camposModificados(entrada.anteriores, entrada.nuevos);
          if (campos.length === 0) return 'Sin cambios en los datos.';
          return (
            <ul className={styles.cambios}>
              {campos.map((campo) => (
                <li key={campo}>
                  <strong>{CAMPO_LABELS[campo]}:</strong>{' '}
                  {entrada.anteriores ? (
                    <>
                      <span className={styles.antes}>
                        <span className="sr-only">antes </span>
                        {formatearValorCampo(campo, entrada.anteriores, catalogos)}
                      </span>{' '}
                      <span aria-hidden="true">→</span>{' '}
                      <span className={styles.despues}>
                        <span className="sr-only">ahora </span>
                        {formatearValorCampo(campo, entrada.nuevos, catalogos)}
                      </span>
                    </>
                  ) : (
                    formatearValorCampo(campo, entrada.nuevos, catalogos)
                  )}
                </li>
              ))}
            </ul>
          );
        },
      },
    ],
    [catalogos, timeZone],
  );

  return (
    <DataTable
      caption="Historial de cambios"
      hideCaption
      columns={columns}
      rows={entradas}
      getRowKey={(e) => e.id}
      emptyMessage="Esta promoción no tiene cambios registrados."
    />
  );
}
