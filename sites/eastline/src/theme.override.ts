import type { ThemeInput } from '@perch/theme/core';

/**
 * Code-level theme tweaks for this site. Applied on top of the theme edited in the CMS, so use it
 * sparingly: things editors should control belong in Strapi.
 */
export const themeOverride: ThemeInput = {
  header: {
    // No background at the top of the page, white once the visitor scrolls.
    style: 'transparent-then-white',
    // Hamburger icon only: no "Menu" label and no outline.
    menuButton: 'icon',
    // Logo height in pixels.
    logoHeight: 28,
  },
  // Center narrow content columns on the page; text inside stays left-aligned.
  layout: { centerContent: true },
  // Gallery: centered dots with plain previous/next arrows on either side.
  gallery: { controls: 'centered' },
  // Largest size of the hero title.
  typography: { h1MaxSize: 3.75 },
};
