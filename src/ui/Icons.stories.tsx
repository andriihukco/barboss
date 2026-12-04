import type { Meta, StoryObj } from '@storybook/react-vite';
import { NeedPic, POLY_NAMES, Poly } from './Icons';

const Sheet = ({ size }: { size: number }) => (
  <div className="panel flex w-[420px] flex-wrap gap-3 p-4">
    {POLY_NAMES.map((n) => <span key={n} title={n}><Poly name={n} size={size} /></span>)}
    {(['thirst', 'energy', 'fun', 'social', 'health'] as const).map((k) => <span key={k} title={k}><NeedPic k={k} size={size} /></span>)}
  </div>
);
const meta = { title: 'Основа/Іконки', component: Sheet, args: { size: 48 } } satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { size: 64 }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { size: 30 }, parameters: { pseudo: { active: true } } };
// no Loading: icons are inline SVG, drawn at once
// no Error: icons are inline SVG and cannot fail to load
