import type { ThemeConfig } from './schema.ts';

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function parseHex(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.x contrast ratio, between 1 and 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export interface ContrastIssue {
  pair: string;
  ratio: number;
  required: number;
}

/** Checks the color pairs the components rely on against WCAG 2.2 AA. */
export function checkThemeContrast(theme: ThemeConfig): ContrastIssue[] {
  const c = theme.colors;
  const pairs: Array<[string, string, string, number]> = [
    ['text on background', c.text, c.background, 4.5],
    ['text on surface', c.text, c.surface, 4.5],
    ['muted text on background', c.textMuted, c.background, 4.5],
    ['muted text on surface', c.textMuted, c.surface, 4.5],
    ['onPrimary on primary', c.onPrimary, c.primary, 4.5],
    ['onSecondary on secondary', c.onSecondary, c.secondary, 4.5],
    ['primary on background (links)', c.primary, c.background, 4.5],
    ['border on background (UI boundary, WCAG 1.4.11)', c.border, c.background, 3],
  ];
  const issues: ContrastIssue[] = [];
  for (const [pair, fg, bg, required] of pairs) {
    const ratio = contrastRatio(fg, bg);
    if (ratio < required) issues.push({ pair, ratio: Math.round(ratio * 100) / 100, required });
  }
  return issues;
}
