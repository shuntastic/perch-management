import type { MotionTokens } from '@perch/theme';
import { gsap } from './gsap';

/** While true, scroll-spy must not rewrite the URL (a programmatic scroll is in flight). */
let programmaticScroll = false;
export const isProgrammaticScroll = (): boolean => programmaticScroll;

export function headerHeight(): number {
  const el = document.getElementById('site-header');
  return el ? el.getBoundingClientRect().height : 0;
}

export function sectionElement(slug: string): HTMLElement | null {
  const el = document.getElementById(slug);
  return el instanceof HTMLElement ? el : null;
}

export interface ScrollOptions {
  reducedMotion: boolean;
  motion: MotionTokens;
  /** Push a history entry for the hash (default). Pass false for back/forward and initial load. */
  pushHash?: boolean;
  /** Skip the animation, e.g. on first load. */
  instant?: boolean;
}

/** Scrolls to a section, keeps the URL hash in sync and moves focus for keyboard/AT users. */
export function scrollToSection(slug: string, opts: ScrollOptions): boolean {
  const el = sectionElement(slug);
  if (!el) return false;

  const targetY = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerHeight());
  const finish = () => {
    programmaticScroll = false;
    el.focus({ preventScroll: true });
  };

  if (opts.pushHash !== false && window.location.hash !== `#${slug}`) {
    history.pushState(null, '', `#${slug}`);
  }

  if (opts.reducedMotion || opts.instant) {
    window.scrollTo({ top: targetY, behavior: 'auto' });
    el.focus({ preventScroll: true });
    return true;
  }

  programmaticScroll = true;
  gsap.to(window, {
    scrollTo: { y: targetY, autoKill: true },
    duration: opts.motion.duration.slow,
    ease: opts.motion.ease.standard,
    onComplete: finish,
    onInterrupt: () => {
      programmaticScroll = false;
    },
  });
  return true;
}

/** Slug from a same-page hash href like "#about", otherwise null. */
export function slugFromHref(href: string): string | null {
  if (!href.startsWith('#') || href.length < 2) return null;
  try {
    return decodeURIComponent(href.slice(1));
  } catch {
    return null;
  }
}
