// Renders every story (including its play function) in jsdom and checks it with axe-core.
// Colour contrast is verified separately from the theme tokens (see @perch/theme tests), because
// jsdom does not compute layout or painted colours.
import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';
import { composeStories, setProjectAnnotations } from '@storybook/react-vite';
import type { Meta, StoryFn } from '@storybook/react-vite';
import preview from '../.storybook/preview';

// Must run before composeStories so that the global decorators (theme + site context) apply.
setProjectAnnotations([preview]);

afterEach(() => {
  document.body.innerHTML = '';
});

type StoryModule = { default: Meta } & Record<string, unknown>;
const modules = import.meta.glob<StoryModule>('./**/*.stories.tsx', { eager: true });

describe.each(Object.entries(modules))('%s', (file, mod) => {
  const stories = composeStories(mod) as Record<
    string,
    StoryFn & { run: (o: { canvasElement: HTMLElement }) => Promise<void> }
  >;
  it.each(Object.entries(stories))(
    '%s renders without accessibility violations',
    async (_name, story) => {
      const canvasElement = document.body.appendChild(document.createElement('div'));
      await story.run({ canvasElement });

      const results = await axe.run(canvasElement, {
        iframes: false, // jsdom cannot message into frames; the iframe element itself is still checked
        rules: {
          'color-contrast': { enabled: false },
          // Blocks are rendered in isolation, outside the page landmarks.
          region: { enabled: false },
        },
      });
      const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
      expect(summary, file).toEqual([]);
    },
  );
});
