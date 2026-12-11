import type { Meta, StoryObj } from '@storybook/react-vite';
import { POLY_ICON_NAMES, PolyIcon } from './PolyIcons';

function All({ size = 40 }: { size?: number }) {
  return <div className="grid grid-cols-6 gap-3 bg-cream p-4 sm:grid-cols-8">{POLY_ICON_NAMES.map((n) => <div key={n} className="grid justify-items-center gap-1 rounded-xl bg-white p-2 text-[10px] font-bold text-wood/70"><PolyIcon name={n} size={size} />{n}</div>)}</div>;
}
const meta = { title: 'Вхід/Іконки', component: All, args: {} } satisfies Meta<typeof All>;
export default meta;
type Story = StoryObj<typeof meta>;

// no Hover: the icons are pictures, not controls
// no Active: the icons are pictures, not controls
// no Loading: they are drawn from code, nothing is fetched
// no Error: a name that is unknown draws a spark instead of failing
export const Default: Story = {};
export const Small: Story = { args: { size: 22 } };
