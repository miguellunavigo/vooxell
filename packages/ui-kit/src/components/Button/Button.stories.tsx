import type { Meta, StoryObj } from '@storybook/react';
import { fn } from '@storybook/test';
import { Button } from './Button';

const meta = {
  title: 'Componentes/Button',
  component: Button,
  args: { children: 'Guardar', onClick: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'danger', 'ghost'] },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Secondary: Story = { args: { variant: 'secondary', children: 'Cancelar' } };
export const Danger: Story = { args: { variant: 'danger', children: 'Sobrescribir' } };
export const Ghost: Story = { args: { variant: 'ghost', children: 'Ver más' } };
export const Small: Story = { args: { size: 'sm', children: 'Anterior' } };
export const Loading: Story = { args: { loading: true, children: 'Guardando…' } };
export const Disabled: Story = { args: { disabled: true } };

export const WithIcon: Story = {
  args: {
    children: 'Lanzar recálculo',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M7 4.5v15l12-7.5z" />
      </svg>
    ),
  },
};
