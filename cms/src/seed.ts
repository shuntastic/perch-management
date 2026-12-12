import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import type { Core } from '@strapi/strapi';

const ASSETS = path.join(process.cwd(), 'seed', 'assets');

/**
 * Uploads seed art through Strapi's upload service (so the same validation and SVG sanitizing as
 * the admin panel apply). Photos are rasterized to JPEG; with `svg: true` the vector file is
 * uploaded as is, like an editor uploading a logo.
 */
async function uploadAsset(
  strapi: Core.Strapi,
  svgFile: string,
  alt: string,
  opts: { caption?: string; svg?: boolean } = {},
) {
  const ext = opts.svg ? 'svg' : 'jpg';
  const outName = svgFile.replace(/\.svg$/, `.${ext}`);
  const outPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'perch-seed-')), outName);
  if (opts.svg) {
    fs.copyFileSync(path.join(ASSETS, svgFile), outPath);
  } else {
    await sharp(path.join(ASSETS, svgFile), { density: 144 }).jpeg({ quality: 82 }).toFile(outPath);
  }

  const [uploaded] = await strapi
    .plugin('upload')
    .service('upload')
    .upload({
      data: { fileInfo: { name: outName, alternativeText: alt, caption: opts.caption ?? '' } },
      files: {
        filepath: outPath,
        originalFilename: outName,
        mimetype: opts.svg ? 'image/svg+xml' : 'image/jpeg',
        size: fs.statSync(outPath).size,
      },
    });
  return uploaded;
}

const p = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] });
const h = (text: string, level = 1) => ({ type: 'heading', level, children: [{ type: 'text', text }] });

/**
 * Creates one demo site with the five standard sections.
 * Runs only when SEED_DEMO=true and no site exists yet.
 */
export async function seedDemo(strapi: Core.Strapi) {
  const existing = await strapi.documents('api::site.site').count({});
  if (existing > 0) return;
  strapi.log.info('[seed] Creating demo site "sample-property"...');

  const hero = await uploadAsset(strapi, 'hero-home.svg', 'Illustration of apartment buildings at dusk');
  const logo = await uploadAsset(strapi, 'logo.svg', 'Harborview Commons', { svg: true });
  const g1 = await uploadAsset(strapi, 'gallery-1.svg', 'Hills and sun illustration', { caption: 'Grounds' });
  const g2 = await uploadAsset(strapi, 'gallery-2.svg', 'Brick building front illustration', { caption: 'Main building' });
  const g3 = await uploadAsset(strapi, 'gallery-3.svg', 'Trees and lawn illustration', { caption: 'Courtyard' });

  const site = await strapi.documents('api::site.site').create({
    status: 'published',
    data: {
      name: 'Sample Property',
      slug: 'sample-property',
      domain: 'sample-property.example',
      logo: logo.id,
      seoTitle: 'Harborview Commons',
      seoDescription: 'Residences and neighborhood shops in the heart of the harbor district.',
      footerText: '2026 Harborview Commons. All rights reserved.',
      contactEmail: 'office@sample-property.example',
      theme: {},
    } as any,
  });

  const section = (data: Record<string, unknown>) =>
    strapi.documents('api::section.section').create({
      status: 'published',
      data: { site: site.documentId, showInMenu: true, ...data } as any,
    });

  await section({
    title: 'Home',
    slug: 'home',
    menuLabel: 'Home',
    order: 0,
    blocks: [
      {
        __component: 'blocks.hero',
        image: hero.id,
        title: 'Harborview Commons',
        text: 'Thoughtfully managed homes and neighborhood shops by the water.',
        cta: { label: 'Explore the directory', href: '#directory', variant: 'contained' },
        positionX: 'left',
        positionY: 'bottom',
        textAlign: 'left',
      },
    ],
  });

  await section({
    title: 'About',
    slug: 'about',
    menuLabel: 'About',
    order: 1,
    blocks: [
      {
        __component: 'blocks.rich-text',
        columns: 'two',
        body: [
          // Heading 1 in the editor becomes the section's <h2> on the site.
          h('About the property', 1),
          p('Harborview Commons brings together 120 residences, a landscaped courtyard and a row of locally owned shops and services.'),
          p('Our on-site team is committed to responsive management, well-kept grounds and a welcoming community.'),
          p('Whether you live here or run a business here, you can reach the office any time through the contact section below.'),
        ],
      },
      {
        __component: 'blocks.gallery',
        images: [g1.id, g2.id, g3.id],
        layout: 'contained',
        maxWidth: 1100,
        transition: 'fade',
        autoplay: false,
        intervalMs: 6000,
      },
    ],
  });

  await section({
    title: 'Residents',
    slug: 'residents',
    menuLabel: 'Residents',
    order: 2,
    blocks: [
      {
        __component: 'blocks.protected-links',
        title: 'Residents and HOA documents',
        prompt: 'Enter the residents password to view documents.',
        password: process.env.SEED_PROTECTED_PASSWORD || 'change-me-please',
        links: [
          { label: 'Community rules and regulations', type: 'url', url: 'https://example.com/rules' },
          { label: 'HOA meeting calendar', type: 'url', url: 'https://example.com/calendar' },
        ],
      },
    ],
  });

  await section({
    title: 'Directory',
    slug: 'directory',
    menuLabel: 'Directory',
    order: 3,
    blocks: [
      {
        __component: 'blocks.directory-table',
        title: 'Commercial directory',
        columns: [{ label: 'Business' }, { label: 'Suite' }, { label: 'Phone' }, { label: 'Website' }, { label: 'Hours' }],
        rows: [
          ['Harbor Coffee', '101', '(555) 010-1001', 'harborcoffee.example', 'Mon-Sun 7am-6pm'],
          ['Northside Dental', '102', '(555) 010-1002', 'northsidedental.example', 'Mon-Fri 8am-5pm'],
          ['Lantern Books', '110', '(555) 010-1003', 'lanternbooks.example', 'Tue-Sun 10am-7pm'],
          ['Tidewater Yoga', '201', '(555) 010-1004', 'tidewateryoga.example', 'Daily 6am-8pm'],
        ].map((cells) => ({ cells: cells.map((value) => ({ value })) })),
      },
    ],
  });

  await section({
    title: 'Contact',
    slug: 'contact',
    menuLabel: 'Contact',
    order: 4,
    blocks: [
      {
        __component: 'blocks.contact-form',
        title: 'Contact the office',
        intro: 'Send us a message and we will reply within one business day.',
        showName: true,
        showEmail: true,
        showPhone: true,
        showMessage: true,
      },
      {
        __component: 'blocks.map',
        title: 'Find us',
        embed:
          'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2965.0824050173574!2d-93.63905718459418!3d41.60390027924854!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zNDHCsDM2JzE0LjAiTiA5M8KwMzgnMTUuNiJX!5e0!3m2!1sen!2sus!4v1',
        address: '100 Harbor Street\nHarborview, ST 00000',
        layout: 'side-by-side',
      },
    ],
  });

  strapi.log.info('[seed] Demo content created. Open the admin panel to review it.');
}
