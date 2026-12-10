/** The map's frame, in the units of the projection below. The borders themselves are in oblasts.json (scripts/build-oblasts.py). */
export const MAP_W = 970, MAP_H = 660;
/** Flat projection scaled for Ukraine's latitude. */
export const project = (lat: number, lon: number): [number, number] => [(lon - 22) * 52.8, (52.5 - lat) * 80];
