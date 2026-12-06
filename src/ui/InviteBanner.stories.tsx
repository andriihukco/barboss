import type { Meta, StoryObj } from '@storybook/react-vite';
import { DEFAULT_APPEARANCE } from '../models/look';
import { InviteBanner } from './InviteBanner';

const inviter = { nick: 'Оксана', aura: 12, joined: 3, city: 'Київ', trait: '', appearance: { ...DEFAULT_APPEARANCE, pet: 'dog-corgi' } };
const meta = { title: 'Друзі/Запрошення від друга', component: InviteBanner, args: { inviter }, parameters: { layout: 'padded' } } satisfies Meta<typeof InviteBanner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { args: { dark: true } };
// no Hover: the banner is not interactive
// no Active: the banner is not interactive
export const NewPlayer: Story = { args: { inviter: { ...inviter, aura: 0, joined: 0, city: '' } } };
// no Loading: the banner is drawn only once the sender is known, the pictures fill in by themselves
// no Error: a link whose sender is not known shows no banner at all
