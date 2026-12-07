import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import type { Profile } from '../net/store';
import type { Hud } from '../scene/Engine';
import { Phone, type PhoneProps } from './Phone';
import type { FriendsBox } from './useFriends';

const hud: Hud = {
  body: { lungs: 88, liver: 64 }, cig: null, glass: null, orders: [], busy: false, out: false, people: 3, over: null, last: null,
  needs: { thirst: 42, energy: 88, fun: 55, social: 38, health: 96 },
};
const profile: Profile = { ...EMPTY_PROFILE_DETAILS, wallet: 1240, cigarettes: 2, snack: 1, coffee: 0, pet_food: 1, bag: {}, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] };
const noop = () => undefined;
const FRIENDS: FriendsBox['list'] = [
  { id: 'a', nick: 'Тарас', aura: 6, vip: false, state: 'in', online: false, here: false },
  { id: 'b', nick: 'ВеселаВишня', aura: 12, vip: true, state: 'yes', online: true, here: true },
  { id: 'c', nick: 'Мирослава', aura: 3, vip: false, state: 'yes', online: true, here: false },
  { id: 'd', nick: 'Остап_77', aura: 1, vip: false, state: 'yes', online: false, here: false },
  { id: 'e', nick: 'Соломія', aura: 0, vip: false, state: 'out', online: false, here: false },
];
const box = (over: Partial<FriendsBox>): FriendsBox => ({ list: FRIENDS, error: '', busy: null, onLoad: noop, onAnswer: noop, onRemove: noop, ...over });

/** The phone with fixed game state, on the screen the story asks for. */
const Demo = ({ start, music, mic, friends = box({}) }: { start: NonNullable<PhoneProps['start']>; music: boolean; mic: boolean; friends?: FriendsBox }) => (
  <div style={{ position: 'relative', width: 380, height: 740 }}>
    <Phone hud={hud} profile={profile} look={DEFAULT_APPEARANCE} music={music} mic={mic} ear={!mic} onSound={noop} start={start} onClose={noop} onWish={noop} onUse={noop} onMusic={noop} onMic={noop} onJukebox={noop} onInvite={noop} friends={friends} onAction={noop} />
  </div>
);

const meta = { title: 'Гра/Телефон', component: Demo, args: { start: 'home', music: false, mic: false } } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { start: 'home' }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { start: 'sound', music: true, mic: true }, parameters: { pseudo: { active: true, focus: true } } };
/** The friends list while it comes from the server, and when the server cannot be reached. */
export const Loading: Story = { args: { start: 'contacts', friends: box({ list: null }) } };
export const Error: Story = { args: { start: 'contacts', friends: box({ list: null, error: 'Немає зв’язку з сервером' }) } };
export const Friends: Story = { args: { start: 'contacts' } };
export const FriendsEmpty: Story = { args: { start: 'contacts', friends: box({ list: [] }) } };
export const FriendAnswering: Story = { args: { start: 'contacts', friends: box({ busy: 'a' }) } };
export const Sound: Story = { args: { start: 'sound' } };
export const ProfileScreen: Story = { args: { start: 'profile' } };
