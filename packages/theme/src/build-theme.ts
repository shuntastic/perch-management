import { createTheme, type Theme } from '@mui/material/styles';
import type { ThemeConfig } from './schema.ts';

/**
 * Translates the CMS-driven theme config into an MUI theme.
 * Flat by design: no elevation shadows, minimal radii, no uppercase button text.
 */
export function buildMuiTheme(config: ThemeConfig): Theme {
  const { colors, typography, shape } = config;
  const headingStyle = {
    fontFamily: typography.headingFont,
    fontWeight: typography.headingWeight,
    letterSpacing: '-0.015em',
    lineHeight: 1.1,
  } as const;

  return createTheme({
    cssVariables: true,
    palette: {
      mode: 'light',
      primary: { main: colors.primary, contrastText: colors.onPrimary },
      secondary: { main: colors.secondary, contrastText: colors.onSecondary },
      background: { default: colors.background, paper: colors.surface },
      text: { primary: colors.text, secondary: colors.textMuted },
      divider: colors.border,
    },
    shape: { borderRadius: shape.cardRadius },
    typography: {
      fontFamily: typography.bodyFont,
      fontSize: typography.baseFontSize,
      h1: {
        ...headingStyle,
        fontSize: `clamp(2.5rem, 4vw + 1rem, 4rem)`,
        // fontSize: `clamp(2.5rem, 6vw + 1rem, ${typography.h1MaxSize ?? 5.5}rem)`,
      },
      h2: { ...headingStyle, fontSize: 'clamp(2rem, 3vw + 1rem, 3rem)' },
      h3: { ...headingStyle, fontSize: 'clamp(1.5rem, 2vw + 0.75rem, 2.25rem)' },
      h4: { ...headingStyle, fontSize: '1.5rem' },
      h5: { ...headingStyle, fontSize: '1.25rem' },
      h6: { ...headingStyle, fontSize: '1.0625rem' },
      body1: { lineHeight: 1.7 },
      body2: { lineHeight: 1.6 },
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: '0.01em' },
    },
    shadows: Array(25).fill('none') as Theme['shadows'],
    components: {
      MuiButtonBase: { defaultProps: { disableRipple: false } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: shape.buttonRadius,
            padding: '0.85rem 1.75rem',
            minHeight: 48,
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { borderRadius: shape.cardRadius, backgroundImage: 'none' } },
      },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: shape.buttonRadius } } },
      MuiCssBaseline: {
        styleOverrides: {
          html: { scrollBehavior: 'auto' },
          'a:focus-visible, button:focus-visible, [tabindex]:focus-visible': {
            outline: `3px solid ${colors.secondary}`,
            outlineOffset: 3,
          },
        },
      },
    },
  });
}
