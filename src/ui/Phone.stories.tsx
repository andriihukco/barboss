import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import type { Hud } from '../scene/Engine';
import { Phone, type PhoneProps } from './Phone';

const hud: Hud = {
  body: { lungs: 88, liver: 64 }, cig: null, glass: null, orders: [], busy: false, out: false, people: 3, over: null, last: null,
  needs: { thirst: 42, energy: 88, fun: 55, social: 38, health: 96 },
};
const profile: Profile = { ...EMPTY_PROFILE_DETAILS, wallet: 1240, cigarettes: 2, snack: 1, coffee: 0, pet_food: 1, bag: {}, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] };
const noop = () => undefined;

/** The phone with fixed game state, on the screen the story asks for. */
const Demo = ({ start, music, mic }: { start: NonNullable<PhoneProps['start']>; music: boolean; mic: boolean }) => (
  <div style={{ position: 'relative', width: 380, height: 740 }}>
    <Phone hud={hud} profile={profile} look={DEFAULT_APPEARANCE} music={music} mic={mic} ear={!mic} onSound={noop} start={start} onClose={noop} onWish={noop} onUse={noop} onMusic={noop} onMic={noop} onJukebox={noop} onInvite={noop} onAction={noop} />
  </div>
);

const meta = { title: 'Гра/Телефон', component: Demo, args: { start: 'home', music: false, mic: false } } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { start: 'home' }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { start: 'sound', music: true, mic: true }, parameters: { pseudo: { active: true, focus: true } } };
// no Loading: the phone shows the game state it is given and fetches nothing of its own
// no Error: the phone makes no requests, so it has no failure state of its own
export const ProfileScreen: Story = { args: { start: 'profile' } };
