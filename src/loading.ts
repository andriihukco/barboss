/** The screen in index.html that covers the game until it can be played: start, load or fail. There is only one, so nothing flashes in between. */
const root = () => document.getElementById('poster');
const TIPS = ['Натисни на барну стійку, щоб замовити коктейль', 'Коли гостей більшає, зала росте', 'План зали висить біля дверей', 'Підійди до мікрофона, щоб заспівати', 'Помий склянки, якщо потрібні гривні'];
let timer = 0, full = 0;

export const loading = {
  show(): void {
    const el = root(), tip = document.getElementById('tip');
    if (!el || el.dataset.state === 'load') return;
    el.dataset.state = 'load';
    let i = Math.floor(Math.random() * TIPS.length);
    const next = () => { if (tip) { tip.textContent = TIPS[i++ % TIPS.length]; tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = ''; } };
    next(); clearInterval(timer); timer = window.setInterval(next, 3600);
  },
  /** How much is ready, from 0 to 1. The bar never goes back. */
  progress(n: number): void {
    full = Math.max(full, Math.min(1, n));
    const bar = document.getElementById('bar');
    if (bar) { bar.setAttribute('aria-valuenow', String(Math.round(full * 100))); (bar.firstElementChild as HTMLElement).style.transform = `scaleX(${full})`; }
  },
  fail(): void { clearInterval(timer); const el = root(); if (el) el.dataset.state = 'fail'; },
  done(): void {
    clearInterval(timer);
    const el = root();
    if (!el) return;
    this.progress(1); el.classList.add('out'); setTimeout(() => el.remove(), 450);
  },
};
