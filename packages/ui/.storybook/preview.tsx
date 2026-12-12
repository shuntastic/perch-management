import type { Decorator, Preview } from '@storybook/react-vite';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import { StoryShell } from '../src/storybook/StoryShell';
import type { ThemeVariant } from '../src/storybook/fixtures';

const withSite: Decorator = (Story, context) => (
  <StoryShell variant={context.globals.themeVariant as ThemeVariant}>
    <Story />
  </StoryShell>
);

const preview: Preview = {
  decorators: [withSite],
  globalTypes: {
    themeVariant: {
      description: 'Site theme',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: [
          { value: 'default', title: 'Default' },
          { value: 'coastal', title: 'Coastal' },
          { value: 'forest', title: 'Forest' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { themeVariant: 'default' },
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' },
    controls: { expanded: true },
  },
};

export default preview;
