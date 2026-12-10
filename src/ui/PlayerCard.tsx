import { Ranks } from './Achievements';
import { GOALS, SOCIAL_PLATFORMS, TRAITS, isCustomHobby } from '../models/profile';
import { Gem } from '../admin/Gem';
import { PETS } from '../models/pets';
import type { FriendState, PublicProfile } from '../net/store';
import { Modal } from './Modals';
import { Shot } from './Shot';
import { Volume } from './Volume';

/** The friend button says where the two players stand; only «Додати» and «Прийняти» can be pressed. */
const FRIEND: Record<FriendState, [string, boolean]> = { none: ['Додати в друзі', true], in: ['Прийняти запит у друзі', true], out: ['Запит надіслано', false], yes: ['У друзях', false] };
const Tick = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export interface CardFriend { busy: boolean; error: string; onAsk: () => void }
/** This player's voice as the viewer hears it: kept on the viewer's device by nickname. */
export interface CardSound { vol: number; mute: boolean; onVol: (v: number) => void; onMute: (on: boolean) => void }

const traitOf = (id: string) => TRAITS.find(([t]) => t === id)?.[1] ?? '';
export function PlayerCard({ profile, loading = false, error = '', friend, sound, onClose }: { profile: PublicProfile | null; loading?: boolean; error?: string; friend?: CardFriend; sound?: CardSound; onClose: () => void }) {
  const state = profile?.friend ?? 'none', [label, can] = FRIEND[state];
  return (
    <Modal title="Профіль гравця" onClose={onClose}>
      {loading ? (
        <div className="grid gap-3" role="status" aria-label="Завантаження профілю">
          <span className="mx-auto size-28 animate-pulse rounded-full bg-wood/10" />
          <span className="mx-auto h-6 w-40 animate-pulse rounded bg-wood/10" />
          <span className="h-20 animate-pulse rounded-2xl bg-wood/10" />
          <span className="h-10 animate-pulse rounded-xl bg-wood/10" />
        </div>
      ) : error ? (
        <div className="grid min-h-48 place-content-center gap-3 text-center">
          <p className="text-lg font-black">Профіль недоступний</p>
          <p role="alert" className="text-sm text-wood/70">{error}</p>
        </div>
      ) : profile ? (
        <>
          <header className="grid justify-items-center gap-2 text-center">
            <Shot of={{ look: profile.appearance, frame: 'face' }} className="size-32 rounded-full bg-gradient-to-br from-[#f3d9b8] to-[#b3123d]/20 p-2" />
            <h3 className="text-2xl font-black">{profile.nick}{profile.appearance.vip && <> <Gem size={22} title="VIP" /></>}</h3>
            <span className="rounded-full bg-gold/20 px-3 py-1 text-sm font-extrabold text-wood" aria-label={`Аура: ${profile.aura}`}>✦ {profile.aura} аури</span>
          </header>
          <Ranks stats={{ ...profile.stats, aura: profile.aura }} nick={profile.nick} />
          {friend && <div className="mt-4 grid gap-1.5">
            <button className={`btn ${can ? 'btn-primary' : 'btn-ghost'} w-full gap-2`} disabled={!can || friend.busy} aria-busy={friend.busy} onClick={friend.onAsk}>
              {friend.busy ? <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden /> : !can && <Tick />}{label}
            </button>
            {state === 'out' && !friend.error && <p className="text-center text-xs font-semibold text-wood/60">Гравець побачить запит у своєму телефоні.</p>}
            {friend.error && <p role="alert" className="text-center text-sm font-bold text-cherry">{friend.error}</p>}
          </div>}
          {sound && <section aria-label="Звук гравця" className="mt-4 overflow-hidden rounded-2xl bg-cream-2">
            <button className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left font-bold" aria-pressed={sound.mute} onClick={() => sound.onMute(!sound.mute)}>
              <span>{sound.mute ? 'Голос вимкнено' : 'Чути голос'}</span>
              <span className={`rounded-full px-3 py-1 text-sm ${sound.mute ? 'bg-wood text-white' : 'bg-white text-wood'}`}>{sound.mute ? 'Увімкнути' : 'Вимкнути'}</span>
            </button>
            <Volume icon="talk" label="Гучність голосу" value={sound.vol} disabled={sound.mute} tone="light" onChange={sound.onVol} />
            {sound.mute && <p className="px-4 pb-3 text-xs font-semibold text-wood/60">Ви не чуєте одне одного. Це бачите лише ви.</p>}
          </section>}
          <div className="mt-5 grid gap-4">
            {(traitOf(profile.trait) || profile.city) && <section aria-label="Паспорт"><h3 className="text-xs font-black uppercase tracking-[0.16em] text-wood/55">Паспорт</h3><dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
              {traitOf(profile.trait) && <div className="rounded-xl bg-cream-2 p-2.5"><dt className="text-[10px] font-extrabold uppercase tracking-wider text-wood/55">Характер</dt><dd className="font-black">{traitOf(profile.trait)}</dd></div>}
              {profile.city && <div className="rounded-xl bg-cream-2 p-2.5"><dt className="text-[10px] font-extrabold uppercase tracking-wider text-wood/55">Місто</dt><dd className="truncate font-black">{profile.city}</dd></div>}
            </dl></section>}
            {profile.appearance.pet && <section aria-label="Улюбленець"><h3 className="text-xs font-black uppercase tracking-[0.16em] text-wood/55">Улюбленець</h3>
              <div className="mt-2 flex items-center gap-3 rounded-2xl bg-cream-2 p-2">
                <Shot of={{ pet: profile.appearance.pet, wear: { hat: profile.appearance.petHat, scarf: profile.appearance.petScarf, coat: profile.appearance.petCoat } }} className="size-16 shrink-0 rounded-xl bg-white/50" />
                <div className="min-w-0"><div className="truncate text-lg font-black">{profile.appearance.petName?.trim() || 'Без імені'}</div><div className="text-sm font-semibold text-wood/70">{PETS.find(([id]) => id === profile.appearance.pet)?.[1]}</div></div>
              </div></section>}
            {profile.bio && <section><h3 className="text-xs font-black uppercase tracking-[0.16em] text-wood/55">Про мене</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{profile.bio}</p></section>}
            {!!profile.goals.length && <section><h3 className="text-xs font-black uppercase tracking-[0.16em] text-wood/55">Шукаю в барі</h3><div className="mt-2 flex flex-wrap gap-2">{profile.goals.map((id) => <span key={id} className="rounded-full border border-wood/15 bg-gold/20 px-3 py-1.5 text-sm font-bold">{GOALS.find(([g]) => g === id)?.[1] ?? id}</span>)}</div></section>}
            {!!profile.hobbies.length && <section><h3 className="text-xs font-black uppercase tracking-[0.16em] text-wood/55">Захоплення</h3><div className="mt-2 flex flex-wrap gap-2">{profile.hobbies.map((id) => <span key={id} className="rounded-full border border-cherry/15 bg-cherry/5 px-3 py-1.5 text-sm font-bold">{isCustomHobby(id) ? id.slice(1) : HOBBY_LABEL[id] ?? id}</span>)}</div></section>}
            {!!profile.socials.length && <section><h3 className="text-xs font-black uppercase tracking-[0.16em] text-wood/55">Мої мережі</h3><div className="mt-2 grid gap-2">{profile.socials.map((link) => {
              const label = SOCIAL_PLATFORMS.find(([id]) => id === link.platform)?.[1] ?? 'Посилання';
              return <a key={link.platform} className="btn btn-ghost justify-between" href={link.url} target="_blank" rel="noopener noreferrer nofollow"><span>{label}</span><span aria-hidden>↗</span></a>;
            })}</div></section>}
            {!profile.bio && !profile.hobbies.length && !profile.goals.length && !profile.socials.length && <p className="rounded-2xl bg-cream-2 p-4 text-center text-sm font-semibold text-wood/70">Цей гравець ще не додав деталей профілю.</p>}
          </div>
        </>
      ) : (
        <p role="status" className="py-12 text-center font-bold">Профіль не знайдено.</p>
      )}
    </Modal>
  );
}

const HOBBY_LABEL: Record<string, string> = {
  music: 'Музика', karaoke: 'Караоке', cocktails: 'Коктейлі', games: 'Ігри', dance: 'Танці', books: 'Книжки',
  animals: 'Тварини', travel: 'Подорожі', cycling: 'Велосипеди', art: 'Мистецтво', sports: 'Спорт', movies: 'Кіно',
};

