import { createContext, useContext } from 'react';
import type { SiteContent } from '@perch/content';
import type { MotionTokens } from '@perch/theme';

export interface SiteContextValue {
  site: SiteContent;
  motion: MotionTokens;
  reducedMotion: boolean;
  /** Absolute or page-relative URL of the PHP handlers directory, ending with "/". */
  apiBase: string;
  /** Smooth-scrolls to a same-page hash href. Returns true if handled. */
  goTo: (href: string) => boolean;
  /** Id of the very first hero in the document, so only it renders the page <h1>. */
  firstHeroId?: string;
}

export const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside <SiteApp> (or the Storybook decorator).');
  return ctx;
}

/** Slug and title of the section a block is rendered in. */
export const SectionContext = createContext<{ slug: string; title: string } | null>(null);
export const useSection = () => useContext(SectionContext);
