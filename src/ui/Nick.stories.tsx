import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Nick } from './Nick';

const Field = ({ start }: { start: string }) => {
  const [value, setValue] = useState(start);
  return <div className="panel w-80 p-4"><Nick value={value} onChange={setValue} dice={() => setValue('Весела_Вишня')} /></div>;
};
const meta = { title: 'Профіль/Нікнейм', component: Field, args: { start: 'Оксана_7' } } satisfies Meta<typeof Field>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
// no Loading: the field checks the name at once, in the browser
export const Error: Story = { args: { start: 'ні' } };
