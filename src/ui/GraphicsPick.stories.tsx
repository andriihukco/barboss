import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { Pref, Tier } from '../scene/quality';
import { GraphicsPick } from './GraphicsPick';
import './phone.css';

/** Live in every story: picking changes the choice, and the card says when a restart is needed. */
const Demo = ({ pref, running, wanted }: { pref: Pref; running: Tier; wanted?: Tier }) => {
  const [p, setP] = useState(pref);
  return (
    <div className="phone" style={{ width: 340, padding: 12 }}>
      <GraphicsPick pref={p} running={running} wanted={wanted ?? (p === 'auto' ? running : p)} onPick={setP} onReload={() => undefined} />
    </div>
  );
};
const meta = { title: 'Гра/Графіка', component: Demo, args: { pref: 'auto', running: 'high' } } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focusVisible: true } } };
// no Loading: the choice is read from this device at once, there is nothing to wait for
// no Error: saving on the device cannot fail in a way the player can fix; in private mode the choice holds until the page closes
export const Low: Story = { args: { pref: 'low', running: 'low' } };
/** The choice differs from what is running: the card asks for a restart. */
export const NeedsRestart: Story = { args: { pref: 'low', running: 'high', wanted: 'low' } };
