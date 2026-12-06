/** Where a new visitor came from, told from the page that sent them, a campaign tag on the link, or the app they browse in. Only a name and a host are kept, never an address. */
export type Source = 'invite' | 'instagram' | 'threads' | 'facebook' | 'telegram' | 'tiktok' | 'youtube' | 'x' | 'reddit' | 'linkedin' | 'google' | 'search' | 'other' | 'direct';

const HOSTS: [RegExp, Source][] = [
  [/(^|\.)threads\.(net|com)$/, 'threads'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)(facebook|fb|messenger)\.com$/, 'facebook'], [/^(.+\.)?(t\.me|telegram\.(org|me))$/, 'telegram'],
  [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)(twitter\.com|x\.com|t\.co)$/, 'x'], [/(^|\.)reddit\.com$/, 'reddit'], [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'],
  [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com|ecosia\.org|search\.brave\.com|yandex\.[a-z]+)$/, 'search'],
];
const NAMES: Record<string, Source> = { instagram: 'instagram', ig: 'instagram', threads: 'threads', facebook: 'facebook', fb: 'facebook', telegram: 'telegram', tg: 'telegram', tiktok: 'tiktok', youtube: 'youtube', x: 'x', twitter: 'x', reddit: 'reddit', linkedin: 'linkedin', google: 'google', bing: 'search', search: 'search' };
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40);

/** @param input what the browser reports: the referrer, the page path and query, and its own user agent. `ownHost` is this site, which is not a source. */
export function classify(input: { ref?: unknown; path?: unknown; query?: unknown; agent?: unknown }, ownHost = ''): { source: Source; detail: string } {
  const path = String(input.path ?? ''), query = new URLSearchParams(String(input.query ?? '').slice(0, 300));
  if (/^\/i\/[a-z0-9]{4,12}$/i.test(path)) return { source: 'invite', detail: '' };
  const tag = clean(query.get('utm_source') ?? query.get('ref') ?? query.get('src') ?? '');
  const campaign = clean(query.get('utm_campaign') ?? '');
  if (tag) return { source: NAMES[tag] ?? 'other', detail: [tag, campaign].filter(Boolean).join('/') };
  let host = '';
  try { host = new URL(String(input.ref ?? '')).hostname.toLowerCase(); } catch { /* no referrer */ }
  if (host && host !== ownHost && !host.endsWith(`.${ownHost}`)) {
    const hit = HOSTS.find(([re]) => re.test(host));
    return { source: hit ? hit[1] : 'other', detail: host.slice(0, 80) };
  }
  // Apps that open links in their own browser often send no referrer, but say who they are.
  const agent = String(input.agent ?? '');
  if (/Barcelona/.test(agent)) return { source: 'threads', detail: 'app' };
  if (/Instagram/.test(agent)) return { source: 'instagram', detail: 'app' };
  if (/FBAN|FBAV/.test(agent)) return { source: 'facebook', detail: 'app' };
  if (/Telegram/i.test(agent)) return { source: 'telegram', detail: 'app' };
  if (/musical_ly|BytedanceWebview|TikTok/i.test(agent)) return { source: 'tiktok', detail: 'app' };
  return { source: 'direct', detail: '' };
}
