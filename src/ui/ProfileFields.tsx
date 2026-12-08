import { CITIES, CITY_FORM, GOALS, HOBBY_GROUPS, MAX_AGE, MAX_GOALS, MIN_AGE, TRAITS, isSafeSocialUrl, MAX_BIO_LENGTH, MAX_HOBBIES, MAX_SOCIAL_LINKS, SOCIAL_PLATFORMS, passportReady, type Passport, type ProfileDetails, type SocialLink } from '../models/profile';

type Fields = { details: ProfileDetails; onChange: (details: ProfileDetails) => void };
const patcher = ({ details, onChange }: Fields) => (next: Partial<ProfileDetails>) => onChange({ ...details, ...next });

/** All four parts in one column. The editor shows each part on its own page instead. */
export function ProfileFields(props: Fields) {
  return <div className="grid gap-4"><BioField {...props} /><HobbiesField {...props} /><GoalsField {...props} /><SocialsField {...props} /></div>;
}

export function BioField(props: Fields) {
  const { details } = props, patch = patcher(props);
  return (
    <label className="grid gap-1 text-sm font-bold">
      Коротко про тебе
      <textarea className="field min-h-28 resize-y text-base" value={details.bio} maxLength={MAX_BIO_LENGTH} placeholder="Що любиш у барі та поза ним?" onChange={(e) => patch({ bio: e.target.value })} />
      <span className="text-right text-xs font-semibold text-wood/60">{details.bio.length}/{MAX_BIO_LENGTH}</span>
    </label>
  );
}

