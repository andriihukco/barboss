/** The security cameras: where each one hangs and what it looks at. None in the WC or the staff room. */
export interface Cctv { id: string; label: string; pos: [number, number, number]; at: [number, number, number] }
export const CCTV: Cctv[] = [
  { id: 'hall', label: 'Хол', pos: [6.2, 2.65, 4.5], at: [-0.8, 0.7, -1.6] },
  { id: 'bar', label: 'Бар', pos: [5.2, 2.6, -0.6], at: [-0.4, 0.9, -3.8] },
  { id: 'games', label: 'Ігрова', pos: [-2.2, 2.55, -5.6], at: [-8.8, 0.5, -10] },
  { id: 'lounge', label: 'Лаунж', pos: [12.2, 2.65, -6], at: [8.2, 0.5, -10.4] },
  { id: 'street', label: 'Вулиця', pos: [4.5, 3.6, 5.7], at: [-3, 0.4, 11] },
];
