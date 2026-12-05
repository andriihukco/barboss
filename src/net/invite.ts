import { rpc } from './api';

/** Friend links look like barboss.bar/i/<code>. Opening one is remembered here until the new player has a session. */
const KEY = 'barboss-invited-by', SITE = 'https://www.barboss.bar';
export const inviteUrl = (code: string) => `${location.hostname === 'localhost' ? location.origin : SITE}/i/${code}`;

/** Called first thing at load: keeps the code from the address and cleans the address up. */
export function catchInvite(): void {
  const m = /^\/i\/([a-z0-9]{4,16})\/?$/i.exec(location.pathname);
  if (!m) return;
  try { if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, m[1].toLowerCase()); } catch { /* private mode */ }
  history.replaceState(null, '', '/');
}

/** Once there is a session: tells the server who invited this player (the first invite counts). */
export async function claimInvite(): Promise<void> {
  let code: string | null = null;
  try { code = localStorage.getItem(KEY); } catch { return; }
  if (!code) return;
  await rpc('claim_invite', { code }).then(() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }, () => undefined);
}

export const myInvite = () => rpc<{ code: string; joined: number }>('my_invite');

/** A table link looks like barboss.bar/t/<code>: whoever opens it sits down to the game of the person who made it. */
export const tableUrl = (code: string) => `${location.hostname === 'localhost' ? location.origin : SITE}/t/${code}`;
const TABLE = 'barboss-table-link';
/** Called first thing at load: keeps the code of a table link until the player is in the hall. */
export function catchTable(): void {
  const m = /^\/t\/([a-z0-9]{6,12})\/?$/i.exec(location.pathname);
  if (!m) return;
  try { sessionStorage.setItem(TABLE, m[1].toLowerCase()); } catch { /* private mode */ }
  history.replaceState(null, '', '/');
}
/** The code waiting to be used, taken once. */
export function takeTable(): string | null {
  try { const c = sessionStorage.getItem(TABLE); sessionStorage.removeItem(TABLE); return c; } catch { return null; }
}
