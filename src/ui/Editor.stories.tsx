import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { EMPTY_PROFILE_DETAILS } from '../models/profile';
import { EMPTY_STATS } from '../game/ranks';
import type { Profile } from '../net/store';
import { Editor } from './Editor';

const profile: Profile = { ...EMPTY_PROFILE_DETAILS, age: 27, city: 'Київ', trait: '', welcomed: true, adult: true, wallet: 250, cigarettes: 0, snack: 1, coffee: 1, pet_food: 0, bag: {}, appearance: DEFAULT_APPEARANCE, nick: DEFAULT_APPEARANCE.name, aura: 12, owned: [] };
const stats = { ...EMPTY_STATS, days: 14, visits: 30, friends: 3, glasses: 12, acts: { cocktail: 11, coffee: 2 } };
const details = { ...EMPTY_PROFILE_DETAILS, bio: 'Люблю джаз і довгі розмови біля стійки.', hobbies: EMPTY_PROFILE_DETAILS.hobbies, socials: [] };
const meta = {
  title: 'Герой/Редактор',
  component: Editor,
  args: { look: DEFAULT_APPEARANCE, profile, details, passport: { age: 27, city: 'Київ', trait: '' }, stats, onPassport: () => undefined, onDetailsChange: () => undefined, busy: false, onBuy: () => undefined, onChange: () => undefined, onDone: () => undefined, onBack: () => undefined, onAccount: () => undefined },
} satisfies Meta<typeof Editor>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The profile: numbers on top, grouped cells below. */
export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
/** Saving, and the level still being counted by the server. */
export const Loading: Story = { args: { busy: true, stats: null } };
/** A bad nickname blocks saving and is flagged on its cell; the level is unavailable. */
export const Error: Story = { args: { look: { ...DEFAULT_APPEARANCE, name: 'ні' }, stats: undefined } };
/** Empty profile: no passport, bio, hobbies or links. */
export const Empty: Story = { args: { details: EMPTY_PROFILE_DETAILS, passport: { age: null, city: '', trait: '' } } };
export const LookPage: Story = { args: { start: 'look' } };
export const PassportPage: Story = { args: { start: 'passport' } };
export const HobbiesPage: Story = { args: { start: 'hobbies' } };
export const SocialsPage: Story = { args: { start: 'socials' } };
