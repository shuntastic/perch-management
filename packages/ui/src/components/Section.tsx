import Box from '@mui/material/Box';
import type { Block, Section as SectionType } from '@perch/content';
import { SectionContext } from '../context';
import { BlockRenderer } from './blocks/BlockRenderer';

type Group = { kind: 'hero'; block: Block } | { kind: 'band'; blocks: Block[] };

/** Heroes render full-bleed; consecutive other blocks share one padded content band. */
function group(blocks: Block[]): Group[] {
  const out: Group[] = [];
  for (const block of blocks) {
    if (block.type === 'hero') {
      out.push({ kind: 'hero', block });
    } else {
      const last = out[out.length - 1];
      if (last && last.kind === 'band') last.blocks.push(block);
      else out.push({ kind: 'band', blocks: [block] });
    }
  }
  return out;
}

/** One band of the single-page site. Its slug is the anchor id used in shareable links. */
export function Section({ section, tone }: { section: SectionType; tone: 'plain' | 'tinted' }) {
  return (
    <SectionContext.Provider value={{ slug: section.slug, title: section.title }}>
      <Box
        component="section"
        id={section.slug}
        aria-label={section.title}
        tabIndex={-1}
        data-section={section.slug}
        sx={{
          scrollMarginTop: 'var(--p-header-h)',
          outline: 'none',
          bgcolor: tone === 'tinted' ? 'background.paper' : 'background.default',
        }}
      >
        {group(section.blocks).map((g, i) =>
          g.kind === 'hero' ? (
            <BlockRenderer key={g.block.id} block={g.block} />
          ) : (
            <Box
              key={`band-${i}`}
              sx={{
                py: { xs: 9, md: 15 },
                display: 'grid',
                gap: { xs: 9, md: 14 },
              }}
            >
              {g.blocks.map((b) => (
                <BlockRenderer key={b.id} block={b} />
              ))}
            </Box>
          ),
        )}
      </Box>
    </SectionContext.Provider>
  );
}
