import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import type { MapBlock as MapBlockType } from '@perch/content';
import { BlockHeading } from '../BlockHeading';

/** Google Maps embed plus the street address, side by side or stacked. */
export function MapBlock({ block }: { block: MapBlockType }) {
  const lines = block.address.split(/\r?\n/).filter(Boolean);
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    lines.join(', '),
  )}`;
  const sideBySide = block.layout === 'side-by-side';

  return (
    <Container maxWidth="lg">
      {block.title ? <BlockHeading id={`${block.id}-title`}>{block.title}</BlockHeading> : null}
      <Box
        data-reveal
        sx={{
          display: 'grid',
          gap: { xs: 3, md: 6 },
          gridTemplateColumns: { xs: '1fr', md: sideBySide ? '1fr 1fr' : '1fr' },
          alignItems: sideBySide ? 'start' : 'stretch',
        }}
      >
        <Box
          sx={{
            order: { xs: 2, md: 0 },
            position: 'relative',
            aspectRatio: { xs: '4 / 3', md: sideBySide ? '4 / 3' : '21 / 9' },
            minHeight: 260,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <iframe
            title={`Map showing ${lines.join(', ')}`}
            src={block.embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        </Box>
        <Box sx={{ order: { xs: 1, md: sideBySide ? 0 : 1 } }}>
          <Typography variant="h3" component="h3" sx={{ mb: 2 }}>
            Address
          </Typography>
          <Box
            component="address"
            sx={{ fontStyle: 'normal', fontSize: '1.125rem', lineHeight: 1.7 }}
          >
            {lines.map((l, i) => (
              <span key={i} style={{ display: 'block' }}>
                {l}
              </span>
            ))}
          </Box>
          <Link
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ display: 'inline-block', mt: 2, fontWeight: 600, textUnderlineOffset: '0.2em' }}
          >
            Get directions
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
        </Box>
      </Box>
    </Container>
  );
}
