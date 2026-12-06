/** One line of the bar's chat: said by a player, said aloud (transcribed), or a notice from the bar itself. */
export interface ChatLine { id: number; at: number; kind: 'say' | 'voice' | 'sys'; from: string; text: string }
/** Longest line, and how many lines a newcomer sees. */
export const CHAT_MAX = 240, CHAT_HISTORY = 40;

/** Trims, collapses blanks and cuts to the limit; an empty line comes back as ''. */
export const cleanChat = (text: unknown): string => (typeof text === 'string' ? text.replace(/\p{Cc}+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX) : '');

/** True when the line names this player as @nick (not as a part of a longer name). */
export const mentions = (text: string, nick: string | null | undefined): boolean => {
  if (!nick) return false;
  const esc = nick.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}_])@${esc}(?![\\p{L}\\p{N}_])`, 'iu').test(text);
};

/** The @name being typed at the end of the draft, if any. */
export const typing = (draft: string): string | null => /(?:^|\s)@([\p{L}\p{N}_-]*)$/u.exec(draft)?.[1] ?? null;
