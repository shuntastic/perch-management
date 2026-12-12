import type { ThemeConfig, ThemeInput } from './schema.ts';

type Plain = Record<string, unknown>;

function isPlain(v: unknown): v is Plain {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function deepMerge(base: Plain, override: Plain): Plain {
  const out: Plain = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined || value === null) continue;
    const existing = out[key];
    // Always recurse into objects so nested null/undefined values are dropped too.
    out[key] = isPlain(value) ? deepMerge(isPlain(existing) ? existing : {}, value) : value;
  }
  return out;
}

/**
 * Applies a code-level override to an already-resolved theme. Pure and dependency-free so it is
 * safe to ship in the browser bundle (the schema, and zod, are not imported at runtime).
 */
export function mergeTheme(base: ThemeConfig, override?: ThemeInput | null): ThemeConfig {
  if (!override) return base;
  return deepMerge(base as unknown as Plain, override as Plain) as unknown as ThemeConfig;
}
