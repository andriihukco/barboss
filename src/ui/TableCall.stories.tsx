import { inBar } from './testing/inBar';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { TableCall } from './TableCall';

const no = () => undefined;
const meta = { title: 'Ігри/Запрошення до столу', component: TableCall, decorators: [inBar], args: { call: { id: 't1', game: 'durak', name: 'Тарас' }, onYes: no, onNo: no } } satisfies Meta<typeof TableCall>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { call: { id: 't2', game: 'quiz', name: 'Оксана' } } };
// no Loading: the card only appears once the invitation has arrived.
// no Error: a table that has gone is reported by the table screen after «Сісти».
