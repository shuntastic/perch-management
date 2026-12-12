import type { Core } from '@strapi/strapi';

/**
 * Defense in depth for SVG files served from the CMS origin.
 *
 * Uploaded SVGs are already sanitized, but if one is ever opened directly (not inside an <img>),
 * the browser must still treat it as an inert picture: no scripts, no network, no framing tricks.
 * `<img>` rendering is unaffected by these headers.
 */
const SVG_PATH = /\.svg$/i;

const middleware: Core.MiddlewareFactory = () => async (ctx, next) => {
  if (ctx.method === 'GET' || ctx.method === 'HEAD') {
    if (SVG_PATH.test(ctx.path)) {
      ctx.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
      ctx.set('X-Content-Type-Options', 'nosniff');
    }
  }
  return next();
};

export default middleware;
