import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Nick } from './Nick';
import type { NickState } from './useNickCheck';

const Field = ({ start, status }: { start: string; status?: NickState }) => {
  const [value, setValue] = useState(start);
  return <div className="panel w-80 p-4"><Nick value={value} status={status} onChange={setValue} dice={() => setValue('Весела_Вишня')} /></div>;
};
const meta = { title: 'Профіль/Нікнейм', component: Field, args: { start: 'Оксана_7' } } satisfies Meta<typeof Field>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { status: 'checking' } };
export const Taken: Story = { args: { status: 'taken' } };
export const Free: Story = { args: { status: 'free' } };
export const Error: Story = { args: { start: 'ні' } };
