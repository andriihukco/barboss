import type { Meta, StoryObj } from '@storybook/react-vite';
import type { PlayerMap } from '../models/playerMap';
import { UkraineMap } from './UkraineMap';

/** Made-up counts for stories. The real ones come from /api/player-map. */
export const MOCK_MAP: PlayerMap = {
  total: 96,
  pins: [
    { id: 703448, name: 'Київ', oblast: 'Київ', lat: 50.45, lon: 30.52, n: 31 }, { id: 702550, name: 'Львів', oblast: 'Львівська обл.', lat: 49.84, lon: 24.02, n: 14 },
    { id: 706483, name: 'Харків', oblast: 'Харківська обл.', lat: 49.99, lon: 36.23, n: 9 }, { id: 698740, name: 'Одеса', oblast: 'Одеська обл.', lat: 46.48, lon: 30.73, n: 8 },
    { id: 711350, name: 'Буча', oblast: 'Київська обл.', lat: 50.55, lon: 30.21, n: 4 }, { id: 1, name: 'Ірпінь', oblast: 'Київська обл.', lat: 50.52, lon: 30.25, n: 3 },
    { id: 2, name: 'Дніпро', oblast: 'Дніпропетровська обл.', lat: 48.46, lon: 35.04, n: 7 },
  ],
  oblasts: [
    { name: 'Київ', lat: 50.45, lon: 30.52, n: 31, rest: 0 }, { name: 'Київська обл.', lat: 50.3, lon: 30.4, n: 12, rest: 5 }, { name: 'Львівська обл.', lat: 49.6, lon: 24.0, n: 19, rest: 5 },
    { name: 'Харківська обл.', lat: 49.7, lon: 36.4, n: 11, rest: 0 }, { name: 'Одеська обл.', lat: 46.6, lon: 30.5, n: 9, rest: 0 }, { name: 'Дніпропетровська обл.', lat: 48.5, lon: 35.0, n: 7, rest: 0 },
    { name: 'Полтавська обл.', lat: 49.6, lon: 34.5, n: 4, rest: 4 }, { name: 'Івано-Франківська обл.', lat: 48.8, lon: 24.6, n: 3, rest: 3 },
  ],
};
const Frame = (p: React.ComponentProps<typeof UkraineMap>) => <div className="w-[360px] bg-cream p-3"><UkraineMap {...p} /></div>;
const meta = { title: 'Вхід/Карта гравців', component: Frame, args: { data: MOCK_MAP } } satisfies Meta<typeof Frame>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { zoom: 3, mine: { lat: 50.55, lon: 30.21, name: 'Буча' } }, parameters: { pseudo: { focusVisible: true } } };
export const Loading: Story = { args: { data: null } };
export const Error: Story = { args: { data: 'failed', onRetry: () => undefined } };
export const Empty: Story = { args: { data: { total: 2, pins: [], oblasts: [] } } };
export const Mine: Story = { args: { mine: { lat: 49.84, lon: 24.02, name: 'Львів' } } };
export const Compact: Story = { args: { compact: true, mine: { lat: 46.48, lon: 30.73, name: 'Одеса' } } };
