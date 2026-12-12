import { ThemeSchema, type ThemeConfig, type ThemeInput } from './schema.ts';
import { deepMerge } from './merge.ts';

/**
 * Resolves the final theme with validation: schema defaults < CMS theme < per-site code override.
 * Null/undefined values from the CMS never erase a default. Build-time / Node use.
 */
export function resolveTheme(cms?: ThemeInput | null, override?: ThemeInput | null): ThemeConfig {
  // Merging into {} first strips null/undefined from the CMS values so defaults apply.
  const cleanCms = deepMerge({}, (cms ?? {}) as Record<string, unknown>);
  const merged = deepMerge(cleanCms, (override ?? {}) as Record<string, unknown>);
  return ThemeSchema.parse(merged);
}
