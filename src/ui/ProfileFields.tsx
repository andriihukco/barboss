import { HOBBIES, isSafeSocialUrl, MAX_BIO_LENGTH, MAX_HOBBIES, MAX_SOCIAL_LINKS, SOCIAL_PLATFORMS, type ProfileDetails, type SocialLink } from '../models/profile';

export function ProfileFields({ details, onChange }: { details: ProfileDetails; onChange: (details: ProfileDetails) => void }) {
  const patch = (next: Partial<ProfileDetails>) => onChange({ ...details, ...next });
  const addSocial = () => {
    const used = new Set(details.socials.map((link) => link.platform));
    const platform = SOCIAL_PLATFORMS.find(([id]) => !used.has(id))?.[0];
    if (platform) patch({ socials: [...details.socials, { platform, url: '' }] });
  };
  const updateSocial = (index: number, next: Partial<SocialLink>) => patch({ socials: details.socials.map((link, i) => i === index ? { ...link, ...next } : link) });
  const selected = new Set(details.hobbies);

  return (
    <div className="grid gap-4">
      <label className="grid gap-1 text-sm font-bold">
        Коротко про тебе
        <textarea
          className="field min-h-24 resize-y text-base"
          value={details.bio}
          maxLength={MAX_BIO_LENGTH}
          placeholder="Що любиш у барі та поза ним?"
          onChange={(e) => patch({ bio: e.target.value })}
        />
        <span className="text-right text-xs font-semibold text-wood/60">{details.bio.length}/{MAX_BIO_LENGTH}</span>
      </label>

      <fieldset>
        <legend className="mb-2 text-sm font-extrabold">Захоплення <span className="font-semibold text-wood/60">· до {MAX_HOBBIES}</span></legend>
        <div className="flex flex-wrap gap-2">
          {HOBBIES.map(([id, label]) => {
            const on = selected.has(id);
            return <button key={id} type="button" className="chip !min-h-10" aria-pressed={on} disabled={!on && selected.size >= MAX_HOBBIES} onClick={() => patch({ hobbies: on ? details.hobbies.filter((h) => h !== id) : [...details.hobbies, id] })}>{label}</button>;
          })}
        </div>
      </fieldset>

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
    </div>
  );
}
