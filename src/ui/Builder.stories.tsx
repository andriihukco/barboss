import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { Builder } from './Builder';

function Demo({ lockPaid = false, owned = [] as string[], gender = 'female' as Appearance['gender'] }) {
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, gender, outfit: gender === 'male' ? 'vyshyvanka' : DEFAULT_APPEARANCE.outfit });
  return <div className="panel grid max-w-[400px] gap-3 p-4"><Builder look={look} owned={owned} onChange={setLook} lockPaid={lockPaid} /></div>;
}
const meta = { title: 'Герой/Конструктор', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
// no Loading: every picture is drawn in the browser, the list never waits for the server
export const Error: Story = { args: { lockPaid: true, gender: 'male' } };
