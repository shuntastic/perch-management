import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import type { RichTextBlock } from '@perch/content';
import { useSite } from '../../context';

/**
 * Formatted text in one or two columns. The HTML was sanitized at build time
 * (tools/fetch-content) from the CMS rich text field.
 */
export function RichText({ block }: { block: RichTextBlock }) {
  const two = block.columns === 'two';
  const { site } = useSite();
  const center = site.theme.layout?.centerContent === true;
  return (
    <Container maxWidth="lg">
      <Box
        data-reveal
        dangerouslySetInnerHTML={{ __html: block.html }}
        sx={{
          maxWidth: two ? 'none' : '46rem',
          // Centers the column on the page; the text inside stays left-aligned.
          mx: center ? 'auto' : undefined,
          fontSize: '1.0625rem',
          lineHeight: 1.75,
          columnGap: { md: 6 },
          columnCount: { xs: 1, md: two ? 2 : 1 },
          '& > :first-child': { mt: 0 },
          '& > :last-child': { mb: 0 },
          '& p': { mt: 0, mb: '1.25em' },
          '& h2, & h3, & h4, & h5, & h6': {
            fontFamily: 'var(--p-font-heading)',
            lineHeight: 1.15,
            mt: '1.6em',
            mb: '0.6em',
            breakAfter: 'avoid',
            breakInside: 'avoid',
          },
          '& h2': { fontSize: 'clamp(1.75rem, 2vw + 1rem, 2.5rem)', mt: 0 },
          '& h3': { fontSize: '1.5rem' },
          '& h4': { fontSize: '1.25rem' },
          '& ul, & ol': { pl: '1.4em', mb: '1.25em' },
          '& li': { mb: '0.4em' },
          '& a': {
            color: 'primary.main',
            textUnderlineOffset: '0.2em',
            textDecorationThickness: '0.08em',
          },
          '& a:hover': { textDecorationThickness: '0.16em' },
          '& blockquote': {
            m: '0 0 1.25em',
            pl: 3,
            borderLeft: '4px solid',
            borderColor: 'secondary.main',
            color: 'text.secondary',
            breakInside: 'avoid',
          },
          '& img': { maxWidth: '100%', height: 'auto', display: 'block' },
          '& figure': { m: '0 0 1.25em', breakInside: 'avoid' },
          '& pre': { overflowX: 'auto', p: 2, bgcolor: 'background.paper', breakInside: 'avoid' },
          '& code': { fontSize: '0.92em' },
        }}
      />
    </Container>
  );
}
