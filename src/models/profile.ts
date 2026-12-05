export const MAX_BIO_LENGTH = 180;
export const MAX_HOBBIES = 5;
export const MAX_SOCIAL_LINKS = 4;

export const HOBBIES = [
  ['music', 'Музика'],
  ['karaoke', 'Караоке'],
  ['cocktails', 'Коктейлі'],
  ['games', 'Ігри'],
  ['dance', 'Танці'],
  ['books', 'Книжки'],
  ['animals', 'Тварини'],
  ['travel', 'Подорожі'],
  ['cycling', 'Велосипеди'],
  ['art', 'Мистецтво'],
  ['sports', 'Спорт'],
  ['movies', 'Кіно'],
] as const;

export const SOCIAL_PLATFORMS = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['telegram', 'Telegram'],
  ['discord', 'Discord'],
  ['youtube', 'YouTube'],
  ['website', 'Сайт'],
] as const;

export type Hobby = (typeof HOBBIES)[number][0];
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number][0];
export interface SocialLink { platform: SocialPlatform; url: string }
export interface ProfileDetails { bio: string; hobbies: Hobby[]; socials: SocialLink[]; share_socials: boolean }

export const EMPTY_PROFILE_DETAILS: ProfileDetails = { bio: '', hobbies: [], socials: [], share_socials: false };

export function isSafeSocialUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password && value.length <= 240;
  } catch { return false; }
}

export function normalizeProfileDetails(raw: unknown): ProfileDetails {
  const value = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {};
  const bio = typeof value.bio === 'string' ? value.bio.trim().slice(0, MAX_BIO_LENGTH) : '';
  const hobbyIds = new Set(HOBBIES.map(([id]) => id));
  const hobbies = Array.isArray(value.hobbies)
    ? [...new Set(value.hobbies.filter((h): h is Hobby => typeof h === 'string' && hobbyIds.has(h as Hobby)))].slice(0, MAX_HOBBIES)
    : [];
  const platforms = new Set(SOCIAL_PLATFORMS.map(([id]) => id));
  const seen = new Set<SocialPlatform>();
  const socials = Array.isArray(value.socials) ? value.socials.flatMap((item): SocialLink[] => {
    if (typeof item !== 'object' || item === null) return [];
    const link = item as Record<string, unknown>;
    if (typeof link.platform !== 'string' || !platforms.has(link.platform as SocialPlatform)) return [];
    const platform = link.platform as SocialPlatform;
    if (seen.has(platform) || typeof link.url !== 'string' || link.url.length > 240) return [];
    try {
      const url = new URL(link.url);
      if (!isSafeSocialUrl(link.url)) return [];
      seen.add(platform);
      return [{ platform, url: url.href }];
    } catch { return []; }
  }).slice(0, MAX_SOCIAL_LINKS) : [];
  return { bio, hobbies, socials, share_socials: value.share_socials === true };
}
