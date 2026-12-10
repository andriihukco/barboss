import type { Meta, StoryObj } from '@storybook/react-vite';
import { RAID_ICON_NAMES, RaidIcon } from './RaidIcons';

const Sheet = ({ size }: { size: number }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, width: 440, padding: 16, background: '#2a2420', borderRadius: 16 }}>
    {RAID_ICON_NAMES.map((n) => <span key={n} title={n}><RaidIcon name={n} size={size} /></span>)}
  </div>
);
const meta = { title: 'Задзеркалля/Іконки', component: Sheet, args: { size: 48 } } satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Every raid icon on the dark glass they are made for. */
export const Default: Story = {};
export const Hover: Story = { args: { size: 64 }, parameters: { pseudo: { hover: true } } };
/** The smallest size they are used at, in a chip. */
export const Active: Story = { args: { size: 20 }, parameters: { pseudo: { active: true } } };
// no Loading: icons are inline SVG, drawn at once
// no Error: icons are inline SVG and cannot fail to load
