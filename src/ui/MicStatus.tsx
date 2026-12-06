import type { VoiceStat } from '../net/voice';
import './hud.css';

/** What the player sees under the microphone button: a live level bar and, in words, whether anybody hears them. */
export function MicStatus({ stat, listening }: { stat: VoiceStat; listening?: boolean }) {
  const loud = Math.min(1, stat.level * 12);
  const [tone, text] = stat.inRange === 0 ? ['idle', 'Поруч нікого: голос чути за 9 м']
    : stat.connected > 0 ? ['ok', `Вас чують: ${stat.connected}`]
    : stat.lost > 0 ? ['bad', 'Голос не доходить: мережа друга або ваша блокує його']
    : ['wait', 'З’єднуємось з гравцями поруч…'];
  return (
    <div className={`mic-status ${tone}`} role="status" aria-live="polite">
      <span className="mic-bar" role="meter" aria-label="Рівень мікрофона" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(loud * 100)}><i style={{ width: `${loud * 100}%` }} /></span>
      <span>{text}</span>
      {listening === false && <small>Субтитри недоступні в цьому браузері</small>}
    </div>
  );
}
