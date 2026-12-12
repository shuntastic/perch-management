/**
 * Pure transformation from Strapi documents to the BuildExport payload consumed by
 * tools/fetch-content (validated there with the zod schemas in packages/content).
 * Kept free of Strapi imports so it is easy to unit test.
 */
import bcrypt from 'bcryptjs';
import { blocksToHtml } from './blocks-html';

type Json = Record<string, any>;

export interface MediaOut {
  url: string;
  alt: string;
  width?: number;
  height?: number;
  mime?: string;
  name?: string;
}

const GOOGLE_EMBED = /^https:\/\/www\.google\.com\/maps\/embed/;

/** Social networks and search engines do not render SVG, so a link preview would show nothing. */
export const SEO_IMAGE_SVG_MESSAGE =
  'The social sharing image (SEO image) cannot be an SVG. Use a JPG or PNG, about 1200 x 630 px.';

export function mediaOut(m: Json | null | undefined, fallbackAlt = ''): MediaOut | undefined {
  if (!m || typeof m.url !== 'string') return undefined;
  return {
    url: m.url,
    alt: (m.alternativeText || m.caption || fallbackAlt || '').toString(),
    ...(m.width ? { width: m.width } : {}),
    ...(m.height ? { height: m.height } : {}),
    ...(m.mime ? { mime: m.mime } : {}),
    ...(m.name ? { name: m.name } : {}),
  };
}

export function isSvgMedia(m: Pick<MediaOut, 'mime' | 'name' | 'url'> | null | undefined): boolean {
  return !!m && (m.mime === 'image/svg+xml' || /\.svg$/i.test(m.name || m.url));
}

/** Accepts either a bare embed URL or pasted iframe markup and returns the embed src. */
export function extractMapEmbedUrl(input: string): string | null {
  const trimmed = (input || '').trim();
  const iframe = trimmed.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
  const candidate = (iframe ? iframe[1] : trimmed).replace(/&amp;/g, '&');
  return GOOGLE_EMBED.test(candidate) ? candidate : null;
}

