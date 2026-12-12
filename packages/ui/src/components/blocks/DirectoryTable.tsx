import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import type { DirectoryTableBlock } from '@perch/content';
import { BlockHeading } from '../BlockHeading';
import { cellLink } from '../../lib/linkify';

/**
 * Semantic, accessible table. On narrow screens each row becomes a labelled card so no
 * horizontal scrolling is needed.
 */
export function DirectoryTable({ block }: { block: DirectoryTableBlock }) {
  const captionId = `${block.id}-caption`;
  return (
    <Container maxWidth="lg">
      {block.title ? <BlockHeading id={captionId}>{block.title}</BlockHeading> : null}
      <Box
        component="table"
        aria-labelledby={block.title ? captionId : undefined}
        data-reveal
        sx={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: '1rem',
          'th, td': { textAlign: 'left', verticalAlign: 'top', py: 2, px: 2 },
          thead: {
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            th: { fontWeight: 600, letterSpacing: '0.02em' },
          },
          'tbody tr': { borderBottom: '1px solid', borderColor: 'divider' },
          'tbody tr:nth-of-type(even)': { bgcolor: 'action.hover' },
          'tbody th': { fontWeight: 600 },
          a: { color: 'primary.main', textUnderlineOffset: '0.2em' },
          // Stacked cards below the md breakpoint.
          '@media (max-width: 899.95px)': {
            thead: {
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
            },
            'tbody, tr, th, td': { display: 'block' },
            'tbody tr': {
              mb: 2,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
            },
            'tbody tr:nth-of-type(even)': { bgcolor: 'background.paper' },
            'th, td': { px: 2, py: 1, textAlign: 'left' },
            'td[data-label]::before': {
              content: 'attr(data-label)',
              display: 'block',
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: 'text.secondary',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            },
          },
        }}
      >
        <thead>
          <tr>
            {block.columns.map((c, i) => (
              <th key={i} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => {
                const label = block.columns[ci] ?? '';
                const link = cellLink(cell);
                const content = link ? (
                  <Link
                    href={link.href}
                    {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {cell}
                    {link.external ? <span className="sr-only"> (opens in a new tab)</span> : null}
                  </Link>
                ) : (
                  cell
                );
                // The first column acts as the row header.
                return ci === 0 ? (
                  <th key={ci} scope="row" data-label={label}>
                    {content}
                  </th>
                ) : (
                  <td key={ci} data-label={label}>
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Box>
    </Container>
  );
}
