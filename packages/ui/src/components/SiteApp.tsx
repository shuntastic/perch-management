import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import type { SiteContent } from '@perch/content';
import {
  buildMuiTheme,
  mergeTheme,
  motionTokens,
  type ThemeConfig,
  type ThemeInput,
} from '@perch/theme';
import { SiteContext, type SiteContextValue } from '../context';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { gsap, ScrollTrigger } from '../lib/gsap';
import {
  isProgrammaticScroll,
  scrollToSection,
  sectionElement,
  slugFromHref,
} from '../lib/navigation';
import { Footer } from './Footer';
import { Header } from './Header';
import { SiteGlobalStyles } from './GlobalStyles';
import { MenuOverlay } from './MenuOverlay';
import { Section } from './Section';

export interface SiteAppProps {
  content: SiteContent;
  /** Code-level theme tweaks applied over the CMS theme. */
  themeOverride?: ThemeInput;
  /** Where the PHP handlers live, relative to the page. Defaults to "./api/". */
  apiBase?: string;
}

export function SiteApp({ content, themeOverride, apiBase = './api/' }: SiteAppProps) {
  const reducedMotion = useReducedMotion();
  const themeConfig: ThemeConfig = useMemo(
    () => mergeTheme(content.theme as ThemeConfig, themeOverride),
    [content.theme, themeOverride],
  );
  const muiTheme = useMemo(() => buildMuiTheme(themeConfig), [themeConfig]);
  const motion = useMemo(() => motionTokens(themeConfig.motion.preset), [themeConfig]);

  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const goTo = useCallback(
    (href: string): boolean => {
      const slug = slugFromHref(href);
      if (!slug) return false;
      return scrollToSection(slug, { reducedMotion, motion });
    },
    [reducedMotion, motion],
  );

  const firstHeroId = useMemo(
    () => content.sections.flatMap((s) => s.blocks).find((b) => b.type === 'hero')?.id,
    [content],
  );

  // Components read the theme from the context, so hand them the one that includes the override.
  const ctx: SiteContextValue = useMemo(
    () => ({
      site: { ...content, theme: themeConfig },
      motion,
      reducedMotion,
      apiBase,
      goTo,
      firstHeroId,
    }),
    [content, themeConfig, motion, reducedMotion, apiBase, goTo, firstHeroId],
  );

  // Page title for sites whose first hero has no title: keep exactly one h1 in the document.
  const firstHero = content.sections.flatMap((s) => s.blocks).find((b) => b.type === 'hero');
  const needsHiddenH1 = !firstHero || firstHero.type !== 'hero' || !firstHero.title;

  /* --------------------------------- Deep links --------------------------------- */

  // Initial hash, and back/forward/manual hash edits.
  useLayoutEffect(() => {
    const apply = (instant: boolean, push: boolean) => {
      const slug = slugFromHref(window.location.hash);
      if (slug) scrollToSection(slug, { reducedMotion, motion, instant, pushHash: push });
    };
    apply(true, false);
    // Images and fonts shift the layout; land precisely once everything has loaded.
    const onLoad = () => {
      if (window.scrollY < 2 || window.location.hash) apply(true, false);
      ScrollTrigger.refresh();
    };
    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, { once: true });

    const onHashChange = () => apply(false, false);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('load', onLoad);
    };
    // Only on mount; later navigation goes through goTo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll-spy: keep the URL hash on the section currently in view so links are always shareable.
  useEffect(() => {
    const triggers = content.sections.map((section, i) => {
      const el = sectionElement(section.slug);
      if (!el) return null;
      return ScrollTrigger.create({
        trigger: el,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: (self) => {
          if (!self.isActive || isProgrammaticScroll()) return;
          const wanted = i === 0 && window.scrollY < 8 ? '' : `#${section.slug}`;
          if (window.location.hash === wanted || (!wanted && !window.location.hash)) return;
          history.replaceState(
            null,
            '',
            wanted || `${window.location.pathname}${window.location.search}`,
          );
        },
      });
    });
    return () => triggers.forEach((t) => t?.kill());
  }, [content.sections]);

  /* ------------------------------- Scroll reveals ------------------------------- */

  useLayoutEffect(() => {
    if (reducedMotion || !mainRef.current) return;
    const ctxGsap = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>('[data-reveal]');
      items.forEach((el) => {
        gsap.from(el, {
          y: motion.distance,
          autoAlpha: 0,
          duration: motion.duration.slow,
          ease: motion.ease.enter,
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            toggleActions: 'play none none none',
            once: true,
          },
        });
      });
    }, mainRef);
    return () => ctxGsap.revert();
  }, [reducedMotion, motion, content]);

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <SiteGlobalStyles theme={themeConfig} />
      <SiteContext.Provider value={ctx}>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <Header menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
        <MenuOverlay open={menuOpen} onClose={() => setMenuOpen(false)} />
        <Box
          component="main"
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          sx={{ outline: 'none' }}
        >
          {needsHiddenH1 ? <h1 className="sr-only">{content.name}</h1> : null}
          {content.sections.map((section, i) => (
            <Section key={section.id} section={section} tone={i % 2 === 1 ? 'tinted' : 'plain'} />
          ))}
        </Box>
        <Footer />
      </SiteContext.Provider>
    </ThemeProvider>
  );
}
