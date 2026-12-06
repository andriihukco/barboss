import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { ProfileDetails } from '../models/profile';
import { ProfileFields } from './ProfileFields';

const initial: ProfileDetails = { bio: 'Люблю караоке, велосипед і довгі вечори з друзями.', hobbies: ['music', 'karaoke', 'cycling'], goals: ['friends'], socials: [{ platform: 'instagram', url: 'https://instagram.com/barboss' }], share_socials: false };
const Demo = ({ value = initial }: { value?: ProfileDetails }) => {
  const [details, setDetails] = useState(value);
  return <div className="panel mx-auto max-w-xl p-5"><ProfileFields details={details} onChange={setDetails} /></div>;
};

const meta = { title: 'Профіль/Деталі', component: Demo, args: {} } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
// no Loading: profile details are edited locally and saved by their parent flow
// no Error: invalid social links are shown inline before saving
