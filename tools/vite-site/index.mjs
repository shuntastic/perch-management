// Shared Vite configuration for every site. A site's vite.config.ts is one line:
//   export default createSiteConfig({ siteDir: import.meta.dirname });
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function loadContent(siteDir) {
  const file = path.join(siteDir, '.generated', 'content.json');
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Injects title, description, social tags, favicon and an LCP image preload at build time. */
function htmlPlugin(siteDir) {
  return {
    name: 'perch-html',
    transformIndexHtml(html) {
      const site = loadContent(siteDir);
      if (!site) {
        throw new Error(
          'Missing .generated/content.json. Run `npm run content -w <site>` (or `npm run build`) first.',
        );
      }
      const title = site.seo?.title || site.name;
      const description = site.seo?.description || '';
      const firstHero = site.sections.flatMap((s) => s.blocks).find((b) => b.type === 'hero');
      const ogImage = site.seo?.image?.url || firstHero?.image?.url;
      const tags = [
        `<title>${esc(title)}</title>`,
        description && `<meta name="description" content="${esc(description)}" />`,
        `<meta name="theme-color" content="${esc(site.theme.colors.primary)}" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:title" content="${esc(title)}" />`,
        description && `<meta property="og:description" content="${esc(description)}" />`,
        ogImage && `<meta property="og:image" content="${esc(ogImage)}" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
        site.favicon &&
          `<link rel="icon" href="${esc(site.favicon.url)}"${/\.svg$/i.test(site.favicon.url) ? ' type="image/svg+xml"' : ''} />`,
        firstHero &&
          `<link rel="preload" as="image" href="${esc(firstHero.image.url)}" fetchpriority="high" />`,
      ].filter(Boolean);
      return html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);
    },
  };
}

/**
 * Local-development stand-in for the PHP handlers so the form and the unlock flow can be
 * exercised with `vite dev`. Set PERCH_DEV_API=http://localhost:8080 to proxy to a real
 * `php -S` instance instead. Never part of a production build.
 */
function devApiPlugin(siteDir) {
  return {
    name: 'perch-dev-api',
    apply: 'serve',
    configureServer(server) {
      if (process.env.PERCH_DEV_API) return;
      const json = (res, status, body, headers = {}) => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
        res.end(JSON.stringify(body));
      };
      const readBody = (req) =>
        new Promise((resolve) => {
          let data = '';
          req.on('data', (c) => (data += c));
          req.on('end', () => {
            try {
              resolve(JSON.parse(data || '{}'));
            } catch {
              resolve({});
            }
          });
        });
      const DEV_PASSWORD = 'demo';
      server.middlewares.use('/api', async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        const file = url.pathname.replace(/^\//, '');
        const serverFile = path.join(siteDir, '.generated', 'server.json');
        const cfg = existsSync(serverFile) ? JSON.parse(readFileSync(serverFile, 'utf8')) : null;
        if (file === 'token.php')
          return json(res, 200, { ok: true, token: 'dev-token', minSeconds: 1 });
        if (file === 'contact.php' && req.method === 'POST') {
          const body = await readBody(req);
          console.log('[dev-api] contact submission', { ...body, token: undefined });
          if (!body.email && !body.message)
            return json(res, 422, {
              ok: false,
              error: 'validation_failed',
              fields: { message: 'required' },
            });
          return json(res, 200, { ok: true });
        }
        if (file === 'unlock.php') {
          const links = (id) =>
            (cfg?.protectedBlocks?.[id]?.links ?? []).map((l) => ({
              id: l.id,
              label: l.label,
              type: l.type,
              href: l.type === 'url' ? l.url : `#dev-download-${l.id}`,
            }));
          if (req.method === 'GET') {
            const id = url.searchParams.get('block');
            return json(res, 401, { ok: false, error: 'locked', id });
          }
          const body = await readBody(req);
          if (body.password === DEV_PASSWORD)
            return json(res, 200, { ok: true, links: links(body.block) });
          return json(res, 401, { ok: false, error: 'invalid_password' });
        }
        return next();
      });
      server.config.logger.info(
        `  [dev-api] mock PHP handlers active. Unlock password: "${DEV_PASSWORD}"`,
      );
    },
  };
}

export function createSiteConfig({ siteDir }) {
  const proxy = process.env.PERCH_DEV_API
    ? { '/api': { target: process.env.PERCH_DEV_API, changeOrigin: false } }
    : undefined;
  return defineConfig({
    root: siteDir,
    base: './',
    plugins: [react(), htmlPlugin(siteDir), devApiPlugin(siteDir)],
    resolve: {
      alias: { '@site-content': path.join(siteDir, '.generated', 'content.json') },
      dedupe: ['react', 'react-dom', '@emotion/react', '@emotion/styled', '@mui/material'],
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 700,
    },
    server: { proxy },
  });
}
