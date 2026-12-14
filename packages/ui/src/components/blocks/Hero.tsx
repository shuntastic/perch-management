import { useLayoutEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import type { HeroBlock, HeroPositionX, HeroPositionY } from '@perch/content';
import { useSite } from '../../context';
import { gsap, ScrollTrigger } from '../../lib/gsap';
import { slugFromHref } from '../../lib/navigation';

const CLEAR_OF_HEADER = 'calc(var(--p-header-h) + 2rem)';

/** Vertical placement of the text block and the bottom padding that goes with it. */
const POSITION_Y: Record<
  HeroPositionY,
  { alignItems: 'flex-start' | 'center' | 'flex-end'; pb: string | { xs: number; md: number } }
> = {
  top: { alignItems: 'flex-start', pb: { xs: 6, md: 10 } },
  // Equal padding above and below keeps the block optically centered in the viewport.
  center: { alignItems: 'center', pb: CLEAR_OF_HEADER },
  bottom: { alignItems: 'flex-end', pb: { xs: 10, md: 16 } },
};
/** Horizontal placement of the (max-width) text block inside the full-width container. */
const POSITION_X: Record<HeroPositionX, { ml: string | number; mr: string | number }> = {
  left: { ml: 0, mr: 'auto' },
  center: { ml: 'auto', mr: 'auto' },
  right: { ml: 'auto', mr: 0 },
};

/**
 * The scrim darkens the side of the image the text sits on, so text stays legible whatever the
 * photograph. Same strengths as before; only the direction follows the position.
 */
const SCRIM: Record<HeroPositionY, string> = {
  bottom:
    'linear-gradient(to top, color-mix(in srgb, var(--p-scrim) 78%, transparent) 0%, ' +
    'color-mix(in srgb, var(--p-scrim) 35%, transparent) 55%, ' +
    'color-mix(in srgb, var(--p-scrim) 45%, transparent) 100%)',
  top:
    'linear-gradient(to bottom, color-mix(in srgb, var(--p-scrim) 78%, transparent) 0%, ' +
    'color-mix(in srgb, var(--p-scrim) 35%, transparent) 55%, ' +
    'color-mix(in srgb, var(--p-scrim) 45%, transparent) 100%)',
  center:
    'linear-gradient(to bottom, color-mix(in srgb, var(--p-scrim) 55%, transparent) 0%, ' +
    'color-mix(in srgb, var(--p-scrim) 68%, transparent) 50%, ' +
    'color-mix(in srgb, var(--p-scrim) 55%, transparent) 100%)',
};

/**
 * Full-browser-height header image with an optional title, text and call to action.
 * Motion: slow settle of the image on load, parallax while scrolling, and a fade as the next
 * section arrives. All disabled when the visitor prefers reduced motion.
 */
export function Hero({ block }: { block: HeroBlock }) {
  const { goTo, motion, reducedMotion, firstHeroId } = useSite();
  const root = useRef<HTMLDivElement>(null);
  const isFirst = firstHeroId === block.id;

  useLayoutEffect(() => {
    if (reducedMotion || !root.current) return;
    const ctx = gsap.context(() => {
      const img = root.current!.querySelector('[data-hero-img]');
      const content = root.current!.querySelectorAll('[data-hero-in]');

      gsap.fromTo(
        img,
        { scale: 1.12 },
        { scale: 1, duration: motion.duration.slow * 1.8, ease: motion.ease.enter },
      );
      gsap.from(content, {
        y: motion.distance,
        autoAlpha: 0,
        duration: motion.duration.slow,
        ease: motion.ease.enter,
        stagger: motion.stagger * 1.5,
        delay: 0.25,
      });

      // Parallax drift and fade while the hero scrolls out.
      gsap.to(img, {
        yPercent: 14,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
      });
      gsap.to('[data-hero-content]', {
        autoAlpha: 0,
        y: -motion.distance,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: '70% top', scrub: true },
      });
    }, root);
    return () => ctx.revert();
  }, [reducedMotion, motion]);

  // Refresh triggers once the image has its size, as it changes the document height.
  useLayoutEffect(() => {
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 300);
    return () => window.clearTimeout(t);
  }, []);

  const HeadingTag = isFirst ? 'h1' : 'h2';
  const cta = block.cta;
  const ctaIsHash = cta ? slugFromHref(cta.href) !== null : false;
  const placeY = POSITION_Y[block.positionY];
  const placeBlock = POSITION_X[block.positionX];
  // The text lines are aligned independently of where the block sits; short paragraphs inside the
  // block follow the same side so their edge lines up with the title.
  const placeText = POSITION_X[block.textAlign];

  return (
    <Box
      ref={root}
      sx={{
        position: 'relative',
        minHeight: 'var(--p-section-min-h, 100svh)',
        display: 'flex',
        alignItems: placeY.alignItems,
        overflow: 'hidden',
        bgcolor: 'var(--p-scrim)',
        color: 'var(--p-on-image)',
      }}
    >
      <Box
        component="img"
        data-hero-img
        src={block.image.url}
        alt={block.image.alt}
        width={block.image.width}
        height={block.image.height}
        decoding="async"
        // The first hero is the LCP element; later ones can wait.
        fetchPriority={isFirst ? 'high' : 'auto'}
        loading={isFirst ? 'eager' : 'lazy'}
        sx={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          willChange: 'transform',
        }}
      />
      {/* Scrim: guarantees legible text regardless of the photograph. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: SCRIM[block.positionY],
        }}
      />
      <Container
        maxWidth="lg"
        data-hero-content
        sx={{
          position: 'relative',
          pb: placeY.pb,
          pt: CLEAR_OF_HEADER,
        }}
      >
        <Box sx={{ maxWidth: 820, ...placeBlock, textAlign: block.textAlign }}>
          {block.title ? (
            <Typography
              variant="h1"
              component={HeadingTag}
              data-hero-in
              sx={{ color: 'inherit', textWrap: 'balance' }}
            >
              {block.title}
            </Typography>
          ) : null}
          {block.text ? (
            <Typography
              data-hero-in
              variant="h5"
              component="p"
              sx={{
                mt: 3,
                fontWeight: 400,
                lineHeight: 1.5,
                color: 'inherit',
                maxWidth: '40rem',
                ...placeText,
              }}
            >
              {block.text}
            </Typography>
          ) : null}
          {cta ? (
            <Box data-hero-in sx={{ mt: 5 }}>
              <Button
                href={cta.href}
                size="large"
                variant={cta.variant}
                color={cta.variant === 'contained' ? 'secondary' : 'inherit'}
                target={cta.newTab ? '_blank' : undefined}
                rel={cta.newTab ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (ctaIsHash && goTo(cta.href)) e.preventDefault();
                }}
                sx={
                  cta.variant === 'outlined'
                    ? { borderColor: 'currentColor', borderWidth: 2, '&:hover': { borderWidth: 2 } }
                    : undefined
                }
              >
                {cta.label}
                {cta.newTab ? <span className="sr-only"> (opens in a new tab)</span> : null}
              </Button>
            </Box>
          ) : null}
        </Box>
      </Container>
    </Box>
  );
}
