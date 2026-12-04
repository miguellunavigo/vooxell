import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { StatusBadge } from '../StatusBadge';
import { DataTable } from './DataTable';
import type { DataTableColumn } from './types';

interface Promo {
  id: number;
  codigo: string;
  nombre: string;
  descuento: number;
  activo: boolean;
}

const todas: Promo[] = Array.from({ length: 23 }, (_, i) => ({
  id: i + 1,
  codigo: `PROMO-${String(i + 1).padStart(3, '0')}`,
  nombre: `Promoción de ejemplo ${i + 1}`,
  descuento: 5 + ((i * 7) % 60),
  activo: i % 4 !== 0,
}));

const columns: DataTableColumn<Promo>[] = [
  { id: 'codigo', header: 'Código', field: 'codigo', rowHeader: true },
  { id: 'nombre', header: 'Nombre', field: 'nombre' },
  {
    id: 'descuento',
    header: 'Descuento',
    field: 'descuento',
    align: 'end',
    format: (v) => `${v} %`,
  },
  {
    id: 'estado',
    header: 'Estado',
    field: 'activo',
    format: (activo) => (
      <StatusBadge label={activo ? 'Activa' : 'Inactiva'} tone={activo ? 'success' : 'neutral'} />
    ),
  },
];

const meta = {
  title: 'Componentes/DataTable',
  component: DataTable<Promo>,
  args: {
    caption: 'Promociones',
    columns,
    rows: todas.slice(0, 5),
    getRowKey: (p: Promo) => p.id,
  },
} satisfies Meta<typeof DataTable<Promo>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Basica: Story = {};
export const Vacia: Story = { args: { rows: [], emptyMessage: 'No hay promociones.' } };
export const Cargando: Story = { args: { loading: true } };

/** Paginación "en el servidor" simulada con un slice. */
export const ConPaginacion: Story = {
  render: (args) => {
    const [page, setPage] = useState(1);
    const pageSize = 5;
    return (
      <DataTable
        {...args}
        rows={todas.slice((page - 1) * pageSize, page * pageSize)}
        pagination={{ page, pageSize, total: todas.length, onPageChange: setPage }}
      />
    );
  },
};
