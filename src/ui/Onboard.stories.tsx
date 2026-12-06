import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { EMPTY_PASSPORT, EMPTY_PROFILE_DETAILS, type Passport, type ProfileDetails } from '../models/profile';
import { Onboard, type Step } from './Onboard';

const FULL: Passport = { age: 27, city: 'Львів', trait: 'soul' };
function Demo({ step = 0, name = 'ВеселаВишня', busy = false, wallet = 1000, tg = null as string | null, mail = null as string | null, passport = EMPTY_PASSPORT, hobbies = [] as ProfileDetails['hobbies'] }: { step?: Step; name?: string; busy?: boolean; wallet?: number; tg?: string | null; mail?: string | null; passport?: Passport; hobbies?: ProfileDetails['hobbies'] }) {
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, name }), [details, setDetails] = useState<ProfileDetails>({ ...EMPTY_PROFILE_DETAILS, hobbies }), [pass, setPass] = useState<Passport>(passport);
  return <div className="relative min-h-[820px] overflow-hidden rounded-3xl bg-[#274644]"><Onboard look={look} owned={[]} wallet={wallet} ownNick={null} email={mail} onEmail={() => undefined} telegram={{ bot: { bot: 'barboss_id_bot', id: '1' }, username: tg, onAuth: () => undefined, onUnlink: () => undefined }} details={details} passport={pass} busy={busy} step={step} onChange={setLook} onDetails={setDetails} onPassport={setPass} onDone={() => undefined} /></div>;
}
const meta = { title: 'Вхід/Створення героя', component: Demo, args: {} } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Gender: Story = { args: { step: 1 } };
export const Hover: Story = { args: { step: 2 }, parameters: { pseudo: { hover: true } } };
export const Active: Story = { args: { step: 4, passport: { ...EMPTY_PASSPORT, trait: 'joker' } }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { step: 7, passport: FULL, hobbies: ['music', 'karaoke'], busy: true } };
export const Error: Story = { args: { step: 0, name: 'ні' } };
export const NotEnoughMoney: Story = { args: { step: 2, wallet: 40 } };
export const AboutYou: Story = { args: { step: 5, passport: { age: 16, city: '', trait: 'boss' } } };
export const Bio: Story = { args: { step: 6, passport: FULL } };
export const TelegramLinked: Story = { args: { step: 6, passport: FULL, tg: 'barboss_guest', mail: 'guest@example.com' } };
export const PassportStep: Story = { args: { step: 7, passport: FULL, hobbies: ['music'], tg: 'barboss_guest' } };
