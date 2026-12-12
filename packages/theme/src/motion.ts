import type { MotionPreset } from './schema.ts';

export interface MotionTokens {
  /** Seconds. */
  duration: { fast: number; base: number; slow: number };
  /** GSAP ease strings. */
  ease: { enter: string; exit: string; standard: string };
  /** Seconds between staggered children. */
  stagger: number;
  /** Pixels a revealed element travels. */
  distance: number;
}

const presets: Record<MotionPreset, MotionTokens> = {
  calm: {
    duration: { fast: 0.35, base: 0.8, slow: 1.3 },
    ease: { enter: 'power3.out', exit: 'power2.in', standard: 'power2.inOut' },
    stagger: 0.09,
    distance: 36,
  },
  standard: {
    duration: { fast: 0.25, base: 0.55, slow: 0.9 },
    ease: { enter: 'power2.out', exit: 'power2.in', standard: 'power2.inOut' },
    stagger: 0.06,
    distance: 28,
  },
  snappy: {
    duration: { fast: 0.18, base: 0.38, slow: 0.6 },
    ease: { enter: 'power2.out', exit: 'power1.in', standard: 'power1.inOut' },
    stagger: 0.04,
    distance: 20,
  },
};

export function motionTokens(preset: MotionPreset): MotionTokens {
  return presets[preset];
}
