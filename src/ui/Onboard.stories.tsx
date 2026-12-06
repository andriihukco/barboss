import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { EMPTY_PASSPORT, EMPTY_PROFILE_DETAILS, type Passport, type ProfileDetails } from '../models/profile';
import { Onboard, type Step } from './Onboard';

const FULL: Passport = { age: 27, city: 'Львів', trait: 'soul' };
function Demo({ step = 0, name = 'ВеселаВишня', busy = false, passport = EMPTY_PASSPORT, hobbies = [] as ProfileDetails['hobbies'] }: { step?: Step; name?: string; busy?: boolean; passport?: Passport; hobbies?: ProfileDetails['hobbies'] }) {
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, name }), [details, setDetails] = useState<ProfileDetails>({ ...EMPTY_PROFILE_DETAILS, hobbies }), [pass, setPass] = useState<Passport>(passport);
  return <div className="relative min-h-[820px] overflow-hidden rounded-3xl bg-[#274644]"><Onboard look={look} owned={[]} ownNick={null} details={details} passport={pass} busy={busy} step={step} onChange={setLook} onDetails={setDetails} onPassport={setPass} onDone={() => undefined} /></div>;
}
const meta = { title: 'Вхід/Створення героя', component: Demo, args: {} } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { args: { step: 1 }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { step: 3, passport: { ...EMPTY_PASSPORT, trait: 'joker' } }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { step: 8, passport: FULL, hobbies: ['music', 'karaoke'], busy: true } };
export const Voice: Story = { args: { step: 6 } };
export const SaveHero: Story = { args: { step: 7 } };
export const Error: Story = { args: { step: 0, name: 'ні' } };
export const AboutYou: Story = { args: { step: 4, passport: { age: 16, city: '', trait: 'boss' } } };
export const Bio: Story = { args: { step: 5, passport: FULL } };
export const Look: Story = { args: { step: 1 } };
export const IdCard: Story = { args: { step: 8, passport: FULL, hobbies: ['music', 'karaoke', 'games'] } };
