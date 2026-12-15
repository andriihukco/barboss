import { decodeCityMap, Streets, type CityMap } from '../game/cityMap';

/** The map of the city and its net of streets, asked for once: the navigator draws it and the traffic drives on it. */
export interface CityNet { map: CityMap; streets: () => Streets }
let kept: Promise<CityNet> | null = null;
export const loadCityNet = (): Promise<CityNet> => (kept ??= fetch('/api/osm/map').then(async (r) => {
  if (!r.ok) throw new Error(`map ${r.status}`);
  const map = decodeCityMap(await r.arrayBuffer()); let net: Streets | null = null;
  return { map, streets: () => (net ??= new Streets(map.roads)) };
}).catch((e) => { kept = null; throw e; }));
