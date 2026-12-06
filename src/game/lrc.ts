/** Lyrics with time stamps (the LRC format) and plain lyrics, shared by the admin's lyrics tool, the server and the karaoke. */
export interface Line { t: number; text: string }

const STAMP = /\[(\d+):(\d+(?:\.\d+)?)\]/g;

/** "[01:23.45] words" rows into lines, in time order. A row may carry several stamps. */
export function parseLrc(text: string): Line[] {
  const out: Line[] = [];
  for (const row of text.split('\n')) {
    const stamps = [...row.matchAll(STAMP)];
    const words = row.replace(/\[[^\]]*\]/g, '').trim();
    if (!stamps.length || !words) continue;
    for (const s of stamps) out.push({ t: Number(s[1]) * 60 + Number(s[2]), text: words });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** True when the text has at least four rows with time stamps: then it is synced lyrics, not a plain text that happens to hold a "[".  */
export const isSynced = (text: string): boolean => parseLrc(text).length >= 4;

/** Non-empty rows of a plain text. Section marks like "[Приспів]" are not sung, so they are dropped. */
export const plainRows = (text: string): string[] => text.split('\n').map((s) => s.trim()).filter((s) => s && !/^\[[^\]]*\]$/.test(s));

/** Plain rows spread evenly over the song: a rough guide when nobody has set the times. */
export function spread(rows: string[], duration: number): Line[] {
  const span = Math.max(1, duration);
  return rows.map((text, i) => ({ t: Math.round(((i * span) / Math.max(1, rows.length)) * 100) / 100, text }));
}

const two = (n: number) => String(n).padStart(2, '0');
/** Lines back into LRC text. */
export const toLrc = (lines: Line[]): string => lines.map((l) => { const m = Math.floor(l.t / 60), s = l.t - m * 60; return `[${two(m)}:${s.toFixed(2).padStart(5, '0')}]${l.text}`; }).join('\n');

/** What the karaoke runs on: synced lines as they are, or plain rows spread over the song. */
export function linesOf(text: string, duration: number): { lines: Line[]; synced: boolean } {
  if (isSynced(text)) return { lines: parseLrc(text), synced: true };
  const rows = plainRows(text);
  return { lines: rows.length ? spread(rows, duration) : [], synced: false };
}
