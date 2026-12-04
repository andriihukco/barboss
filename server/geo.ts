/** Country and city of a visitor, from a free lookup service. Only the address is sent to it; the answer is kept, the address is not. */
const cache = new Map<string, string>(), PRIVATE = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80|$)/i;

export async function place(ip: string, url = process.env.GEO_URL ?? 'https://ipwho.is'): Promise<string> {
  if (PRIVATE.test(ip)) return '';
  const hit = cache.get(ip);
  if (hit !== undefined) return hit;
  let out = '';
  try {
    const r = await fetch(`${url}/${encodeURIComponent(ip)}?fields=success,country,city`, { signal: AbortSignal.timeout(3000) });
    const j = (await r.json()) as { success?: boolean; country?: string; city?: string };
    if (j.success) out = [j.country, j.city].filter(Boolean).join(', ').slice(0, 80);
  } catch { /* no place is better than a slow page */ }
  if (cache.size > 5000) cache.clear();
  cache.set(ip, out);
  return out;
}
