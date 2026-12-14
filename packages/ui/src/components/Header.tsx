import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import MenuIcon from '@mui/icons-material/Menu';
import type { SiteContent } from '@perch/content';
import { useSite } from '../context';

export const MENU_ID = 'site-menu';
/** MUI's default icon size (1.5rem) enlarged by 30%, for the icon-only menu button. */
const MENU_ICON_SIZE = '1.95rem';
/** Scroll distance, in px, still counted as "at the top of the page". */
const AT_TOP_PX = 8;

/** Brand mark: the logo image, or the site name as text when there is no logo. */
export function Brand({ site, height }: { site: SiteContent; height?: number }) {
  const { goTo } = useSite();
  // The menu overlay draws the same bar, so both read the theme value and the logo never jumps.
  const logoHeight = height ?? site.theme.header?.logoHeight ?? 40;
  const first = site.sections[0];
  return (
    <Link
      href={first ? `#${first.slug}` : '#'}
      onClick={(e) => {
        if (first && goTo(`#${first.slug}`)) e.preventDefault();
      }}
      underline="none"
      color="inherit"
      sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 48 }}
    >
      {site.logo ? (
        <Box
          component="img"
          src={site.logo.url}
          alt={site.logo.alt || site.name}
          // Intrinsic size gives the browser the aspect ratio up front (no layout shift) and is the
          // fallback size for SVGs that declare neither width/height nor a viewBox.
          width={site.logo.width}
          height={site.logo.height}
          decoding="async"
          sx={{
            height: logoHeight,
            width: 'auto',
            maxWidth: { xs: 180, md: 260 },
            display: 'block',
            // Vector or raster, a very wide logo is scaled down inside the box, never stretched.
            objectFit: 'contain',
            objectPosition: 'left center',
          }}
        />
      ) : (
        <Box
          component="span"
          sx={{
            fontFamily: 'var(--p-font-heading)',
            fontWeight: 700,
            fontSize: '1.25rem',
            letterSpacing: '-0.01em',
          }}
        >
          {site.name}
        </Box>
      )}
    </Link>
  );
}

/**
 * Fixed header: logo top-left, menu button top-right. Transparent over a hero image, otherwise
 * the primary color. Logos should be designed for dark backgrounds (light or white artwork).
 */
export function Header({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  const { site } = useSite();
  const headerStyle = site.theme.header.style;
  const iconOnly = site.theme.header.menuButton === 'icon';
  const whiteOnScroll = headerStyle === 'transparent-then-white';
  const [overHero, setOverHero] = useState(headerStyle !== 'solid');

  useEffect(() => {
    if (headerStyle === 'solid') {
      setOverHero(false);
      return;
    }
    if (whiteOnScroll) {
      // No background at the very top of the page; white as soon as the visitor scrolls.
      const update = () => setOverHero(window.scrollY <= AT_TOP_PX);
      update();
      window.addEventListener('scroll', update, { passive: true });
      return () => window.removeEventListener('scroll', update);
    }
    const heroSections = Array.from(
      document.querySelectorAll<HTMLElement>('[data-section]'),
    ).filter((s) => s.querySelector('[data-hero-img]') !== null);
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = document.getElementById('site-header')?.getBoundingClientRect().height ?? 0;
      const over = heroSections.some((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= 1 && r.bottom > h;
      });
      setOverHero(over);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [headerStyle, whiteOnScroll]);

  const transparent = overHero;

  return (
    <Box
      component="header"
      id="site-header"
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 'var(--p-header-h)',
        zIndex: 1100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: { xs: 2, md: 5 },
        color: transparent
          ? 'var(--p-on-image)'
          : whiteOnScroll
            ? 'text.primary'
            : 'primary.contrastText',
        bgcolor: transparent ? 'transparent' : whiteOnScroll ? '#fff' : 'primary.main',
        backgroundImage:
          transparent && !whiteOnScroll
            ? 'linear-gradient(to bottom, color-mix(in srgb, var(--p-scrim) 55%, transparent), transparent)'
            : 'none',
        transition: 'background-color var(--p-motion-base) ease, color var(--p-motion-base) ease',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        // Hidden behind the menu overlay, which draws its own identical bar.
        visibility: menuOpen ? 'hidden' : 'visible',
      }}
    >
      <Brand site={site} />
      {iconOnly ? (
        <IconButton
          onClick={onOpenMenu}
          color="inherit"
          aria-label="Menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-controls={MENU_ID}
          sx={{ width: 48, height: 48, mr: -1, '&:hover': { bgcolor: 'transparent' } }}
        >
          <MenuIcon sx={{ fontSize: MENU_ICON_SIZE }} />
        </IconButton>
      ) : (
        <Button
          onClick={onOpenMenu}
          color="inherit"
          variant="outlined"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-controls={MENU_ID}
          startIcon={<MenuIcon />}
          sx={{
            borderColor: 'currentColor',
            borderWidth: 2,
            py: 0.75,
            px: 2,
            minHeight: 48,
            '&:hover': { borderWidth: 2, bgcolor: 'rgba(255,255,255,0.12)' },
          }}
        >
          Menu
        </Button>
      )}
    </Box>
  );
}
