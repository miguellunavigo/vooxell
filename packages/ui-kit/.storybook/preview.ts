import type { Preview } from '@storybook/react';
import '../src/styles/tokens.scss';

const preview: Preview = {
  parameters: {
    layout: 'padded',
    controls: { expanded: true },
    // addon-a11y: revisa cada historia con axe-core.
    a11y: { test: 'error' },
  },
};

export default preview;
