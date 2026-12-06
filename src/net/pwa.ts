/** Putting the game on the home screen. Each system has its own way; this finds which one applies and keeps the browser's own install offer. */
interface InstallOffer extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export type Way = 'installed' | 'prompt' | 'ios' | 'android' | 'desktop' | 'mac-safari' | 'in-app' | 'none';

let offer: InstallOffer | null = null, done = false;
const subs = new Set<() => void>(), tell = () => { for (const f of subs) f(); };
if (typeof window !== 'undefined') {
  // Chrome and Edge send this once, early; it is kept until the player presses the button.
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallOffer; tell(); });
  addEventListener('appinstalled', () => { offer = null; done = true; tell(); });
}

/** Which way applies, from what the browser says about itself. Pure, so it can be tested. */
export function installWay(a: { ua: string; standalone: boolean; touch: number; canPrompt: boolean }): Way {
  if (a.standalone) return 'installed';
  if (a.canPrompt) return 'prompt';
  const ua = a.ua, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && a.touch > 1), android = /Android/.test(ua);
  // Browsers inside other apps (a messenger, a social network) cannot add anything: the page has to be opened in the real browser first.
  if (/FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|; wv\)|GSA\//.test(ua)) return 'in-app';
  if (ios) return 'ios';
  if (android) return /Firefox|SamsungBrowser|Chrome|EdgA|OPR/.test(ua) ? 'android' : 'none';
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua)) return 'mac-safari';
  return /Chrome|Chromium|Edg/.test(ua) ? 'desktop' : 'none';
}

export const pwa = {
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  way: (): Way => installWay({ ua: navigator.userAgent, standalone: done || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true, touch: navigator.maxTouchPoints, canPrompt: !!offer }),
  /** Shows the browser's own install window. Returns false when there is none (then the steps are shown instead). */
  async prompt(): Promise<boolean> {
    if (!offer) return false;
    const o = offer; offer = null; tell();
    await o.prompt().catch(() => undefined);
    return true;
  },
};

/** The steps for a way that has no install window, as short sentences. */
export const STEPS: Record<Exclude<Way, 'installed' | 'prompt' | 'none'>, string[]> = {
  ios: ['Натисни «Поділитися» внизу екрана (квадрат зі стрілкою вгору).', 'Прокрути список і обери «На екран "Додому"».', 'Натисни «Додати».'],
  android: ['Відкрий меню браузера (три крапки).', 'Обери «Установити застосунок» або «Додати на головний екран».', 'Підтверди.'],
  desktop: ['Праворуч в адресному рядку знайди значок установлення.', 'Або відкрий меню ⋮, «Зберегти й поділитися», «Установити BarBoss».'],
  'mac-safari': ['У меню Safari обери «Файл».', 'Натисни «Додати до Dock».'],
  'in-app': ['Відкрий barboss.bar у справжньому браузері: у меню цього вікна обери «Відкрити в Safari» або «Відкрити в Chrome».', 'Там додай гру на екран із меню браузера.'],
};
