import type { Meta, StoryObj } from '@storybook/react-vite';
import { Wheel } from './Wheel';

const menu = (actions: [string, string][], title = 'Барна стійка') => ({ x: 200, y: 200, title, actions, run: () => undefined });

// no Loading: the wheel only shows actions that are already known
// no Error: it makes no requests
const meta = { title: 'Бар/Колесо дій', component: Wheel, args: { onClose: () => undefined, menu: menu([['order', 'Замовити коктейль'], ['work', 'Стати за стійку'], ['wash', 'Помити посуд'], ['till', 'Каса бару'], ['water', 'Пити воду']]) } } satisfies Meta<typeof Wheel>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true } } };
export const OneAction: Story = { args: { menu: menu([['staff', 'Ввести код']], 'Службовий вхід') } };
