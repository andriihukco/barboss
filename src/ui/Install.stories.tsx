import type { Meta, StoryObj } from '@storybook/react-vite';
import { Install } from './Install';

const meta = { title: 'Вхід/Додати на екран', component: Install, args: { force: 'ios', hint: 'Іконка на екрані, без адресного рядка.' } } satisfies Meta<typeof Install>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { force: 'android' }, parameters: { pseudo: { active: true, focus: true } } };
export const Android: Story = { args: { force: 'android' }, play: async ({ canvasElement }) => { canvasElement.querySelector('button')?.click(); } };
export const InApp: Story = { args: { force: 'in-app' }, play: async ({ canvasElement }) => { canvasElement.querySelector('button')?.click(); } };
// no Loading: the browser's own window opens at once, there is nothing to wait for
// no Error: if the browser has no install window, the button shows the steps instead
