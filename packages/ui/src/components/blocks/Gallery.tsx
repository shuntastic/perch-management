import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import IconButton from '@mui/material/IconButton';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import type { GalleryBlock } from '@perch/content';
import { useSite } from '../../context';
import { BlockHeading } from '../BlockHeading';
import { gsap } from '../../lib/gsap';

/**
 * Image slider / crossfader following the WAI-ARIA carousel pattern.
 * - Keyboard: arrow keys while focus is inside, plus buttons and dot navigation.
 * - Touch: horizontal swipe.
 * - Autoplay (opt-in) pauses on hover/focus, has a visible pause button, and never runs when the
 *   visitor prefers reduced motion.
 */
export function Gallery({ block }: { block: GalleryBlock }) {
  const { site, motion, reducedMotion } = useSite();
  const center = site.theme.layout?.centerContent === true;
  const centeredControls = site.theme.gallery?.controls === 'centered';
  const arrowSx = centeredControls ? plainControlSx : controlSx;
  const count = block.images.length;
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);

  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const prevIndex = useRef(0);
  const direction = useRef<1 | -1>(1);
  const swipeStart = useRef<number | null>(null);

  const canAutoplay = block.autoplay && !reducedMotion && count > 1;
  const playing = canAutoplay && !userPaused;
  const running = playing && !hovering && !focusWithin;

  const goTo = useCallback(
    (next: number, dir?: 1 | -1) => {
      const wrapped = (next + count) % count;
      direction.current = dir ?? (wrapped >= index ? 1 : -1);
      setIndex(wrapped);
    },
    [count, index],
  );
  const next = useCallback(() => goTo(index + 1, 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1, -1), [goTo, index]);

  // Transition between slides.
  useLayoutEffect(() => {
    const from = prevIndex.current;
    if (from === index) return;
    const a = slideRefs.current[from];
    const b = slideRefs.current[index];
    if (!a || !b) return;
    prevIndex.current = index;
    gsap.killTweensOf([a, b]);

    const duration = reducedMotion ? 0 : motion.duration.base * 1.25;
    const ease = motion.ease.standard;
    if (block.transition === 'fade') {
      gsap.set(b, { xPercent: 0, autoAlpha: 0 });
      gsap.to(b, { autoAlpha: 1, duration, ease });
      gsap.to(a, { autoAlpha: 0, duration, ease });
    } else {
      const dir = direction.current;
      gsap.set(b, { xPercent: dir * 100, autoAlpha: 1 });
      gsap.to(b, { xPercent: 0, duration, ease });
      gsap.to(a, {
        xPercent: -dir * 100,
        duration,
        ease,
        onComplete: () => {
          gsap.set(a, { autoAlpha: 0 });
        },
      });
    }
  }, [index, block.transition, reducedMotion, motion]);

  // Autoplay.
  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(next, block.intervalMs);
    return () => window.clearTimeout(t);
  }, [running, next, block.intervalMs, index]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prev();
    }
  };

  const labelId = `${block.id}-label`;
  const fullWidth = block.layout === 'full-width';

  const prevButton = (
    <IconButton onClick={prev} aria-label="Previous slide" sx={arrowSx}>
      <ArrowBackIcon />
    </IconButton>
  );
  const nextButton = (
    <IconButton onClick={next} aria-label="Next slide" sx={arrowSx}>
      <ArrowForwardIcon />
    </IconButton>
  );
  const pauseButton = canAutoplay ? (
    <IconButton
      onClick={() => setUserPaused((p) => !p)}
      aria-label={userPaused ? 'Start automatic slide show' : 'Pause automatic slide show'}
      sx={{
        ...arrowSx,
        // Off to the side of the centered group; wraps below it on small screens.
        ...(centeredControls && { position: { md: 'absolute' }, right: { md: 0 } }),
      }}
    >
      {userPaused ? <PlayArrowIcon /> : <PauseIcon />}
    </IconButton>
  ) : null;
  const dots = (
    <Box
      role="group"
      aria-label="Choose a slide"
      sx={{
        display: 'flex',
        gap: 0,
        ml: centeredControls ? undefined : 'auto',
        alignItems: 'center',
      }}
    >
      {block.images.map((_, i) => (
        <IconButton
          key={i}
          onClick={() => goTo(i)}
          aria-label={`Show slide ${i + 1}`}
          aria-current={i === index ? 'true' : undefined}
          // 44px hit area, small visual dot.
          sx={{ width: 33, height: 33, borderRadius: 0 }}
        >
          <Box
            aria-hidden
            sx={{
              width: 12,
              height: 12,
              bgcolor: i === index ? 'primary.main' : 'transparent',
              border: '2px solid',
              borderRadius: '50%',
              borderColor: 'primary.main',
            }}
          />
        </IconButton>
      ))}
    </Box>
  );

  const carousel = (
    <Box
      role="region"
      aria-roledescription="carousel"
      aria-label={block.title ?? 'Image gallery'}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setFocusWithin(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocusWithin(false);
      }}
      data-reveal
      sx={{ maxWidth: fullWidth ? 'none' : block.maxWidth, mx: 'auto', width: '100%' }}
    >
      <Box
        aria-live={playing ? 'off' : 'polite'}
        onPointerDown={(e) => {
          swipeStart.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (swipeStart.current === null) return;
          const dx = e.clientX - swipeStart.current;
          swipeStart.current = null;
          if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
        }}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
        sx={{
          position: 'relative',
          overflow: 'hidden',
          bgcolor: 'var(--p-scrim)',
          touchAction: 'pan-y',
          aspectRatio: fullWidth ? { xs: '4 / 3', md: '21 / 9' } : '16 / 9',
          maxHeight: fullWidth ? '85svh' : undefined,
          width: '100%',
        }}
      >
        {block.images.map((img, i) => (
          <Box
            key={`${img.url}-${i}`}
            ref={(el: HTMLDivElement | null) => {
              slideRefs.current[i] = el;
            }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            inert={i !== index}
            sx={{
              position: 'absolute',
              inset: 0,
              opacity: i === 0 ? 1 : 0,
              visibility: i === 0 ? 'visible' : 'hidden',
            }}
          >
            <Box
              component="img"
              src={img.url}
              alt={img.alt}
              width={img.width}
              height={img.height}
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              sx={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                userSelect: 'none',
              }}
            />
          </Box>
        ))}
      </Box>

      {count > 1 ? (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            mt: 1.5,
            flexWrap: 'wrap',
            position: 'relative',
            justifyContent: centeredControls ? 'center' : undefined,
          }}
        >
          {/* DOM order matches the visual order, so keyboard focus moves the way the eye does. */}
          {centeredControls ? (
            <>
              {prevButton}
              {dots}
              {nextButton}
              {pauseButton}
            </>
          ) : (
            <>
              {prevButton}
              {nextButton}
              {pauseButton}
              {dots}
            </>
          )}
        </Box>
      ) : null}
    </Box>
  );

  return (
    <Box>
      {block.title ? (
        <Container maxWidth="lg">
          {/* Lines the title up with a contained gallery that is narrower than the page column. */}
          <Box
            sx={{
              maxWidth: center && !fullWidth ? block.maxWidth : undefined,
              mx: center ? 'auto' : undefined,
            }}
          >
            <BlockHeading id={labelId}>{block.title}</BlockHeading>
          </Box>
        </Container>
      ) : null}
      {fullWidth ? carousel : <Container maxWidth="lg">{carousel}</Container>}
    </Box>
  );
}

const controlSx = {
  width: 48,
  height: 48,
  borderRadius: 'var(--p-button-radius)',
  border: '2px solid',
  borderColor: 'primary.main',
  color: 'primary.main',
  '&:hover': { bgcolor: 'primary.main', color: 'primary.contrastText' },
} as const;

/** Borderless variant used with centered controls. */
const plainControlSx = {
  width: 48,
  height: 48,
  borderRadius: 'var(--p-button-radius)',
  color: 'primary.main',
  '&:hover': { bgcolor: 'color-mix(in srgb, currentColor 10%, transparent)' },
} as const;
