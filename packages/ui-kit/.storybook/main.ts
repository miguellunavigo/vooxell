import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-essentials', '@storybook/addon-a11y'],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true },
  // vite.config.ts está en modo librería (para publicar el kit); Storybook necesita
  // un build de aplicación, así que se quita esa parte solo para Storybook.
  viteFinal: async (viteConfig) => {
    if (viteConfig.build) {
      delete viteConfig.build.lib;
      if (viteConfig.build.rollupOptions) {
        delete viteConfig.build.rollupOptions.external;
        delete viteConfig.build.rollupOptions.output;
      }
    }
    return viteConfig;
  },
};

export default config;
