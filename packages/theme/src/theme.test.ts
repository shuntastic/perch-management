import { describe, expect, it } from 'vitest';
import {
  checkThemeContrast,
  contrastRatio,
  mergeTheme,
  resolveTheme,
  themeToCssVars,
} from './core.ts';

describe('theme', () => {
  it('resolves defaults from an empty input', () => {
    const t = resolveTheme();
    expect(t.shape.buttonRadius).toBe(0);
    expect(t.motion.preset).toBe('calm');
  });

  it('layers site overrides over CMS values without erasing defaults', () => {
    const t = resolveTheme(
      { colors: { primary: '#112233' }, shape: { buttonRadius: 4 } },
      { colors: { secondary: '#aa0000' } },
    );
    expect(t.colors.primary).toBe('#112233');
    expect(t.colors.secondary).toBe('#aa0000');
    expect(t.shape.buttonRadius).toBe(4);
    expect(t.colors.text).toBe('#111827');
  });

  it('ignores nulls coming from the CMS', () => {
    const t = resolveTheme({ colors: { primary: null as unknown as string } });
    expect(t.colors.primary).toBe('#1f3a5f');
  });

  it('mergeTheme applies overrides to a resolved theme without validation cost', () => {
    const base = resolveTheme();
    const merged = mergeTheme(base, { shape: { buttonRadius: 6 } });
    expect(merged.shape.buttonRadius).toBe(6);
    expect(merged.shape.cardRadius).toBe(0);
    expect(mergeTheme(base, undefined)).toBe(base);
  });

  it('rejects invalid hex values', () => {
    expect(() => resolveTheme({ colors: { primary: 'blue' } })).toThrow();
  });

  it('computes WCAG contrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });

  it('flags low-contrast pairs and passes the default theme', () => {
    expect(checkThemeContrast(resolveTheme())).toEqual([]);
    const bad = resolveTheme({ colors: { text: '#cccccc' } });
    expect(checkThemeContrast(bad).length).toBeGreaterThan(0);
  });

  it('emits css variables', () => {
    expect(themeToCssVars(resolveTheme())['--p-button-radius']).toBe('0px');
  });
});
