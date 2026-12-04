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
