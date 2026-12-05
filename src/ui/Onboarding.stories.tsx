import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { DEFAULT_APPEARANCE, type Appearance } from '../models/look';
import { EMPTY_PROFILE_DETAILS, type ProfileDetails } from '../models/profile';
import { QuickLook, Title } from './Onboarding';

function QuickLookDemo({ initialName = DEFAULT_APPEARANCE.name }: { initialName?: string }) {
  const [look, setLook] = useState<Appearance>({ ...DEFAULT_APPEARANCE, name: initialName });
  const [details, setDetails] = useState<ProfileDetails>(EMPTY_PROFILE_DETAILS);
  return <div className="relative min-h-[760px] overflow-hidden rounded-3xl bg-[#274644]"><QuickLook look={look} owned={[]} details={details} onDetailsChange={setDetails} onChange={setLook} onMore={() => undefined} onDone={() => undefined} /></div>;
}

const meta = { title: 'Вхід/Знайомство', component: Title, args: { onStart: () => undefined } } satisfies Meta<typeof Title>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Hover: Story = { parameters: { pseudo: { hover: true } } };
export const Active: Story = { parameters: { pseudo: { active: true, focus: true } } };
// no Loading: the static first-paint loader is in index.html, before this React screen mounts
export const Error: Story = { render: () => <QuickLookDemo initialName="ні" /> };
