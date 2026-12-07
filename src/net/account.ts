import { post } from './api';

/** Saving a hero under an e-mail address: a 6-digit code is sent, and typing it proves the address is theirs. */
export const mailState = () => post<{ email: string | null }>('email/state');
export const mailUnlink = () => post<{ email: null }>('email/unlink', {});
export const mailStart = (email: string) => post<{ ok: true }>('email/start', { email });
export const mailVerify = (email: string, code: string, replace = false) => post<{ ok: true; switched: boolean } | { conflict: true }>('email/verify', { email, code, replace });

/** Coming back from a device with no session: the code proves the address, and the saved hero is opened. */
export const signinStart = (email: string) => post<{ ok: true }>('email/signin', { email });
export const signinVerify = (email: string, code: string) => post<{ ok: true }>('email/signin/verify', { email, code });
/** Leaves this device. A hero with no address is lost unless `force` is set, so the server answers `save_first`. */
export const logout = (force = false) => post<{ ok: true }>('logout', { force });
/** Whether this hero is in the bar from another device right now. Unknown counts as no: the server refuses a second device anyway. */
export const elsewhereNow = () => post<{ elsewhere: boolean }>('elsewhere').then((r) => r.elsewhere, () => false);
