import { z } from 'zod';
import { ThemeSchema } from '@perch/theme/core';

/* -------------------------------------------------------------------------- */
/* Shared primitives                                                          */
/* -------------------------------------------------------------------------- */

export const MediaSchema = z.object({
  /** Absolute URL from the CMS; rewritten to a local `media/...` path by fetch-content. */
  url: z.string().min(1),
  alt: z.string().default(''),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  mime: z.string().optional(),
  name: z.string().optional(),
});
export type Media = z.infer<typeof MediaSchema>;

export const CtaSchema = z.object({
  label: z.string().min(1),
  /** External URL, `#section-slug` anchor, `mailto:` or `tel:`. */
  href: z.string().min(1),
  variant: z.enum(['contained', 'outlined']).default('contained'),
  newTab: z.boolean().default(false),
});
export type Cta = z.infer<typeof CtaSchema>;

const blockBase = {
  /** Stable id, unique across a site. Used for DOM ids and for PHP handler lookups. */
  id: z.string().min(1),
};

/* -------------------------------------------------------------------------- */
/* Blocks                                                                     */
/* -------------------------------------------------------------------------- */

/** Where the hero's text block sits over the image, and how the text inside it is aligned. */
export const HeroPositionXSchema = z.enum(['left', 'center', 'right']);
export const HeroPositionYSchema = z.enum(['top', 'center', 'bottom']);
export const HeroTextAlignSchema = z.enum(['left', 'center', 'right']);
export type HeroPositionX = z.infer<typeof HeroPositionXSchema>;
export type HeroPositionY = z.infer<typeof HeroPositionYSchema>;
export type HeroTextAlign = z.infer<typeof HeroTextAlignSchema>;

export const HeroBlockSchema = z.object({
  ...blockBase,
  type: z.literal('hero'),
  image: MediaSchema,
  title: z.string().optional(),
  text: z.string().optional(),
  cta: CtaSchema.optional(),
  /** Horizontal position of the text block. */
  positionX: HeroPositionXSchema.default('left'),
  /** Vertical position of the text block. */
  positionY: HeroPositionYSchema.default('bottom'),
  /** Alignment of the text lines inside the block. */
  textAlign: HeroTextAlignSchema.default('left'),
});

export const RichTextBlockSchema = z.object({
  ...blockBase,
  type: z.literal('rich-text'),
  /** Sanitized HTML. Sanitized again on render. */
  html: z.string(),
  columns: z.enum(['one', 'two']).default('one'),
});

export const DirectoryTableBlockSchema = z
  .object({
    ...blockBase,
    type: z.literal('directory-table'),
    title: z.string().optional(),
    columns: z.array(z.string().min(1)).min(1),
    rows: z.array(z.array(z.string())),
  })
  .superRefine((b, ctx) => {
    b.rows.forEach((row, i) => {
      if (row.length !== b.columns.length) {
        ctx.addIssue({
          code: 'custom',
          message: `Row ${i + 1} has ${row.length} cells but the table has ${b.columns.length} columns.`,
          path: ['rows', i],
        });
      }
    });
  });

export const GalleryBlockSchema = z.object({
  ...blockBase,
  type: z.literal('gallery'),
  title: z.string().optional(),
  images: z.array(MediaSchema).min(1),
  layout: z.enum(['full-width', 'contained']).default('contained'),
  maxWidth: z.number().int().min(320).max(2400).default(1100),
  transition: z.enum(['slide', 'fade']).default('fade'),
  autoplay: z.boolean().default(false),
  intervalMs: z.number().int().min(2000).max(20000).default(6000),
});

export const ContactFieldsSchema = z.object({
  name: z.boolean().default(true),
  email: z.boolean().default(true),
  phone: z.boolean().default(false),
  message: z.boolean().default(true),
});
export type ContactFields = z.infer<typeof ContactFieldsSchema>;

export const ContactFormBlockSchema = z.object({
  ...blockBase,
  type: z.literal('contact-form'),
  title: z.string().optional(),
  intro: z.string().optional(),
  successMessage: z.string().default('Thank you. Your message has been sent.'),
  fields: ContactFieldsSchema.prefault({}),
});

