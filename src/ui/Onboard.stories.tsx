import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { EMPTY_PASSPORT, EMPTY_PROFILE_DETAILS, type Passport, type ProfileDetails } from '../models/profile';
import { Onboard, type Step } from './Onboard';
import { MOCK_PLACES } from './PlaceField.stories';
import { MOCK_MAP } from './UkraineMap.stories';

const FULL: Passport = { age: 27, city: 'Львів', trait: 'soul', place: 702550 };
function Demo({ step = 0, editor = false, pet = '', name = 'ВеселаВишня', busy = false, wallet = 1000, tg = null as string | null, mail = null as string | null, passport = EMPTY_PASSPORT, hobbies = [] as ProfileDetails['hobbies'], guess = '' }: { step?: Step; editor?: boolean; pet?: string; name?: string; busy?: boolean; wallet?: number; tg?: string | null; mail?: string | null; passport?: Passport; hobbies?: ProfileDetails['hobbies']; guess?: string }) {
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, name, pet }), [details, setDetails] = useState<ProfileDetails>({ ...EMPTY_PROFILE_DETAILS, hobbies }), [pass, setPass] = useState<Passport>(passport);
  return <div className="relative min-h-[820px] w-[100vw] overflow-hidden rounded-3xl bg-[#274644]"><Onboard searchPlaces={MOCK_PLACES} loadMap={() => Promise.resolve(MOCK_MAP)} guessCity={() => Promise.resolve({ city: guess, place: guess ? 1 : null })} look={look} owned={[]} wallet={wallet} ownNick={null} email={mail} onEmail={() => undefined} telegram={{ enabled: true, linked: !!tg, username: tg, onLinked: () => undefined, onUnlink: () => undefined }} details={details} passport={pass} busy={busy} step={step} editor={editor} onChange={setLook} onDetails={setDetails} onPassport={setPass} onDone={() => undefined} /></div>;
}
const meta = { title: 'Вхід/Створення героя', component: Demo, args: {}, parameters: { layout: 'fullscreen' } } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Editor: Story = { args: { editor: true } };
export const Pet: Story = { args: { step: 1 } };
export const PetClothes: Story = { args: { step: 1, pet: 'dog-corgi' } };
export const Hover: Story = { args: { step: 0 }, parameters: { pseudo: { hover: true } } };
export const Hobbies: Story = { args: { step: 2, hobbies: ['karaoke', 'dice', '~Йога'] } };
export const Active: Story = { args: { step: 2, passport: { ...EMPTY_PASSPORT, trait: 'joker' } }, parameters: { pseudo: { active: true, focus: true } } };
export const Loading: Story = { args: { step: 4, passport: FULL, hobbies: ['music', 'karaoke'], busy: true } };
export const Error: Story = { args: { step: 0, name: 'ні' } };
export const NotEnoughMoney: Story = { args: { step: 0, wallet: 40, editor: true } };
export const AboutYou: Story = { args: { step: 3, passport: { age: 16, city: '', trait: 'boss' } } };
export const CityFromAddress: Story = { args: { step: 3, guess: 'Львів' } };
export const TelegramLinked: Story = { args: { step: 3, passport: FULL, tg: 'barboss_guest', mail: 'guest@example.com' } };
export const PassportStep: Story = { args: { step: 4, passport: FULL, hobbies: ['music'], tg: 'barboss_guest' } };
