import type { Meta, StoryObj } from '@storybook/react';
import { StatusBadge } from './StatusBadge';

const meta = {
  title: 'Componentes/StatusBadge',
  component: StatusBadge,
  args: { label: 'En curso', tone: 'info' },
  argTypes: {
    tone: {
      control: 'inline-radio',
      options: ['neutral', 'info', 'success', 'warning', 'danger'],
    },
  },
} satisfies Meta<typeof StatusBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const EnCurso: Story = { args: { label: 'En curso', tone: 'info', pulse: true } };

/** Los estados del recálculo con su tono. */
export const Todos: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
      <StatusBadge label="Pendiente" tone="neutral" />
      <StatusBadge label="En curso" tone="info" pulse />
      <StatusBadge label="Completado" tone="success" />
      <StatusBadge label="Próxima" tone="warning" />
      <StatusBadge label="Con error" tone="danger" />
    </div>
  ),
};