export const MapBlockSchema = z.object({
  ...blockBase,
  type: z.literal('map'),
  title: z.string().optional(),
  embedUrl: z
    .string()
    .url()
    .refine((u) => /^https:\/\/www\.google\.com\/maps\/embed/.test(u), {
      message: 'Map embed URL must start with https://www.google.com/maps/embed',
    }),
  address: z.string().min(1),
  layout: z.enum(['stacked', 'side-by-side']).default('side-by-side'),
});

export const ProtectedLinksBlockSchema = z.object({
  ...blockBase,
  type: z.literal('protected-links'),
  title: z.string().default('Residents Documents'),
  prompt: z.string().default('Enter the password to view documents.'),
});

export const BlockSchema = z.discriminatedUnion('type', [
  HeroBlockSchema,
  RichTextBlockSchema,
  DirectoryTableBlockSchema,
  GalleryBlockSchema,
  ContactFormBlockSchema,
  MapBlockSchema,
  ProtectedLinksBlockSchema,
]);
export type Block = z.infer<typeof BlockSchema>;
export type HeroBlock = z.infer<typeof HeroBlockSchema>;
export type RichTextBlock = z.infer<typeof RichTextBlockSchema>;
export type DirectoryTableBlock = z.infer<typeof DirectoryTableBlockSchema>;
export type GalleryBlock = z.infer<typeof GalleryBlockSchema>;
export type ContactFormBlock = z.infer<typeof ContactFormBlockSchema>;
export type MapBlock = z.infer<typeof MapBlockSchema>;
export type ProtectedLinksBlock = z.infer<typeof ProtectedLinksBlockSchema>;

/* -------------------------------------------------------------------------- */
/* Sections and site                                                          */
/* -------------------------------------------------------------------------- */

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens.');

export const SectionSchema = z.object({
  id: z.string().min(1),
  slug,
  title: z.string().min(1),
  menuLabel: z.string().min(1),
  showInMenu: z.boolean().default(true),
  blocks: z.array(BlockSchema),
});
export type Section = z.infer<typeof SectionSchema>;

export const SiteSchema = z.object({
  slug,
  name: z.string().min(1),
  domain: z.string().min(1),
  logo: MediaSchema.optional(),
  favicon: MediaSchema.optional(),
  seo: z
    .object({
      title: z.string().optional(),
      description: z.string().default(''),
      image: MediaSchema.optional(),
    })
    .prefault({}),
  footerText: z.string().default(''),
  /** Public Cloudflare Turnstile key. The secret key lives in the PHP host config only. */
  turnstileSiteKey: z.string().optional(),
  theme: ThemeSchema,
  sections: z.array(SectionSchema).min(1),
});
export type SiteContent = z.infer<typeof SiteSchema>;

/* -------------------------------------------------------------------------- */
/* Server-only data (never bundled into the browser app)                      */
/* -------------------------------------------------------------------------- */

export const ProtectedLinkSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    type: z.literal('url'),
    url: z.string().url(),
  }),
  z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    type: z.literal('file'),
    file: z.object({
      /** Absolute CMS URL; fetch-content downloads it and records `path`. */
      url: z.string().min(1),
      /** Path relative to the private files dir; set by fetch-content. */
      path: z.string().optional(),
      name: z.string().min(1),
      mime: z.string().default('application/octet-stream'),
    }),
  }),
]);
export type ProtectedLink = z.infer<typeof ProtectedLinkSchema>;

export const ServerConfigSchema = z.object({
  siteSlug: slug,
  siteName: z.string().min(1),
  /** Origins permitted to POST to the PHP handlers, e.g. https://example.com */
  allowedOrigins: z.array(z.string().url()).min(1),
  mail: z.object({
    from: z.string().email(),
    defaultTo: z.array(z.string().email()).min(1),
  }),
  contactBlocks: z.record(
    z.string(),
    z.object({
      to: z.array(z.string().email()).min(1),
      fields: ContactFieldsSchema,
      title: z.string().optional(),
    }),
  ),
  protectedBlocks: z.record(
    z.string(),
    z.object({
      /** bcrypt hash produced by Strapi. */
      passwordHash: z.string().regex(/^\$2[aby]\$\d{2}\$.{53}$/, 'Expected a bcrypt hash'),
      links: z.array(ProtectedLinkSchema),
    }),
  ),
});
export type ServerConfig = z.infer<typeof ServerConfigSchema>;

export const BuildExportSchema = z.object({
  public: SiteSchema,
  server: ServerConfigSchema,
});
export type BuildExport = z.infer<typeof BuildExportSchema>;
