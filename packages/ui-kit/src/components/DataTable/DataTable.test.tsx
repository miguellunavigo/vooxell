import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from './DataTable';
import type { DataTableColumn } from './types';

interface Fila {
  id: number;
  codigo: string;
  precio: number;
  activo: boolean;
}

const filas: Fila[] = [
  { id: 1, codigo: 'PROMO-001', precio: 10.5, activo: true },
  { id: 2, codigo: 'PROMO-002', precio: 3, activo: false },
];

const columnas: DataTableColumn<Fila>[] = [
  { id: 'codigo', header: 'Código', field: 'codigo', rowHeader: true },
  // `value` se infiere como number gracias a `field: 'precio'`.
  { id: 'precio', header: 'Precio', field: 'precio', align: 'end', format: (v) => v.toFixed(2) },
  { id: 'estado', header: 'Estado', render: (row) => (row.activo ? 'Activa' : 'Inactiva') },
];

describe('DataTable', () => {
  it('renderiza caption, encabezados y celdas (field, format y render)', () => {
    render(
      <DataTable caption="Promociones" columns={columnas} rows={filas} getRowKey={(r) => r.id} />,
    );

    const table = screen.getByRole('table', { name: 'Promociones' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Código', 'Precio', 'Estado']);
    expect(within(table).getByRole('rowheader', { name: 'PROMO-001' })).toBeInTheDocument();
    expect(within(table).getByText('10.50')).toBeInTheDocument();
    expect(within(table).getByText('Inactiva')).toBeInTheDocument();
  });

  it('muestra el mensaje vacío cuando no hay filas', () => {
    render(
      <DataTable
        caption="Promociones"
        columns={columnas}
        rows={[]}
        getRowKey={(r) => r.id}
        emptyMessage="Sin promociones"
      />,
    );
    expect(screen.getByText('Sin promociones')).toBeInTheDocument();
  });

  it('marca aria-busy mientras carga', () => {
    render(
      <DataTable
        caption="Promociones"
        columns={columnas}
        rows={filas}
        getRowKey={(r) => r.id}
        loading
      />,
    );
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  });

  it('pagina en el servidor: informa el rango y pide la página siguiente', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(
      <DataTable
        caption="Promociones"
        columns={columnas}
        rows={filas}
        getRowKey={(r) => r.id}
        pagination={{ page: 1, pageSize: 2, total: 5, onPageChange }}
      />,
    );

    const nav = screen.getByRole('navigation', { name: 'Paginación' });
    expect(within(nav).getByText('Mostrando 1–2 de 5 · Página 1 de 3')).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Anterior' })).toBeDisabled();

    await user.click(within(nav).getByRole('button', { name: 'Siguiente' }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    await user.click(within(nav).getByRole('button', { name: 'Última página' }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
  });
});

// Verificación de tipos (no se ejecuta): un campo inexistente no compila.
// @ts-expect-error 'noExiste' no es una clave de Fila
const _columnaInvalida: DataTableColumn<Fila> = { id: 'x', header: 'X', field: 'noExiste' };
void _columnaInvalida;
