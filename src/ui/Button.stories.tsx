import type { Meta, StoryObj } from '@storybook/react-vite';

/** The shared `.btn` classes. Every button in the game is one of these. */
const Buttons = ({ text, disabled }: { text: string; disabled?: boolean }) => (
  <div className="panel flex gap-3 p-4">
    <button className="btn btn-primary" disabled={disabled}>{text}</button>
    <button className="btn btn-ghost" disabled={disabled}>Скасувати</button>
  </div>
);
const meta = { title: 'Основа/Кнопки', component: Buttons, args: { text: 'Зайти в бар' } } satisfies Meta<typeof Buttons>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const Loading: Story = { args: { text: 'Заходимо…', disabled: true } };
export const Error: Story = { args: { text: 'Спробувати ще раз' }, render: (a) => <div className="grid gap-2"><p role="alert" className="panel p-3 font-semibold text-cherry">Немає зв’язку з сервером</p><Buttons {...a} /></div> };
