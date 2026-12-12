import type { ThemeInput } from '@perch/theme/core';

/**
 * Code-level theme tweaks for this site. Applied on top of the theme edited in the CMS, so use it
 * sparingly: things editors should control belong in Strapi.
 *
 * Example:
 *   export const themeOverride: ThemeInput = { shape: { buttonRadius: 2 } };
 */
export const themeOverride: ThemeInput = {};
