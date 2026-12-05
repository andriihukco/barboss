/** Sends the sign-in code through Resend (https://resend.com). Needs RESEND_API_KEY and MAIL_FROM, e.g. "BarBoss <no-reply@barboss.bar>". */
export function resendMailer(key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM): (to: string, code: string) => Promise<void> {
  return async (to, code) => {
    if (!key || !from) throw new Error('mail is not set up');
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from, to, subject: `Код входу BarBoss: ${code}`,
        text: `Твій код для збереження героя в BarBoss: ${code}\nВін діє 10 хвилин. Якщо це був не ти, просто проігноруй лист.`,
        html: `<p>Твій код для збереження героя в <b>BarBoss</b>:</p><p style="font-size:28px;letter-spacing:6px"><b>${code}</b></p><p>Він діє 10 хвилин. Якщо це був не ти, просто проігноруй лист.</p>`,
      }),
    });
    if (!r.ok) throw new Error(`mail ${r.status}`);
  };
}
