import { extractMapEmbedUrl } from './api/build-export/lib/mapper';

type Json = Record<string, any>;

/**
 * Editor-facing validation for section content. Returns human-readable problems
 * so they can be shown in the admin panel instead of failing later at build time.
 */
export function validateSectionBlocks(blocks: Json[] | undefined | null): string[] {
  const problems: string[] = [];
  (blocks || []).forEach((b, i) => {
    const where = `Block ${i + 1}`;
    switch (b.__component) {
      case 'blocks.directory-table': {
        const colCount = (b.columns || []).length;
        (b.rows || []).forEach((r: Json, ri: number) => {
          const cells = (r.cells || []).length;
          if (cells !== colCount) {
            problems.push(
              `${where} (Directory table): row ${ri + 1} has ${cells} cells but there are ${colCount} columns.`,
            );
          }
        });
        break;
      }
      case 'blocks.map':
        if (b.embed && !extractMapEmbedUrl(b.embed)) {
          problems.push(
            `${where} (Map): the embed must be a https://www.google.com/maps/embed URL or the iframe code from Google Maps.`,
          );
        }
        break;
      case 'blocks.protected-links':
        (b.links || []).forEach((l: Json, li: number) => {
          if (l.type === 'url' && !/^https:\/\//i.test(l.url || '')) {
            problems.push(`${where} (Protected docs): link ${li + 1} needs a URL starting with https://`);
          }
          if (l.type === 'file' && !l.file) {
            problems.push(`${where} (Protected docs): link ${li + 1} is a file link but has no file.`);
          }
        });
        break;
      case 'blocks.hero':
        if (b.cta && b.cta.href && !/^(https?:\/\/|#|mailto:|tel:)/i.test(b.cta.href)) {
          problems.push(`${where} (Hero): button link must start with https://, #, mailto: or tel:`);
        }
        break;
    }
  });
  return problems;
}
