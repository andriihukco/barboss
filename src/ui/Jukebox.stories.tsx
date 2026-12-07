import type { Meta, StoryObj } from '@storybook/react-vite';
import type { JukeboxState } from '../game/queue';
import { THEME } from '../game/theme';
import { Jukebox } from './Jukebox';

const state = (mine: number): JukeboxState => ({
  t: 'j', mine,
  now: { src: 'paid', key: 'paid-1', title: 'Україна', artist: 'Тарас Петриненко', by: 'Оксана', sec: 30, ago: 9 },
  queue: [{ id: 2, title: 'Музико моя', artist: 'Василь Зінкевич', by: 'Тарас', mine: false }, { id: 3, title: 'Смерека', artist: 'Микола та Анатолій Гнатюки', by: 'Ви', mine: true }],
});
const admin = { onSet: () => Promise.resolve(), onSkip: () => Promise.resolve() };
const meta = { title: 'Музика/Автомат', component: Jukebox, decorators: [(S) => { THEME.christmas = false; return <div style={{ position: 'relative', height: 700 }}><S /></div>; }], args: { state: state(1), heard: null, wallet: 120, muted: false, busy: null, error: '', onOrder: () => undefined, onMute: () => undefined, onClose: () => undefined, musicVol: 0.8, onMusicVol: () => undefined } } satisfies Meta<typeof Jukebox>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The payment is going through: every button waits. */
export const Loading: Story = { args: { busy: 7 } };
export const Error: Story = { args: { error: 'Не вистачає гривень', wallet: 5 } };
/** Nobody has paid: the bar's own music plays. */
export const OwnMusic: Story = { args: { state: { t: 'j', mine: 0, queue: [], now: { src: 'own', key: 'w-pop-upbeat', title: 'Pop Upbeat', artist: 'The_Mountain', url: '/music/w-pop-upbeat.mp3', sec: 102, ago: 20 } }, muted: true } };
export const LimitReached: Story = { args: { state: state(2) } };
/** Christmas: the carols tab comes first and the bar's own music is bells. */
export const Christmas: Story = {
  decorators: [(S) => { THEME.christmas = true; return <S />; }],
  args: { state: { t: 'j', mine: 0, queue: [], now: { src: 'own', key: 'xmas-silent', title: 'Тиха ніч', artist: 'Франц Грубер, 1818', carol: 'xmas-silent', sec: 60, ago: 12 } } },
};
/** A phone: the list takes the height, ordering stays at the bottom. */
export const Phone: Story = { args: { state: state(0) }, decorators: [(S) => <div style={{ position: 'relative', width: 375, height: 760 }}><S /></div>] };
/** Sound settings of a player: only what this player hears. */
export const SoundPlayer: Story = { args: { startSound: true } };
/** Sound settings of an admin: their own sound, and the switches for the whole hall. */
export const SoundAdmin: Story = { args: { startSound: true, admin, state: { ...state(0), now: { src: 'own', key: 'lib-1~1', title: 'Своя', artist: 'Бар', sec: 100, ago: 5 }, vol: 0.6, barOn: true } } };
/** The admin switched the bar's music off: silence until somebody pays. */
export const BarOff: Story = { args: { startSound: true, admin, state: { t: 'j', mine: 0, queue: [], now: null, vol: 1, barOn: false } } };
