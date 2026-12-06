import type { Meta, StoryObj } from '@storybook/react-vite';
import { Chat } from './Chat';

const now = Date.now();
const lines = [
  { id: 1, at: now - 90000, kind: 'sys' as const, from: '', text: 'Оксана зайшов(-ла) у бар' },
  { id: 2, at: now - 60000, kind: 'say' as const, from: 'Оксана', text: 'Привіт усім! Хто на караоке?' },
  { id: 3, at: now - 40000, kind: 'voice' as const, from: 'Тарас', text: 'Я вже йду до сцени' },
  { id: 4, at: now - 20000, kind: 'say' as const, from: 'Тарас', text: '@Мирон, тримай місце біля бару' },
  { id: 5, at: now - 5000, kind: 'sys' as const, from: '', text: 'Новий відвідувач у барі: Мирон. Привітайте!' },
];
const meta = { title: 'Гра/Чат', component: Chat, args: { lines, me: 'Мирон', names: ['Оксана', 'Тарас', 'Мирон'], onSend: () => undefined, onClose: () => undefined }, decorators: [(S) => <div style={{ position: 'relative', height: 480 }}><S /></div>] } satisfies Meta<typeof Chat>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { args: { lines: [] } };
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { busy: true } };
export const Error: Story = { args: { error: 'Немає зв’язку з сервером' } };
