import type { MicProblem } from '../net/mic';
import { Modal } from './Modals';

const TEXT: Record<MicProblem, [string, string]> = {
  denied: ['Мікрофон заборонено', 'Дозволь його в налаштуваннях сайту (значок біля адреси), а тоді натисни «Спробувати ще».'],
  missing: ['Мікрофон не знайдено', 'Підключи мікрофон або навушники з мікрофоном і спробуй ще раз.'],
  busy: ['Мікрофон зайнятий', 'Його використовує інша програма. Закрий її й спробуй ще раз.'],
  insecure: ['Цей браузер не дає мікрофон', 'Відкрий бар у Chrome, Safari або Firefox за адресою https.'],
};

/** Voice is part of the bar: nobody comes in without allowing the microphone. It can be switched off inside, and nothing is recorded. */
export function MicGate({ problem, busy = false, onTry, onClose }: { problem: MicProblem | null; busy?: boolean; onTry: () => void; onClose: () => void }) {
  const [title, hint] = problem ? TEXT[problem] : ['Голос у барі', 'Тебе чують лише гості поруч. Звук не записується, а мікрофон можна вимкнути в будь-який момент кнопкою вгорі.'];
  return (
    <Modal title="Голосовий чат" onClose={onClose}>
      <h3 className="text-lg font-black">{title}</h3>
      <p className={`mt-1 text-sm font-semibold ${problem ? 'text-cherry' : 'text-wood/75'}`} role={problem ? 'alert' : undefined}>{hint}</p>
      <button className="btn btn-primary mt-4 w-full !min-h-12" disabled={busy} onClick={onTry}>{busy ? 'Чекаємо на відповідь браузера…' : problem ? 'Спробувати ще' : 'Дозволити мікрофон і зайти'}</button>
    </Modal>
  );
}
