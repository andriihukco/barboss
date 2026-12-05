import { post } from './api';

/** Saving a hero under an e-mail address: a 6-digit code is sent, and typing it proves the address is theirs. */
export const mailState = () => post<{ email: string | null }>('email/state');
export const mailStart = (email: string) => post<{ ok: true }>('email/start', { email });
export const mailVerify = (email: string, code: string, replace = false) => post<{ ok: true; switched: boolean } | { conflict: true }>('email/verify', { email, code, replace });
