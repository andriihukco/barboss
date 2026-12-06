import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import { Hud } from './Hud';

const noop = () => undefined;
const meta = { title: 'Гра/Інтерфейс', component: Hud, decorators: [(S) => <div style={{ position: 'relative', height: 600 }}><S /></div>], args: {
  phone: false, onPhone: () => undefined, ear: true, onSound: () => undefined,
  hud: { body: { lungs: 88, liver: 64 }, cig: null, orders: [], busy: false, out: false, people: 3, over: null, last: null, needs: { thirst: 42, energy: 88, fun: 55, social: 38, health: 96 } },
  profile: { ...EMPTY_PROFILE_DETAILS, wallet: 1240, cigarettes: 2, snack: 1, coffee: 1, pet_food: 2, bag: {}, appearance: DEFAULT_APPEARANCE, nick: 'Оксана', aura: 3, owned: [] }, look: DEFAULT_APPEARANCE,
  first: false, music: false, calm: false, canTime: false, mic: false, unread: 0, called: false, onChat: noop, onView: noop, onMic: noop, onGestures: noop, onBag: noop, onMusic: noop, onEdit: noop, onInvite: noop, onWallet: noop, onJukebox: noop, onAds: noop, onTime: noop, onUse: noop, onWish: noop, onTurn: noop, onZoom: noop,
} } satisfies Meta<typeof Hud>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { first: true }, parameters: { pseudo: { active: true } } };
// no Loading: it shows the game state it is given
// no Error: it makes no requests
/** Microphone and sound switched on: the buttons turn dark and lose their slash. */
export const Sound: Story = { args: { mic: true, ear: true } };
/** Microphone and speakers off: both buttons show a slash. */
export const Muted: Story = { args: { mic: false, ear: false } };
/** Unread lines show a dot on the chat button; a red one when somebody called the player by name. */
/** The microphone is on: a level bar and who hears the player. */
export const MicCheck: Story = { args: { mic: true, voice: { on: true, level: 0.04, inRange: 2, connected: 1, trying: 1, lost: 0 } } };
/** An admin has a button for the staff panel. */
export const Admin: Story = { args: { onAdmin: noop } };
export const ChatUnread: Story = { args: { unread: 3, called: true } };
