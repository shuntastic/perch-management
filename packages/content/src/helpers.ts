import type { Block, SiteContent } from './schema.ts';

export function menuSections(site: SiteContent) {
  return site.sections.filter((s) => s.showInMenu);
}

/** All blocks of a given type across a site, useful for build-time asset discovery. */
export function blocksOfType<T extends Block['type']>(
  site: SiteContent,
  type: T,
): Array<Extract<Block, { type: T }>> {
  return site.sections
    .flatMap((s) => s.blocks)
    .filter((b): b is Extract<Block, { type: T }> => b.type === type);
}

/** Returns an error message for each duplicate section slug or block id, empty if none. */
export function findDuplicateIds(site: SiteContent): string[] {
  const problems: string[] = [];
  const slugs = new Set<string>();
  const ids = new Set<string>();
  for (const s of site.sections) {
    if (slugs.has(s.slug)) problems.push(`Duplicate section slug "${s.slug}"`);
    slugs.add(s.slug);
    for (const b of s.blocks) {
      if (ids.has(b.id)) problems.push(`Duplicate block id "${b.id}"`);
      ids.add(b.id);
    }
  }
  return problems;
}
