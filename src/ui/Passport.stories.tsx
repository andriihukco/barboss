import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { Passport } from './Passport';

const meta = { title: 'Вхід/Паспорт', component: Passport, args: { look: { ...DEFAULT_APPEARANCE, name: 'ВеселаВишня' }, passport: { age: 27, city: 'Львів', trait: 'soul' }, details: { hobbies: ['music', 'karaoke'] }, issued: new Date(2026, 11, 5) } } satisfies Meta<typeof Passport>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
// no Hover: the card is a picture, nothing on it reacts to the pointer
// no Active: the card is a picture, nothing on it can be pressed
export const Loading: Story = { args: { loading: true } };
export const Error: Story = { args: { look: { ...DEFAULT_APPEARANCE, name: '' }, passport: { age: null, city: '', trait: '' }, details: { hobbies: [] } } };
export const Verified: Story = { args: { telegram: 'barboss_guest' } };
export const FullCard: Story = { args: { look: { ...DEFAULT_APPEARANCE, name: 'Олександра_Щербак', pet: 'dog-corgi', petName: 'Рекс' }, telegram: 'barboss_guest' } };
