import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { BodyFields } from './BodyFields';

function Demo({ start = {} }: { start?: Partial<Appearance> }) {
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, ...start });
  return <div className="w-[360px] bg-cream p-4"><BodyFields look={look} onChange={setLook} /></div>;
}
const meta = { title: 'Вигляд/Тіло', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { start: { height: 40, build: 50, muscle: -30 } }, parameters: { pseudo: { focusVisible: true } } };
export const Custom: Story = { args: { start: { height: -60, build: -100, muscle: 100, skin: '#6e4630' } } };
// no Loading: the sliders change the figure at once, nothing is fetched.
// no Error: every value is clamped to -100..100 and the server keeps only what it understands, so there is nothing to refuse.
