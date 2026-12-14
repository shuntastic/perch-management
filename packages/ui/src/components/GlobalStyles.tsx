import MuiGlobalStyles from '@mui/material/GlobalStyles';
import type { ThemeConfig } from '@perch/theme';
import { themeToCssVars } from '@perch/theme';

/** Exposes theme values as CSS custom properties and adds the few global rules we need. */
export function SiteGlobalStyles({ theme }: { theme: ThemeConfig }) {
  return (
    <MuiGlobalStyles
      styles={{
        ':root': {
          ...themeToCssVars(theme),
          '--p-header-h': '72px',
          // Default minimum height of every section: one full viewport. `vh` is the baseline;
          // browsers with small-viewport units use `svh`, which is identical on desktop but does
          // not overflow behind the collapsible URL bar on mobile. Override per site if needed.
          '--p-section-min-h': '100vh',
        },
        '@supports (min-height: 100svh)': { ':root': { '--p-section-min-h': '100svh' } },
        '@media (max-width: 599.95px)': { ':root': { '--p-header-h': '64px' } },
        html: { scrollBehavior: 'auto', WebkitTextSizeAdjust: '100%' },
        body: { margin: 0, overflowX: 'hidden' },
        '.sr-only': {
          position: 'absolute',
          width: 1,
          height: 1,
          margin: -1,
          padding: 0,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
          whiteSpace: 'nowrap',
          border: 0,
        },
        '.skip-link': {
          position: 'fixed',
          top: 8,
          left: 8,
          zIndex: 2000,
          padding: '0.75rem 1.25rem',
          background: 'var(--p-secondary)',
          color: 'var(--p-on-secondary)',
          fontWeight: 600,
          textDecoration: 'none',
          transform: 'translateY(-200%)',
        },
        '.skip-link:focus': { transform: 'translateY(0)' },
        // Never leave content invisible if animation is unavailable.
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { scrollBehavior: 'auto !important' },
        },
      }}
    />
  );
}
