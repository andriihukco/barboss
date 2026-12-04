import type { StorybookConfig } from '@storybook/react-vite';

export default {
  framework: { name: '@storybook/react-vite', options: { builder: { viteConfigPath: '.storybook/vite.config.ts' } } },
  stories: ['../src/**/*.stories.tsx'],
  addons: ['storybook-addon-pseudo-states'],
  core: { disableTelemetry: true },
} satisfies StorybookConfig;
