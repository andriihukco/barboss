/** What the owner's Telegram bot says when something happens, and the buttons under it. Plain functions: the server decides when, this file decides how it reads. */
export type Btn = [label: string, data: string];
export type Keys = Btn[][];
export interface Alert { text: string; keys?: Keys }

export const html = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** The quick actions for one player: card first, then the two moves the owner makes most. */
export const whoKeys = (uid: string): Keys => [[['👤 Картка', `p:${uid}`], ['💎 VIP', `vip:${uid}:1`], ['🚫 Блок', `blk:${uid}:1`]]];

export const visitorAlert = (device: string, kind: string, source: string, detail: string, known: boolean): Alert => ({
  text: `👋 <b>Новий відвідувач</b>\n📱 ${html(device)} · ${html(kind)}\n🧭 ${html(source || 'невідомо')}${detail ? ` · ${html(detail)}` : ''}\n${known ? '🔁 Ця адреса (IP) вже бувала' : '🆕 Нова адреса (IP)'}`,
});
export const visitAlert = (uid: string, name: string, device: string, kind: string, place: string, times: number, firstIp: boolean, others: number): Alert => ({
  text: `🚪 <b>${html(name)}</b> у барі\n📱 ${html(device)} · ${html(kind)}${place ? `\n📍 ${html(place)}` : ''}\n${times <= 1 ? '🎉 Перший візит гравця' : `🔁 Візит №${times}`} · ${firstIp ? '🆕 нова адреса (IP)' : `🌐 адреса вже бачена, гравців з неї: ${others}`}`,
  keys: whoKeys(uid),
});
export const bidAlert = (b: { id: string; slot: number; amount: number; title: string }, uid: string): Alert => ({
  text: `💰 <b>Нова ставка</b> · слот ${b.slot} · <b>${b.amount} ₴</b>\n📝 ${html(b.title)}`,
  keys: [[['✅ Схвалити', `bid:${b.id}:approved`], ['❌ Відхилити', `bid:${b.id}:rejected`]], [['👤 Автор', `p:${uid}`]]],
});
export const nickAlert = (uid: string, nick: unknown): Alert => ({ text: `✏️ Гравець обрав ім’я: <b>${html(nick)}</b>`, keys: whoKeys(uid) });
export const topUpAlert = (uid: string, amount: unknown): Alert => ({ text: `🏧 Поповнення на <b>${html(amount)} ₴</b> (тестові гроші)`, keys: [[['👤 Картка', `p:${uid}`]]] });
export const inviteAlert = (uid: string): Alert => ({ text: '🎟 Хтось зайшов за запрошенням друга', keys: [[['👤 Картка', `p:${uid}`]]] });
export const adminAlert = (what: 'password' | 'pin' | 'bad_pin' | string[]): Alert => ({
  text: what === 'password' ? '🔐 Вхід в адмінку (пароль)' : what === 'pin' ? '🔑 Вхід у кімнату персоналу (код)' : what === 'bad_pin' ? '⚠️ Хтось вводив хибний код на службових дверях' : `🛠 Адмін змінив: ${what.join(' і ')}`,
});
export const errorAlert = (path: string, message: string): Alert => ({ text: `🔥 <b>Помилка сервера</b>\n<code>${html(path)}</code>\n${html(message).slice(0, 200)}` });
