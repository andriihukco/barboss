/** Where players find the bar. Fill in the empty `href`s: a row without one shows «скоро» in the book. Never put a secret here, the file is public. */
export interface Contact { label: string; href: string; note: string }
export const SITE = 'https://barboss.bar';
export const CONTACTS: Contact[] = [
  { label: 'Сайт', href: SITE, note: 'barboss.bar' },
  { label: 'Пошта', href: '', note: 'Питання, скарги, реклама' },
];
export const SOCIALS: Contact[] = [
  { label: 'Telegram', href: '', note: 'Новини й чат гравців' },
  { label: 'Instagram', href: '', note: 'Скріншоти й анонси' },
  { label: 'TikTok', href: '', note: 'Короткі відео' },
  { label: 'YouTube', href: '', note: 'Ігрові ролики' },
];
