import { sanitizeInteriorConfig, type InteriorConfig } from '../game/interior-style';

export async function loadInteriorConfig(): Promise<InteriorConfig> {
  const response = await fetch('/api/interior').catch(() => { throw new Error('Не вдалося завантажити налаштування інтер’єру'); });
  if (!response.ok) throw new Error('Не вдалося завантажити налаштування інтер’єру');
  return sanitizeInteriorConfig(await response.json());
}
