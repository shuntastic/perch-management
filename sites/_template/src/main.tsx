// Fonts are bundled with the site (no third-party requests). To change typefaces, install a
// different @fontsource-variable/* package and update `typography` in theme.override.ts
// or in the CMS theme fields.
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';

import content from '@site-content';
import { mountSite } from '@perch/ui';
import { themeOverride } from './theme.override';

mountSite({ content, themeOverride });
