import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('muestra el texto del estado (el color no es la única señal)', () => {
    render(<StatusBadge label="EN CURSO" tone="info" />);
    expect(screen.getByText('EN CURSO')).toBeInTheDocument();
  });

  it('usa tono neutral por defecto', () => {
    render(<StatusBadge label="PENDIENTE" />);
    expect(screen.getByText('PENDIENTE')).toHaveAttribute('data-tone', 'neutral');
  });

  it('acepta atributos nativos como role y aria-label', () => {
    render(<StatusBadge label="ERROR" tone="danger" role="status" aria-label="Estado: error" />);
    expect(screen.getByRole('status', { name: 'Estado: error' })).toHaveAttribute(
      'data-tone',
      'danger',
    );
  });
});
