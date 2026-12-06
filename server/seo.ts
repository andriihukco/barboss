/** Link cards (Telegram, Facebook, X, search) read these tags from the page's HTML, so the server writes them per address. */
export const SITE = process.env.PUBLIC_URL ?? 'https://www.barboss.bar';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function meta(html: string, key: string, value: string): string {
  return html.replace(new RegExp(`(<meta (?:property|name)="${key}" content=")[^"]*(")`), (_, a: string, b: string) => `${a}${esc(value)}${b}`);
}
export interface Card { title: string; description: string; path: string; invite?: boolean; /** A picture for the link card (1200 by 630), instead of the bar's sign. */ image?: { url: string; alt: string } }

export function withCard(html: string, c: Card): string {
  const url = `${SITE}${c.path}`;
  let out = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(c.title)}</title>`);
  for (const [k, v] of [['description', c.description], ['og:title', c.title], ['og:description', c.description], ['og:url', url], ['twitter:title', c.title], ['twitter:description', c.description]] as const) out = meta(out, k, v);
  out = out.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${SITE}/$2`);
  if (c.image) for (const [k, v] of [['og:image', c.image.url], ['og:image:alt', c.image.alt], ['twitter:image', c.image.url]] as const) out = meta(out, k, v);
  if (c.invite) out = out.replace(/(<meta name="robots" content=")[^"]*(")/, '$1noindex, follow$2');
  return out;
}

export const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`;
export const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url></urlset>\n`;

/** Umami (open-source, no cookies, no consent banner) is switched on by two settings: where it runs and the site's id. */
export function withAnalytics(html: string, url = process.env.UMAMI_URL, id = process.env.UMAMI_ID): string {
  if (!url || !id || !/^https:\/\/[\w.-]+(:\d+)?$/.test(url) || !/^[0-9a-f-]{36}$/.test(id)) return html;
  // Added once the page has settled, so counting visitors never slows the first screen.
  const loader = `addEventListener('load',function(){setTimeout(function(){var s=document.createElement('script');s.defer=true;s.src='${url}/script.js';s.dataset.websiteId='${id}';s.dataset.doNotTrack='true';document.head.appendChild(s)},2500)})`;
  return html.replace('</head>', `    <link rel="dns-prefetch" href="${url}" />\n    <script>${loader}</script>\n  </head>`);
}
