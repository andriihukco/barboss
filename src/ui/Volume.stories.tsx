import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Volume } from './Volume';

/** The slider is live in every story, so dragging it shows the words change with the fill. */
const Demo = ({ value, disabled, tone }: { value: number; disabled?: boolean; tone: 'dark' | 'light' }) => {
  const [v, setV] = useState(value);
  return <div style={{ width: 340, padding: 8, borderRadius: 16, background: tone === 'dark' ? '#3a1622' : '#faf8f5' }}><Volume icon="talk" label="Голоси гравців" value={v} onChange={setV} disabled={disabled} tone={tone} /></div>;
};
const meta = { title: 'Гра/Гучність', component: Demo, args: { value: 0.7, tone: 'dark' } } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focusVisible: true } } };
// no Loading: the level is read from this device at once, there is nothing to wait for
// no Error: saving on the device cannot fail in a way the player can fix; in private mode the level holds until the page closes
export const Off: Story = { args: { value: 0 } };
export const Disabled: Story = { args: { disabled: true } };
export const Light: Story = { args: { tone: 'light' } };
