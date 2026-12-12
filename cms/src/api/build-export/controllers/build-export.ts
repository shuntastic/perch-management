import crypto from 'node:crypto';
import type { Core } from '@strapi/strapi';
import { buildExport } from '../lib/mapper';

const BLOCK_POPULATE = {
  'blocks.hero': { populate: { image: true, cta: true } },
  'blocks.rich-text': { populate: '*' },
  'blocks.directory-table': { populate: { columns: true, rows: { populate: { cells: true } } } },
  'blocks.gallery': { populate: { images: true } },
  'blocks.contact-form': { populate: '*' },
  'blocks.map': { populate: '*' },
  'blocks.protected-links': { populate: { links: { populate: { file: true } } } },
} as const;

function tokenMatches(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  /**
   * GET /api/build-export/:siteSlug
   * Authorization: Bearer <BUILD_EXPORT_SECRET>
   *
   * Returns { public, server } for the published content of one site. `server` contains secrets
   * (recipient emails, bcrypt password hashes, protected file URLs) and must only be consumed
   * by the build pipeline.
   */
  async export(ctx: any) {
    const secret = process.env.BUILD_EXPORT_SECRET;
    if (!secret || secret.length < 24) {
      ctx.status = 503;
      ctx.body = { error: 'BUILD_EXPORT_SECRET is not configured (min 24 characters).' };
      return;
    }
    const header: string = ctx.request.header.authorization || '';
    const provided = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!provided || !tokenMatches(provided, secret)) {
      ctx.status = 401;
      ctx.body = { error: 'Unauthorized' };
      return;
    }

    const slug = String(ctx.params.siteSlug || '');
    const site = await strapi.documents('api::site.site').findFirst({
      filters: { slug },
      status: 'published',
      populate: { logo: true, favicon: true, seoImage: true, theme: true },
    });
    if (!site) {
      ctx.status = 404;
      ctx.body = { error: `No published site with slug "${slug}".` };
      return;
    }

    const sections = await strapi.documents('api::section.section').findMany({
      filters: { site: { slug } },
      status: 'published',
      sort: ['order:asc', 'id:asc'],
      limit: 100,
      populate: { blocks: { on: BLOCK_POPULATE as any } } as any,
    });
    if (!sections.length) {
      ctx.status = 422;
      ctx.body = { error: `Site "${slug}" has no published sections.` };
      return;
    }

    try {
      ctx.set('Cache-Control', 'no-store');
      ctx.body = buildExport(site as any, sections as any);
    } catch (err) {
      ctx.status = 422;
      ctx.body = { error: (err as Error).message };
    }
  },
});
