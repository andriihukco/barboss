import { DRAW, KIT, LIGHTER_NAME, drawHurt } from '../game/smoking';
import type { CigState } from '../scene/cigarette';
import { Pad, type PadAct } from './Pad';

/** What a butt does to the aura; the server decides, this is only shown while aiming, so the result is known before the throw. */
export const BUTT_AURA = { bin: 2, street: -5 } as const;
/** What lights it, as said while it is being lit. */
const FIRE = { matches: 'сірником', lighter: 'запальничкою', 'lighter-clip': 'кліпером', 'lighter-petrol': 'бензиновою запальничкою' } as const;

export interface SmokeActs {
  /** The puff button pressed or let go: a tap is a short puff, holding it draws longer, until the cough. */
  onDraw: (on: boolean) => void; onTap: () => void; onAim: (on: boolean) => void; onPutAway: () => void;
  /** A cigarette's steps: one out of the pack, the lighter into the other hand, the flame to the tip. */
  onTake: () => void; onLighter: () => void; onStrike: () => void;
}

/**
 * What is smoked in the right hand: its state sits in the top-left corner (how much is left, how much ash), the hand's actions are thumb
 * buttons low on the right, opposite the glass's. A cigarette goes step by step: the pack is out («Взяти цигарку», or «Сховати»), then
 * «Взяти сірники» (or the lighter owned), then «Підпалити». Lit, «Затягнутися» is tapped for a short puff or held for a long one: past
 * a second and a half the corner warns that the lungs suffer, and at three seconds the player coughs. «Кинути» turns the next drag on the
 * scene into aiming: an arc shows where the butt lands, green over an urn. A vape leaves no butt: it is put away.
 */
export function SmokeBar({ cig, pack, keys = true, ...on }: { cig: CigState; pack?: number; keys?: boolean } & SmokeActs) {
  const kit = KIT[cig.kind], out = cig.left <= 0.01, lighting = cig.stage === 'lighting', ready = cig.stage === 'lit';
  const what = cig.stage === 'pack' ? 'Пачка цигарок' : cig.kind === 'cig' ? 'Цигарка' : cig.kind === 'stick' ? 'Стік у нагрівачі' : 'Вейп';
  const puff: PadAct = { label: 'Затягнутися', name: 'Затягнутися: торкніться або тримайте', icon: 'smoke', run: () => undefined, hold: on.onDraw };
  const tap: PadAct = { label: 'Струсити', name: 'Струсити попіл', icon: 'ash', run: on.onTap, disabled: cig.ash < 0.02 };
  const toss: PadAct = kit.butt ? { label: 'Кинути', name: cig.kind === 'stick' ? 'Кинути стік' : 'Кинути бичок', icon: 'toss', run: () => on.onAim(true) } : { label: 'Сховати', name: 'Сховати вейп', icon: 'toss', run: on.onPutAway };
  const aim = cig.target === 'bin' ? { t: `В урну: +${BUTT_AURA.bin} аури`, tone: 'good' } : cig.target === 'street' ? { t: `Мимо урни: ${BUTT_AURA.street} аури`, tone: 'bad' } : { t: 'Потягніть по сцені, куди кинути', tone: undefined };
  const long = cig.drawing && cig.held > DRAW.long;
  const [note, tone] =
    cig.stage === 'pack' ? [pack === undefined ? '' : `У пачці: ${pack}`, undefined]
    : cig.stage === 'taken' ? ['Не підпалена', undefined]
    : cig.stage === 'fire' ? [cig.lighter === 'matches' ? 'Сірники в лівій руці' : 'Запальничка в лівій руці', undefined]
    : lighting ? [cig.kind === 'cig' ? `Підпалюю ${FIRE[cig.lighter]}` : cig.kind === 'stick' ? 'Нагрівач гріє стік' : 'Вмикаю вейп', undefined]
    : cig.cough ? [`Кашель: легені −${Math.round(DRAW.tapHurts + drawHurt(cig.held) + DRAW.coughHurts)}`, 'bad']
    : long ? ['Легеням важко: відпустіть', 'bad']
    : cig.drawing ? ['Затягуюсь', undefined]
    : cig.aim ? [aim.t, aim.tone]
    : out ? [cig.kind === 'cig' ? 'Догоріла до фільтра' : cig.kind === 'stick' ? 'Стік скінчився' : 'Затяжки скінчилися', undefined] : ['', undefined];
  const main: PadAct =
    cig.stage === 'pack' ? { label: 'Взяти цигарку', icon: 'pack', run: on.onTake }
    : cig.stage === 'taken' ? { label: `Взяти ${LIGHTER_NAME[cig.lighter]}`, icon: 'flame', run: on.onLighter }
    : cig.stage === 'fire' || lighting ? { label: 'Підпалити', icon: 'flame', run: on.onStrike }
    : cig.aim ? { label: 'Не кидати', icon: 'toss', off: true, run: () => on.onAim(false) } : out ? toss : puff;
  const acts = cig.stage === 'pack' ? [{ label: 'Сховати', name: 'Сховати пачку', icon: 'toss', run: on.onPutAway } satisfies PadAct] : !ready || cig.aim || out ? [] : kit.ash ? [tap, toss] : [toss];
  return (
    <>
      <section className="pad-status" aria-label={what}>
        <span>{what}</span>
        {(ready || lighting) && (
          <div className="cig" role="meter" aria-label={`Залишок: ${what.toLowerCase()}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cig.left * 100)}>
            <i /><b style={{ width: `${cig.left * 72}%` }} />{!out && ready && kit.ash && <em />}{kit.ash && <s style={{ width: `${cig.ash * 72}%` }} />}
          </div>
        )}
        {note && <p role="status" data-tone={tone}>{note}</p>}
      </section>
      <Pad label={what} busy={cig.busy} keys={keys} main={main} acts={acts} />
    </>
  );
}
