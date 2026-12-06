/** Country and city of a visitor, from a free lookup service. Only the address is sent to it; the answer is kept, the address is not. */
const cache = new Map<string, string>(), PRIVATE = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80|$)/i;

const cities = new Map<string, string>();

/** Country and city of an address, as one line. */
export async function place(ip: string, url = process.env.GEO_URL ?? 'https://ipwho.is'): Promise<string> {
  if (PRIVATE.test(ip)) return '';
  const hit = cache.get(ip);
  if (hit !== undefined) return hit;
  let out = '', city = '';
  try {
    const r = await fetch(`${url}/${encodeURIComponent(ip)}?fields=success,country,city`, { signal: AbortSignal.timeout(3000) });
    const j = (await r.json()) as { success?: boolean; country?: string; city?: string };
    if (j.success) { out = [j.country, j.city].filter(Boolean).join(', ').slice(0, 80); city = String(j.city ?? '').slice(0, 60); }
  } catch { /* no place is better than a slow page */ }
  if (cache.size > 5000) { cache.clear(); cities.clear(); }
  cache.set(ip, out); cities.set(ip, city);
  return out;
}

/** Only the city of an address, as the lookup service spells it. */
export async function cityOf(ip: string, url?: string): Promise<string> {
  await place(ip, url);
  return cities.get(ip) ?? '';
}
