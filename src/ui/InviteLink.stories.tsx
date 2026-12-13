import type { Meta, StoryObj } from '@storybook/react-vite';
import { InviteLink } from './InviteLink';

const meta = { title: 'Ігри/Запрошення', component: InviteLink, decorators: [(S) => <div className="panel p-4 text-wood" style={{ maxWidth: 420 }}><S /></div>], args: { url: 'https://www.barboss.bar/t/k3x9a2qd', text: 'Зіграємо в шахи у BarBoss?', hint: 'Надішліть посилання другові. Воно діє 10 хвилин, поки ви тут.' } } satisfies Meta<typeof InviteLink>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
/** The link is still being made. */
export const Loading: Story = { args: { url: null } };
/** The link could not be made: the player can ask again. */
export const Error: Story = { args: { url: null, failed: true, onRetry: () => undefined } };
/** A table that waits for a friend: who is there and who is missing. */
export const Waiting: Story = { args: { slots: { n: 1, max: 2 } } };
export const Full: Story = { args: { slots: { n: 2, max: 2 } } };
/** The friend sheet of the bar: Telegram as well, and a line under the link. */
export const Friend: Story = { args: { telegram: true, hint: undefined, children: <p className="mt-3 text-center text-sm" role="status">Поки що ніхто не прийшов за твоїм посиланням</p> } };
