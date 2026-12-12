import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { validateSectionBlocks } from './validation';
import { seedDemo } from './seed';
import { SEO_IMAGE_SVG_MESSAGE } from './api/build-export/lib/mapper';

/** A media field arrives as an id, a documentId or an object carrying either. */
function fileLookup(ref: unknown): Record<string, string | number> | null {
  if (typeof ref === 'number') return { id: ref };
  if (typeof ref === 'string' && ref) return /^\d+$/.test(ref) ? { id: Number(ref) } : { documentId: ref };
  if (ref && typeof ref === 'object') {
    const { id, documentId } = ref as { id?: number; documentId?: string };
    if (id) return { id };
    if (documentId) return { documentId };
  }
  return null;
}

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    // Surface content mistakes in the admin panel at save time rather than at build time.
    strapi.documents.use(async (context, next) => {
      if (
        context.uid === 'api::section.section' &&
        (context.action === 'create' || context.action === 'update')
      ) {
        const data = (context.params as any)?.data;
        if (data && Array.isArray(data.blocks)) {
          const problems = validateSectionBlocks(data.blocks);
          if (problems.length) {
            throw new errors.ValidationError(problems.join(' '));
          }
        }
      }
      if (
        context.uid === 'api::site.site' &&
        (context.action === 'create' || context.action === 'update')
      ) {
        const ref = (context.params as any)?.data?.seoImage;
        const where = fileLookup(ref);
        if (where) {
          const file = await strapi.db.query('plugin::upload.file').findOne({ where, select: ['mime'] });
          if (file?.mime === 'image/svg+xml') throw new errors.ValidationError(SEO_IMAGE_SVG_MESSAGE);
        }
      }
      return next();
    });
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    if (process.env.SEED_DEMO === 'true') {
      await seedDemo(strapi);
    }
  },
};
