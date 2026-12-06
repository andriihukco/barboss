import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { Onboard, type Step } from './Onboard';

function Demo({ step = 0, name = 'ВеселаВишня', busy = false, adult = false }: { step?: Step; name?: string; busy?: boolean; adult?: boolean }) {
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, name });
  return <div className="relative min-h-[820px] overflow-hidden rounded-3xl bg-[#274644]"><Onboard look={look} owned={[]} ownNick={null} adult={adult} busy={busy} step={step} onChange={setLook} onDone={() => undefined} /></div>;
}
const meta = { title: 'Вхід/Створення героя', component: Demo, args: {} } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { step: 1 }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { step: 2, adult: true }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { step: 2, adult: true, busy: true } };
export const Error: Story = { args: { step: 0, name: 'ні' } };
export const AskAge: Story = { args: { step: 2 } };
