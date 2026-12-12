import type { ThemeConfig } from './schema.ts';
import { motionTokens } from './motion.ts';

/**
 * CSS custom properties exposed on :root so non-MUI CSS (and GSAP) can read theme values.
 * Names are prefixed with `--p-` (perch).
 */
export function themeToCssVars(theme: ThemeConfig): Record<string, string> {
  const { colors, typography, shape } = theme;
  const m = motionTokens(theme.motion.preset);
  return {
    '--p-primary': colors.primary,
    '--p-on-primary': colors.onPrimary,
    '--p-secondary': colors.secondary,
    '--p-on-secondary': colors.onSecondary,
    '--p-background': colors.background,
    '--p-surface': colors.surface,
    '--p-text': colors.text,
    '--p-text-muted': colors.textMuted,
    '--p-on-image': colors.onImage,
    '--p-scrim': colors.scrim,
    '--p-border': colors.border,
    '--p-font-heading': typography.headingFont,
    '--p-font-body': typography.bodyFont,
    '--p-button-radius': `${shape.buttonRadius}px`,
    '--p-card-radius': `${shape.cardRadius}px`,
    '--p-motion-base': `${m.duration.base}s`,
  };
}
