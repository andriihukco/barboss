import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Otp } from './Otp';

function Demo({ start = '', ...rest }: { start?: string; disabled?: boolean; invalid?: boolean; autoFocus?: boolean }) {
  const [v, setV] = useState(start);
  return <div className="panel max-w-sm p-4"><p className="text-sm text-wood/80">Код надіслано на <b>name@example.com</b>.</p><Otp value={v} onChange={setV} {...rest} /></div>;
}
const meta = { title: 'Вхід/Код з листа', component: Demo, args: {} } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { start: '42' }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { start: '4271', autoFocus: true }, parameters: { pseudo: { focus: true } } };
export const Loading: Story = { args: { start: '427139', disabled: true } };
export const Error: Story = { args: { start: '427139', invalid: true } };
