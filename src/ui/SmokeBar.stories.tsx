import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CigState } from '../scene/cigarette';
import { SmokeBar } from './SmokeBar';

const lit: CigState = { kind: 'cig', lighter: 'matches', lit: 1, left: 0.7, ash: 0.12, busy: false, aim: false, target: null };
const meta = { title: 'Місто/Цигарка', component: SmokeBar, args: { cig: lit, onPuff: () => undefined, onTap: () => undefined, onAim: () => undefined, onPutAway: () => undefined }, decorators: [(S) => <div style={{ position: 'fixed', inset: 0, background: '#3b4a6b' }}><S /></div>] } satisfies Meta<typeof SmokeBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** Being lit with a lighter: every button waits until the tip catches. */
export const Loading: Story = { args: { cig: { ...lit, lighter: 'lighter-petrol', lit: 0.4, left: 1, ash: 0, busy: true } } };
/** Aiming, before the first drag: the corner says what to do, the main button puts it off. */
export const Aiming: Story = { args: { cig: { ...lit, aim: true } } };
/** Aiming over an urn. */
export const OnBin: Story = { args: { cig: { ...lit, aim: true, target: 'bin' } } };
/** Aiming off the urn: the result is said before the throw. */
export const Error: Story = { args: { cig: { ...lit, aim: true, target: 'street' } } };
/** Mid-drag: every button waits until the hand is down again. */
export const Busy: Story = { args: { cig: { ...lit, busy: true } } };
/** Burned down to the filter: the throw becomes the main action. */
export const Empty: Story = { args: { cig: { ...lit, left: 0, ash: 0 } } };
/** A stick in the heater: no ash; the butt is thrown like a cigarette's. */
export const Heater: Story = { args: { cig: { ...lit, kind: 'stick', ash: 0 } } };
/** The vape: no ash and no butt, it is put away. */
export const Vape: Story = { args: { cig: { ...lit, kind: 'vape', ash: 0 } } };
