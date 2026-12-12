import { useEffect, useLayoutEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Modal from '@mui/material/Modal';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { useSite } from '../context';
import { gsap } from '../lib/gsap';
import { slugFromHref } from '../lib/navigation';
import { Brand, MENU_ID } from './Header';

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * Full-screen navigation. A real modal dialog: focus is trapped, Escape closes it, focus returns
 * to the Menu button, and the page behind is inert. Entrance and exit are GSAP timelines.
 */
export function MenuOverlay({ open, onClose }: Props) {
  const { site, goTo, motion, reducedMotion } = useSite();
  const panel = useRef<HTMLDivElement>(null);
  const pendingHref = useRef<string | null>(null);

  const items = site.sections.filter((s) => s.showInMenu);

  useLayoutEffect(() => {
    if (!open || !panel.current || reducedMotion) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: motion.ease.enter } });
      tl.fromTo(
        panel.current,
        { clipPath: 'inset(0 0 100% 0)' },
        { clipPath: 'inset(0 0 0% 0)', duration: motion.duration.slow, ease: motion.ease.standard },
      )
        .from('[data-menu-bar]', { autoAlpha: 0, duration: motion.duration.base }, '-=0.4')
        .from(
          '[data-menu-item]',
          {
            y: motion.distance * 1.5,
            autoAlpha: 0,
            duration: motion.duration.slow,
            stagger: motion.stagger,
          },
          '-=0.45',
        );
    }, panel);
    return () => ctx.revert();
  }, [open, motion, reducedMotion]);

  // After the dialog has gone, follow the link the visitor picked.
  useEffect(() => {
    if (open || !pendingHref.current) return;
    const href = pendingHref.current;
    pendingHref.current = null;
    // Let the modal release scroll lock and restore focus first.
    const t = window.setTimeout(() => goTo(href), 60);
    return () => window.clearTimeout(t);
  }, [open, goTo]);

  const close = (href?: string) => {
    if (href) pendingHref.current = href;
    if (!panel.current || reducedMotion) {
      onClose();
      return;
    }
    gsap.to(panel.current, {
      clipPath: 'inset(0 0 100% 0)',
      duration: motion.duration.base,
      ease: motion.ease.exit,
      onComplete: onClose,
    });
  };

  return (
    <Modal
      open={open}
      onClose={() => close()}
      aria-labelledby="site-menu-title"
      slotProps={{ backdrop: { sx: { display: 'none' } } }}
    >
      <Box
        ref={panel}
        id={MENU_ID}
        sx={{
          position: 'fixed',
          inset: 0,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          display: 'flex',
          flexDirection: 'column',
          outline: 'none',
          overflowY: 'auto',
        }}
      >
        <Box
          data-menu-bar
          sx={{
            height: 'var(--p-header-h)',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: { xs: 2, md: 5 },
          }}
        >
          <Brand site={site} />
          <Button
            color="inherit"
            variant="outlined"
            onClick={() => close()}
            startIcon={<CloseIcon />}
            sx={{
              borderColor: 'currentColor',
              borderWidth: 2,
              py: 0.75,
              px: 2,
              minHeight: 48,
              '&:hover': { borderWidth: 2, bgcolor: 'rgba(255,255,255,0.12)' },
            }}
          >
            Close
          </Button>
        </Box>

        <Box
          component="nav"
          aria-label="Primary"
          sx={{ flex: 1, display: 'flex', alignItems: 'center', px: { xs: 3, md: 10 }, py: 6 }}
        >
          <Typography
            id="site-menu-title"
            component="h2"
            sx={{
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
            }}
          >
            Site menu
          </Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, width: '100%' }}>
            {items.map((s, i) => (
              <Box component="li" key={s.id} data-menu-item sx={{ overflow: 'hidden' }}>
                <Link
                  href={`#${s.slug}`}
                  color="inherit"
                  underline="none"
                  onClick={(e) => {
                    const href = `#${s.slug}`;
                    if (slugFromHref(href)) {
                      e.preventDefault();
                      close(href);
                    }
                  }}
                  sx={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 2,
                    py: { xs: 1, md: 1.5 },
                    fontFamily: 'var(--p-font-heading)',
                    fontWeight: 700,
                    fontSize: 'clamp(2.25rem, 7vw + 0.5rem, 6rem)',
                    lineHeight: 1.05,
                    letterSpacing: '-0.02em',
                    transition:
                      'transform var(--p-motion-base) ease, opacity var(--p-motion-base) ease',
                    opacity: 0.92,
                    '&:hover, &:focus-visible': { opacity: 1, transform: 'translateX(0.75rem)' },
                    '@media (prefers-reduced-motion: reduce)': {
                      transition: 'none',
                      '&:hover, &:focus-visible': { transform: 'none' },
                    },
                    '&:focus-visible': { outline: '3px solid currentColor', outlineOffset: 6 },
                  }}
                >
                  <Box
                    component="span"
                    aria-hidden
                    sx={{
                      fontSize: '0.9rem',
                      fontWeight: 500,
                      fontFamily: 'var(--p-font-body)',
                      opacity: 0.7,
                      minWidth: '2ch',
                    }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </Box>
                  {s.menuLabel}
                </Link>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Modal>
  );
}
