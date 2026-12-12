import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useSite } from '../context';
import { slugFromHref } from '../lib/navigation';

export function Footer() {
  const { site, goTo } = useSite();
  const items = site.sections.filter((s) => s.showInMenu);
  return (
    <Box
      component="footer"
      sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', py: { xs: 6, md: 8 } }}
    >
      <Container
        maxWidth="lg"
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          gap: 4,
          justifyContent: 'space-between',
        }}
      >
        <Box>
          <Typography variant="h6" component="p" sx={{ color: 'inherit', mb: 1 }}>
            {site.name}
          </Typography>
          {site.footerText ? (
            <Typography variant="body2" sx={{ color: 'inherit', opacity: 0.85, maxWidth: '32rem' }}>
              {site.footerText}
            </Typography>
          ) : null}
        </Box>
        <Box component="nav" aria-label="Footer">
          <Box
            component="ul"
            sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 3 }}
          >
            {items.map((s) => (
              <li key={s.id}>
                <Link
                  href={`#${s.slug}`}
                  color="inherit"
                  underline="hover"
                  onClick={(e) => {
                    if (slugFromHref(`#${s.slug}`) && goTo(`#${s.slug}`)) e.preventDefault();
                  }}
                  sx={{ display: 'inline-block', py: 1.25 }}
                >
                  {s.menuLabel}
                </Link>
              </li>
            ))}
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
