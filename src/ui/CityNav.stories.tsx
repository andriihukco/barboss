import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState } from 'react';
import { Streets, type At, type CityMap } from '../game/cityMap';
import type { RideView } from '../scene/CityRide';
import { prepareMap } from './cityMapDraw';
import { BigMap, MiniMap, type MapState, type Nav } from './CityNav';

const line = [-800, -600, -400, -200, 0, 200, 400, 600, 800];
const town: CityMap = {
  roads: line.flatMap((n, i) => [{ width: i % 3 ? 5 : 14, points: line.map((x) => ({ x, z: n })) }, { width: i % 4 ? 5 : 10, points: line.map((z) => ({ x: n, z })) }]),
  water: [[{ x: 500, z: -800 }, { x: 780, z: -800 }, { x: 700, z: 800 }, { x: 420, z: 800 }]],
  houses: line.flatMap((x) => line.flatMap((z) => [40, 110, 165].map((d) => ({ x: x + d, z: z + 60 + (d % 50), w: 34, d: 24, yaw: 0 })))),
};
const me: RideView = { x: 30, y: 0, z: 5, coins: 12, yaw: 2.2, speed: 14, charge: 1, cool: 0, dash: false, intro: false, kmh: 110, foot: false, action: null };
function Show({ big, status = 'ready', goal }: { big?: boolean; status?: MapState['status']; goal?: At }) {
  const art = useMemo(() => prepareMap(town), []), streets = useMemo(() => new Streets(town.roads), []), [at, set] = useState<At | null>(goal ?? null), ready = status === 'ready';
  const route = at && streets.route(me, at), nav: Nav = { map: { art: ready ? art : null, status }, goal: route?.at(-1) ?? null, route, left: 640, set, retry: () => undefined };
  return <div style={{ position: 'relative', height: 640, background: '#6a9abf', padding: 24 }}>{big ? <BigMap ride={() => me} nav={nav} onClose={() => undefined} /> : <MiniMap ride={() => me} nav={nav} size={168} onOpen={() => undefined} />}</div>;
}
const meta = { title: 'Місто/CityNav', component: Show } satisfies Meta<typeof Show>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The round map turns with the rider; the sides of the world are on its rim. */
export const Default: Story = {};
/** Lighter under the mouse. */
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
/** A place is set: the line, the place on the rim and how far it is. */
export const Active: Story = { args: { goal: { x: 400, z: 600 } } };
export const Loading: Story = { args: { status: 'loading' } };
/** The map did not come; a press tries again. */
export const Error: Story = { args: { status: 'error' } };
/** The whole city: drag, zoom, press to set the place. */
export const Big: Story = { args: { big: true, goal: { x: 400, z: 600 } } };
export const BigEmpty: Story = { args: { big: true } };
export const BigLoading: Story = { args: { big: true, status: 'loading' } };
export const BigError: Story = { args: { big: true, status: 'error' } };