export function splitEmails(value: string | null | undefined): string[] {
  return (value || '')
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

export function allowedOriginsFor(domain: string): string[] {
  const d = normalizeDomain(domain);
  const bare = d.replace(/^www\./, '');
  return [`https://${bare}`, `https://www.${bare}`];
}

// Strapi component ids are only unique per component table, so prefix with the type.
const blockId = (b: Json) => `${String(b.__component ?? 'block').replace(/^blocks\./, '')}-${b.id}`;

function mapCta(cta: Json | null | undefined) {
  if (!cta || !cta.label || !cta.href) return undefined;
  return {
    label: cta.label,
    href: cta.href,
    variant: cta.variant || 'contained',
    newTab: !!cta.newTab,
  };
}

export function mapBlock(b: Json, siteContactEmails: string[]) {
  switch (b.__component) {
    case 'blocks.hero': {
      const image = mediaOut(b.image, b.title);
      if (!image) return null;
      return {
        type: 'hero',
        id: blockId(b),
        image,
        title: b.title || undefined,
        text: b.text || undefined,
        cta: mapCta(b.cta),
        positionX: b.positionX || 'left',
        positionY: b.positionY || 'bottom',
        textAlign: b.textAlign || 'left',
      };
    }
    case 'blocks.rich-text':
      return {
        type: 'rich-text',
        id: blockId(b),
        html: blocksToHtml(b.body),
        columns: b.columns || 'one',
      };
    case 'blocks.directory-table':
      return {
        type: 'directory-table',
        id: blockId(b),
        title: b.title || undefined,
        columns: (b.columns || []).map((c: Json) => c.label),
        rows: (b.rows || []).map((r: Json) => (r.cells || []).map((c: Json) => c.value ?? '')),
      };
    case 'blocks.gallery':
      return {
        type: 'gallery',
        id: blockId(b),
        title: b.title || undefined,
        images: (b.images || []).map((m: Json) => mediaOut(m)).filter(Boolean),
        layout: b.layout || 'contained',
        maxWidth: b.maxWidth || 1100,
        transition: b.transition || 'fade',
        autoplay: !!b.autoplay,
        intervalMs: b.intervalMs || 6000,
      };
    case 'blocks.contact-form':
      return {
        type: 'contact-form',
        id: blockId(b),
        title: b.title || undefined,
        intro: b.intro || undefined,
        successMessage: b.successMessage || undefined,
        fields: {
          name: b.showName !== false,
          email: b.showEmail !== false,
          phone: !!b.showPhone,
          message: b.showMessage !== false,
        },
      };
    case 'blocks.map': {
      const embedUrl = extractMapEmbedUrl(b.embed);
      if (!embedUrl) {
        throw new Error(
          `Map block ${b.id}: embed must be a https://www.google.com/maps/embed URL or iframe.`,
        );
      }
      return {
        type: 'map',
        id: blockId(b),
        title: b.title || undefined,
        embedUrl,
        address: b.address,
        layout: b.layout || 'side-by-side',
      };
    }
    case 'blocks.protected-links':
      return {
        type: 'protected-links',
        id: blockId(b),
        title: b.title || undefined,
        prompt: b.prompt || undefined,
      };
    default:
      return null;
  }
}

export function buildExport(site: Json, sections: Json[], opts: { bcryptRounds?: number } = {}) {
  const rounds = opts.bcryptRounds ?? 10;
  const siteEmails = splitEmails(site.contactEmail);
  const domain = normalizeDomain(site.domain);
  const t = site.theme || {};

  const theme: Json = {
    colors: {
      primary: t.primary,
      onPrimary: t.onPrimary,
      secondary: t.secondary,
      onSecondary: t.onSecondary,
      background: t.background,
      surface: t.surface,
      text: t.text,
      textMuted: t.textMuted,
      onImage: t.onImage,
      scrim: t.scrim,
      border: t.border,
    },
    typography: {
      headingFont: t.headingFont || undefined,
      bodyFont: t.bodyFont || undefined,
      baseFontSize: t.baseFontSize,
      headingWeight: t.headingWeight,
    },
    shape: { buttonRadius: t.buttonRadius, cardRadius: t.cardRadius },
    motion: { preset: t.motionPreset },
    header: { style: t.headerStyle },
  };

  const contactBlocks: Json = {};
  const protectedBlocks: Json = {};

  const seoImage = mediaOut(site.seoImage);
  if (isSvgMedia(seoImage)) throw new Error(SEO_IMAGE_SVG_MESSAGE);

  const publicSections = [...sections]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((s) => {
      const blocks = (s.blocks || [])
        .map((b: Json) => {
          const mapped = mapBlock(b, siteEmails);
          if (!mapped) return null;

          if (b.__component === 'blocks.contact-form') {
            const override = splitEmails(b.recipientsOverride);
            contactBlocks[blockId(b)] = {
              to: override.length ? override : siteEmails,
              fields: (mapped as Json).fields,
              title: b.title || undefined,
            };
          }

          if (b.__component === 'blocks.protected-links') {
            if (!b.password) {
              throw new Error(`Protected block ${b.id} in section "${s.slug}" has no password.`);
            }
            protectedBlocks[blockId(b)] = {
              passwordHash: bcrypt.hashSync(b.password, rounds),
              links: (b.links || [])
                .map((l: Json) => {
                  if (l.type === 'url' && l.url) {
                    return { id: `l${l.id}`, label: l.label, type: 'url', url: l.url };
                  }
                  if (l.type === 'file' && l.file?.url) {
                    return {
                      id: `l${l.id}`,
                      label: l.label,
                      type: 'file',
                      file: {
                        url: l.file.url,
                        name: l.file.name || `file-${l.id}`,
                        mime: l.file.mime || 'application/octet-stream',
                      },
                    };
                  }
                  return null;
                })
                .filter(Boolean),
            };
          }
          return mapped;
        })
        .filter(Boolean);

      return {
        id: String(s.documentId ?? s.id),
        slug: s.slug,
        title: s.title,
        menuLabel: s.menuLabel || s.title,
        showInMenu: s.showInMenu !== false,
        blocks,
      };
    });

  return {
    public: {
      slug: site.slug,
      name: site.name,
      domain,
      logo: mediaOut(site.logo, site.name),
      favicon: mediaOut(site.favicon),
      seo: {
        title: site.seoTitle || undefined,
        description: site.seoDescription || '',
        image: seoImage,
      },
      footerText: site.footerText || '',
      turnstileSiteKey: site.turnstileSiteKey || undefined,
      theme,
      sections: publicSections,
    },
    server: {
      siteSlug: site.slug,
      siteName: site.name,
      allowedOrigins: allowedOriginsFor(site.domain),
      mail: {
        from: site.mailFrom || `noreply@${domain.replace(/^www\./, '')}`,
        defaultTo: siteEmails,
      },
      contactBlocks,
      protectedBlocks,
    },
  };
}
