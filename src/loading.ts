/**
 * The screen in index.html that covers the game until it can be played: load or fail. There is only one, so nothing flashes in between.
 * The bar never stands still: while a step runs it creeps towards the step's end by an animation of `transform`, which the browser moves
 * even while the page is busy building the scene. Real progress (the download) pushes it further.
 */
const root = () => document.getElementById('poster');
/** What happens, in order: the line the player reads, where on the bar it ends, and about how many seconds it takes on a phone. */
export const STEPS = {
  door: ['Відчиняємо двері', 0.06, 3],
  models: ['Заносимо меблі', 0.5, 14],
  hall: ['Будуємо залу', 0.6, 2],
  street: ['Вмикаємо ліхтарі на вулиці', 0.7, 2],
  rooms: ['Прибираємо кімнати', 0.8, 2.5],
  guests: ['Кличемо гостей', 0.88, 2],
  light: ['Запалюємо світло', 0.98, 4],
} as const satisfies Record<string, readonly [string, number, number]>;
export type Step = keyof typeof STEPS;
const NAMES = Object.keys(STEPS) as Step[];
/** Where a step starts and ends on the bar, 0 to 1. */
export const span = (s: Step): [number, number] => [NAMES.indexOf(s) ? STEPS[NAMES[NAMES.indexOf(s) - 1]][1] : 0, STEPS[s][1]];

const TIPS = ['Натисни на барну стійку, щоб замовити коктейль', 'Коли гостей більшає, зала росте', 'План зали висить біля дверей', 'Підійди до мікрофона, щоб заспівати', 'Помий склянки, якщо потрібні гривні', 'Біля входу стоять велосипеди: бери будь-який'];
let timer = 0, frame = 0, now: Step = 'door', moved = 0;

const fill = () => document.querySelector<HTMLElement>('#bar .fill');
/** How full the glass looks at this moment, in the middle of an animation too. The beer is as wide as the glass and slides in from the left. */
const seen = (): number => { const f = fill(), w = f?.offsetWidth; return f && w ? 1 + new DOMMatrixReadOnly(getComputedStyle(f).transform).e / w : 0; };
const at = (n: number) => `translateX(${((n - 1) * 100).toFixed(2)}%)`;
/** Brings the bar quickly to `near`, then lets it creep to `to` for `seconds`; it never goes back. */
function move(near: number, to: number, seconds: number): void {
  const from = seen(), a = Math.max(from, near), b = Math.max(a, to), hop = 0.3;
  const f = fill(); if (!f) return;
  const run = f.animate([{ transform: at(from), easing: 'ease-out' }, { transform: at(a), offset: hop / (hop + seconds), easing: 'cubic-bezier(.2,.6,.35,1)' }, { transform: at(b) }], { duration: (hop + seconds) * 1000, fill: 'forwards' });
  for (const old of f.getAnimations()) if (old !== run) old.cancel();
}
/** The number follows the bar, so the two never disagree. */
function count(): void {
  const n = Math.min(100, Math.round(seen() * 100)), pct = document.getElementById('pct'), bar = document.getElementById('bar');
  if (pct && pct.textContent !== `${n}%`) { pct.textContent = `${n}%`; bar?.setAttribute('aria-valuenow', String(n)); }
  if (root()) frame = requestAnimationFrame(count);
}
/** The busy bar behind the card, filmed in the game (scripts/loading-loop.mjs). A film keeps moving while the page builds the scene; a slow or metered network and reduced motion keep the still picture. */
function film(): void {
  const scene = document.querySelector('#poster .scene'), net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (!scene || matchMedia('(prefers-reduced-motion: reduce)').matches || net?.saveData || /2g|3g/.test(net?.effectiveType ?? '')) return;
  const v = document.createElement('video');
  v.muted = v.loop = v.playsInline = true; v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
  v.addEventListener('playing', () => v.classList.add('on'), { once: true });
  v.src = matchMedia('(max-aspect-ratio: 4/5)').matches ? '/loading-tall.mp4' : '/loading-wide.mp4';
  scene.append(v); void v.play().catch(() => v.remove()); // a phone that saves its battery may refuse
}
/** Lets go of the film's decoder: the game needs the memory. */
const cut = () => { const v = document.querySelector<HTMLVideoElement>('#poster video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } };
const stop = () => { clearInterval(timer); cancelAnimationFrame(frame); };

export const loading = {
  show(): void {
    const el = root(), tip = document.getElementById('tip');
    if (!el || timer) return;
    el.dataset.state = 'load';
    let i = Math.floor(Math.random() * TIPS.length);
    const next = () => { if (tip) { tip.textContent = TIPS[i++ % TIPS.length]; tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = ''; } };
    next(); timer = window.setInterval(next, 3600); count(); film();
  },
  /** A new step begins: its line is shown and the bar creeps towards its end. Steps never go back. */
  step(s: Step): void {
    if (!root() || NAMES.indexOf(s) < NAMES.indexOf(now)) return;
    now = s;
    const el = document.getElementById('step'); if (el) el.textContent = STEPS[s][0];
    const [start, end] = span(s); move(start, end - 0.01, STEPS[s][2]);
  },
  /** Real progress inside a step, 0 to 1. */
  part(s: Step, n: number): void {
    // Pieces arrive faster than pictures are drawn; restarting the animation for each would hold the bar in place.
    if (s !== now || !root() || (n < 1 && performance.now() - moved < 250)) return;
    moved = performance.now();
    const [a, b] = span(s), to = a + (b - a) * Math.min(1, n);
    // Past the real mark it still creeps a little: a slow network must not look like a stop.
    if (to > seen() + 0.015) move(to, Math.min(b - 0.01, to + 0.03), 4);
  },
  fail(): void { stop(); const el = root(); if (el) el.dataset.state = 'fail'; },
  done(): void {
    const el = root();
    if (!el) return;
    move(1, 1, 0); clearInterval(timer);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { cut(); el.remove(); stop(); }, 450); }, 260);
  },
};
