import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SiteApp, type SiteAppProps } from './components/SiteApp';

/** Entry point used by each site's main.tsx. */
export function mountSite(props: SiteAppProps, rootId = 'root'): void {
  const el = document.getElementById(rootId);
  if (!el) throw new Error(`Missing #${rootId} element`);
  createRoot(el).render(
    <StrictMode>
      <SiteApp {...props} />
    </StrictMode>,
  );
}
