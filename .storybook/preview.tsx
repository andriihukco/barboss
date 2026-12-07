import type { Preview } from '@storybook/react-vite';
import '../src/index.css';
import '../src/ui/hud.css';
import '../src/ui/lowpoly.css';
import '../src/ui/volume.css';
import '../src/ui/passport.css';
import { overScene } from './scene';

export default {
  decorators: [overScene],
  parameters: { layout: 'fullscreen', controls: { expanded: true } },
} satisfies Preview;
