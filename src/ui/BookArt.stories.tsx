import type { Meta, StoryObj } from '@storybook/react-vite';
import { SCALES } from '../game/guestbook';
import { ArtAura, ArtEarn, ArtFeed, ArtHall, ScaleIcon } from './BookArt';

const Sheet = () => (
  <div style={{ display: 'grid', gap: 16, maxWidth: 520 }}>
    <div style={{ display: 'grid', gap: 6 }}>{SCALES.map((s) => <div key={s.id} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>{[1, 2, 3, 4, 5].map((i) => <ScaleIcon key={i} scale={s.id} on={i <= 3} size={36} />)}<span style={{ marginLeft: 8 }}>{s.name}</span></div>)}</div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}><ArtEarn /><ArtFeed /><ArtAura /><ArtHall /></div>
  </div>
);
const meta = { title: 'Зала/Малюнки книги', component: Sheet } satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
// no Hover: the pictures are decoration and cannot be pressed
// no Active: the pictures are decoration and cannot be pressed
// no Loading: they are drawn from code, nothing is fetched
// no Error: they are drawn from code and cannot fail
