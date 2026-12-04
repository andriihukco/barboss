/** Real time in Kyiv: the bar never pauses and never speeds up. */
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const kyivClock = (d = new Date()): string => fmt.format(d);

/** Height and compass direction of the sun over Kyiv, in degrees. */
export function sunAt(d = new Date()): { height: number; azimuth: number } {
  const rad = Math.PI / 180, lat = 50.45 * rad, lon = 30.52;
  const n = d.getTime() / 86400000 - 10957.5, g = (357.528 + 0.9856003 * n) * rad;
  const l = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, tilt = 23.439 * rad;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(l)), ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  const h = (280.46062 + 360.98564737 * n + lon) * rad - ra;
  const height = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
  const az = Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(h));
  return { height: height / rad, azimuth: (az / rad + 360) % 360 };
}
/** 0 at night, 1 in full daylight. */
export const daylight = (height: number): number => { const t = Math.min(1, Math.max(0, (height + 7) / 14)); return t * t * (3 - 2 * t); };