export function HobbiesField(props: Fields) {
  const { details } = props, patch = patcher(props), selected = new Set(details.hobbies);
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-extrabold">Захоплення <span className="font-semibold text-wood/60">· {selected.size} з {MAX_HOBBIES}</span></legend>
      <div className="grid gap-3">
        {HOBBY_GROUPS.map(([title, list]) => (
          <div key={title} role="group" aria-label={title}>
            <h4 className="mb-1.5 text-xs font-black uppercase tracking-[0.14em] text-wood/60">{title}</h4>
            <div className="flex flex-wrap gap-2">
              {list.map(([id, label]) => {
                const on = selected.has(id);
                return <button key={id} type="button" className="chip !min-h-11" aria-pressed={on} disabled={!on && selected.size >= MAX_HOBBIES} onClick={() => patch({ hobbies: on ? details.hobbies.filter((h) => h !== id) : [...details.hobbies, id] })}>{label}</button>;
              })}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

export function GoalsField(props: Fields) {
  const { details } = props, patch = patcher(props);
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-extrabold">Що шукаю в барі <span className="font-semibold text-wood/60">· {details.goals.length} з {MAX_GOALS}</span></legend>
      <div className="flex flex-wrap gap-2">
        {GOALS.map(([id, label]) => {
          const on = details.goals.includes(id);
          return <button key={id} type="button" className="chip !min-h-11" aria-pressed={on} disabled={!on && details.goals.length >= MAX_GOALS} onClick={() => patch({ goals: on ? details.goals.filter((g) => g !== id) : [...details.goals, id] })}>{label}</button>;
        })}
      </div>
    </fieldset>
  );
}

export function SocialsField(props: Fields) {
  const { details } = props, patch = patcher(props);
  const addSocial = () => {
    const used = new Set(details.socials.map((link) => link.platform));
    const platform = SOCIAL_PLATFORMS.find(([id]) => !used.has(id))?.[0];
    if (platform) patch({ socials: [...details.socials, { platform, url: '' }] });
  };
  const updateSocial = (index: number, next: Partial<SocialLink>) => patch({ socials: details.socials.map((link, i) => i === index ? { ...link, ...next } : link) });
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-extrabold">Соцмережі <span className="font-semibold text-wood/60">· за бажанням</span></legend>
      {details.socials.map((link, i) => {
        const invalid = !!link.url && !isSafeSocialUrl(link.url);
        const otherPlatforms = new Set(details.socials.filter((_, n) => n !== i).map((social) => social.platform));
        return (
          <div key={i} className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_auto] items-start gap-2">
            <label className="sr-only" htmlFor={`social-platform-${i}`}>Соцмережа {i + 1}</label>
            <select id={`social-platform-${i}`} className="field min-w-0 text-sm" value={link.platform} onChange={(e) => {
              const platform = SOCIAL_PLATFORMS.find(([id]) => id === e.target.value)?.[0];
              if (platform) updateSocial(i, { platform });
            }}>
              {SOCIAL_PLATFORMS.map(([id, label]) => <option key={id} value={id} disabled={id !== link.platform && otherPlatforms.has(id)}>{label}</option>)}
            </select>
            <label className="sr-only" htmlFor={`social-url-${i}`}>Посилання на профіль {i + 1}</label>
            <input id={`social-url-${i}`} className="field min-w-0 text-sm" type="url" inputMode="url" maxLength={240} placeholder="https://" value={link.url} aria-invalid={invalid} onChange={(e) => updateSocial(i, { url: e.target.value })} />
            <button type="button" className="chip !min-h-11 !px-3" aria-label={`Прибрати посилання ${i + 1}`} onClick={() => patch({ socials: details.socials.filter((_, n) => n !== i) })}>×</button>
            {invalid && <p className="col-span-3 -mt-1 text-xs font-bold text-cherry" role="alert">Потрібне безпечне посилання, що починається з https://</p>}
          </div>
        );
      })}
      {details.socials.length < MAX_SOCIAL_LINKS && <button type="button" className="btn btn-ghost w-full" onClick={addSocial}>Додати посилання</button>}
      <label className="flex items-start gap-2 rounded-xl border border-wood/10 bg-white/50 p-3 text-sm font-semibold">
        <input type="checkbox" className="mt-1 accent-[#b3123d]" checked={details.share_socials} onChange={(e) => patch({ share_socials: e.target.checked })} />
        <span><b>Показувати посилання у профілі</b><span className="mt-0.5 block text-xs text-wood/65">Вимкнено, доки ти сам не дозволиш показ.</span></span>
      </label>
    </fieldset>
  );
}

/** The passport, filled in after the player is already in the bar: age, city and character. All three are needed to save it. */
export function PassportFields({ passport, onChange }: { passport: Passport; onChange: (p: Passport) => void }) {
  const patch = (p: Partial<Passport>) => onChange({ ...passport, ...p });
  const q = passport.city.trim().toLowerCase(), cities = CITIES.filter((c) => !q || c.toLowerCase().startsWith(q)).slice(0, 8);
  const empty = passport.age === null && !passport.city && !passport.trait, ready = passportReady(passport);
  return (
    <div className="grid gap-3">
      <p className={`rounded-xl p-2.5 text-sm font-bold ${ready ? 'bg-[#2f7a3d]/10 text-[#2f7a3d]' : 'bg-gold/20 text-wood'}`} role="status">{ready ? 'Паспорт заповнено. Натисни «Зберегти».' : empty ? 'Паспорт порожній. Додай вік. Місто й характер за бажанням.' : 'Щоб зберегти паспорт, потрібен вік від 18 років.'}</p>
      <div className="grid grid-cols-[auto_1fr] items-end gap-3">
        <label className="grid gap-1 text-sm font-bold">Вік
          <span className="flex items-center gap-1.5">
            <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Менше" onClick={() => patch({ age: Math.max(MIN_AGE, (passport.age ?? MIN_AGE + 1) - 1) })}>−</button>
            <input className="field !w-16 text-center text-lg" inputMode="numeric" value={passport.age ?? ''} placeholder="18+" onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '').slice(0, 2)); patch({ age: e.target.value === '' ? null : n }); }} />
            <button type="button" className="btn btn-ghost !min-h-12 !w-11 !px-0" aria-label="Більше" onClick={() => patch({ age: Math.min(MAX_AGE, (passport.age ?? MIN_AGE - 1) + 1) })}>+</button>
          </span>
        </label>
        <label className="grid gap-1 text-sm font-bold">Місто<input className="field" value={passport.city} maxLength={30} autoComplete="off" placeholder="Де ти зараз?" aria-invalid={!!passport.city && !CITY_FORM.test(passport.city.trim())} onChange={(e) => patch({ city: e.target.value })} /></label>
      </div>
      {passport.age !== null && (passport.age < MIN_AGE || passport.age > MAX_AGE) && <p className="-mt-1 text-xs font-bold text-cherry" role="alert">У бар пускають з {MIN_AGE} років (до {MAX_AGE}).</p>}
      <div className="flex flex-wrap gap-1.5" aria-label="Міста">{cities.map((c) => <button key={c} type="button" className="chip !min-h-9 !px-3 text-sm" aria-pressed={passport.city === c} onClick={() => patch({ city: c })}>{c}</button>)}</div>
      <div className="grid gap-2" role="radiogroup" aria-label="Характер">
        {TRAITS.map(([id, t, d]) => <button key={id} type="button" role="radio" aria-checked={passport.trait === id} className="pick !items-start !px-4 !py-3 !text-left !text-xs" aria-pressed={passport.trait === id} onClick={() => patch({ trait: passport.trait === id ? '' : id })}><span className="block w-full text-left"><b className="block text-base">{t}</b><span className="text-xs font-semibold text-wood/70">{d}</span></span></button>)}
      </div>
    </div>
  );
}
