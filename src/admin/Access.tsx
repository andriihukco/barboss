import { useState } from 'react';
import { api } from './api';

export function Access({ onError }: { onError: (message: string) => void }) {
  const [current, setCurrent] = useState(''), [password, setPassword] = useState(''), [again, setAgain] = useState(''), [pin, setPin] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); onError(''); setNotice('');
    if (password !== again) return onError('Нові паролі не збігаються');
    setBusy(true);
    api.setCodes(current, password, pin.toUpperCase()).then(() => { setNotice('Збережено. Новий пароль уже діє, інші сеанси адміна закрито.'); setCurrent(''); setPassword(''); setAgain(''); setPin(''); }).catch((x: Error) => onError(x.message)).finally(() => setBusy(false));
  };
  return (
    <form className="grid max-w-sm gap-3" onSubmit={submit}>
      <h2 className="text-xl font-black">Пароль і код дверей</h2>
      <p className="font-bold text-wood/80">Залиште поле порожнім, якщо його міняти не треба. Потрібен чинний пароль.</p>
      <label className="text-sm font-extrabold">Чинний пароль<input className="field mt-1 w-full text-base" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
      <label className="text-sm font-extrabold">Новий пароль (від 10 символів)<input className="field mt-1 w-full text-base" type="password" autoComplete="new-password" minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <label className="text-sm font-extrabold">Новий пароль ще раз<input className="field mt-1 w-full text-base" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
      <label className="text-sm font-extrabold">Новий код дверей (дві літери й дві цифри)<input className="field mt-1 w-full text-base uppercase" maxLength={4} pattern="[A-Za-z]{2}[0-9]{2}" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
      {notice && <p role="status" className="font-bold text-wood">{notice}</p>}
      <button className="btn btn-primary" disabled={busy || (!password && !pin)}>Зберегти</button>
    </form>
  );
}

