import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { EMPTY_PASSPORT, type Passport } from '../models/profile';
import { PlaceField, type PlaceHit, type PlaceSearch } from './PlaceField';

const H = (id: number, name: string, oblast: string, raion: string, kind: 0 | 1 | 2): PlaceHit => ({ id, name, oblast, raion, lat: 50, lon: 30, pop: 0, kind });
const ALL = [H(703448, 'Київ', 'Київ', '', 2), H(702550, 'Львів', 'Львівська обл.', 'Львівський', 2), H(1, 'Буча', 'Київська обл.', 'Бучанський', 1), H(2, 'Яцьки', 'Київська обл.', 'Обухівський', 0), H(3, 'Яцьки', 'Волинська обл.', 'Ковельський', 0)];
/** A few places for stories; the real list lives on the server. */
export const MOCK_PLACES: PlaceSearch = (q) => Promise.resolve(ALL.filter((p) => p.name.toLowerCase().startsWith(q.split(',')[0].trim().toLowerCase())));

function Demo({ city = '', place = null as number | null, search = MOCK_PLACES, open = false }: { city?: string; place?: number | null; search?: PlaceSearch; open?: boolean }) {
  const [p, setP] = useState<Passport>({ ...EMPTY_PASSPORT, city, place });
  return <div className="min-h-[360px] w-[360px] bg-cream p-4"><PlaceField passport={p} onChange={setP} search={search} defaultOpen={open} /></div>;
}
const meta = { title: 'Вхід/Місто', component: Demo, args: {} } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { city: 'Яц', open: true }, parameters: { pseudo: { focus: true } } };
export const Loading: Story = { args: { city: 'Ль', open: true, search: () => new Promise<PlaceHit[]>(() => undefined) } };
export const Error: Story = { args: { city: 'Ль', open: true, search: () => Promise.reject(new globalThis.Error('offline')) } };
export const Empty: Story = { args: { city: 'Ззз', open: true } };
export const Picked: Story = { args: { city: 'Львів', place: 702550 } };
