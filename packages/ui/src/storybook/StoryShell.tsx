import { useEffect, useMemo, type ReactNode } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { buildMuiTheme, motionTokens } from '@perch/theme';
import { SiteContext, type SiteContextValue } from '../context';
import { SiteGlobalStyles } from '../components/GlobalStyles';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { sampleSite, themeVariants, type ThemeVariant } from './fixtures';
import { installMockApi } from './mockApi';

/**
 * Storybook-only wrapper: gives a single block the same theme, CSS variables and site context
 * it receives inside <SiteApp>.
 */
export function StoryShell({
  children,
  variant = 'default',
}: {
  children: ReactNode;
  variant?: ThemeVariant;
}) {
  const reducedMotion = useReducedMotion();
  useEffect(() => installMockApi(), []);
  const site = useMemo(() => sampleSite(themeVariants[variant]), [variant]);
  const muiTheme = useMemo(() => buildMuiTheme(site.theme), [site]);
  const motion = useMemo(() => motionTokens(site.theme.motion.preset), [site]);
  const ctx: SiteContextValue = useMemo(
    () => ({ site, motion, reducedMotion, apiBase: '/api/', goTo: () => false }),
    [site, motion, reducedMotion],
  );

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <SiteGlobalStyles theme={site.theme} />
      <SiteContext.Provider value={ctx}>{children}</SiteContext.Provider>
    </ThemeProvider>
  );
}
