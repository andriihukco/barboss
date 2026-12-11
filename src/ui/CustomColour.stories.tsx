import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { CustomColour } from './CustomColour';

function Demo({ start = '' }: { start?: string }) {
  const [hex, setHex] = useState(start);
  return <div className="flex items-center gap-3 bg-cream p-4"><CustomColour title="Верх" value={hex} active={!!hex} onPick={setHex} /><output className="text-sm font-bold">{hex || 'не вибрано'}</output></div>;
}
const meta = { title: 'Вигляд/Свій колір', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { start: '#2a7f62' }, parameters: { pseudo: { focusVisible: true } } };
// no Loading: the figure answers at once, nothing is fetched.
// no Error: every value the picker gives is a valid colour, and the server keeps only six-digit hex.
