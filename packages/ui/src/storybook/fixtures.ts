import type {
  ContactFormBlock,
  DirectoryTableBlock,
  GalleryBlock,
  HeroBlock,
  Media,
  MapBlock,
  ProtectedLinksBlock,
  RichTextBlock,
  SiteContent,
} from '@perch/content';
import { resolveTheme } from '@perch/theme/core';

/** Flat, copyright-free placeholder artwork as a data URI (keeps stories offline and fast). */
export function placeholderImage(
  label: string,
  a = '#1f3a5f',
  b = '#8fa3bf',
  width = 1920,
  height = 1080,
): Media {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/>
<rect x="${width * 0.08}" y="${height * 0.38}" width="${width * 0.22}" height="${height * 0.62}" fill="${a}" opacity="0.9"/>
<rect x="${width * 0.34}" y="${height * 0.52}" width="${width * 0.3}" height="${height * 0.48}" fill="${a}" opacity="0.75"/>
<rect x="${width * 0.68}" y="${height * 0.3}" width="${width * 0.2}" height="${height * 0.7}" fill="${a}" opacity="0.9"/>
</svg>`;
  return {
    url: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    alt: label,
    width,
    height,
  };
}

export const hero: HeroBlock = {
  id: 'hero-1',
  type: 'hero',
  image: placeholderImage('Waterfront apartment buildings at dusk'),
  title: 'Harborview Commons',
  text: 'Thoughtfully managed homes and neighborhood shops by the water.',
  cta: { label: 'Explore the directory', href: '#directory', variant: 'contained', newTab: false },
  positionX: 'left',
  positionY: 'bottom',
  textAlign: 'left',
};

export const richText: RichTextBlock = {
  id: 'rich-text-1',
  type: 'rich-text',
  columns: 'one',
  html: `<h2>About the property</h2>
<p>Harborview Commons brings together 120 residences, a landscaped courtyard and a row of locally owned shops and services.</p>
<p>Our on-site team is committed to responsive management, well-kept grounds and a welcoming community. <a href="#contact">Get in touch</a> any time.</p>
<h3>Amenities</h3>
<ul><li>Courtyard with seating</li><li>Secure bicycle storage</li><li>Package lockers</li></ul>`,
};

export const directory: DirectoryTableBlock = {
  id: 'directory-table-1',
  type: 'directory-table',
  title: 'Commercial directory',
  columns: ['Business', 'Suite', 'Phone', 'Website', 'Hours'],
  rows: [
    ['Harbor Coffee', '101', '(555) 010-1001', 'harborcoffee.example', 'Mon-Sun 7am-6pm'],
    ['Northside Dental', '102', '(555) 010-1002', 'northsidedental.example', 'Mon-Fri 8am-5pm'],
    ['Lantern Books', '110', '(555) 010-1003', 'lanternbooks.example', 'Tue-Sun 10am-7pm'],
    ['Tidewater Yoga', '201', '(555) 010-1004', 'tidewateryoga.example', 'Daily 6am-8pm'],
  ],
};

export const gallery: GalleryBlock = {
  id: 'gallery-1',
  type: 'gallery',
  title: 'Around the property',
  images: [
    placeholderImage('Courtyard in the morning', '#1f3a5f', '#8fa3bf'),
    placeholderImage('Storefronts along the promenade', '#4a3b2f', '#c9b8a3'),
    placeholderImage('Residents lounge', '#27493f', '#9cc2b4'),
  ],
  layout: 'contained',
  maxWidth: 1100,
  transition: 'fade',
  autoplay: false,
  intervalMs: 6000,
};

export const contact: ContactFormBlock = {
  id: 'contact-form-1',
  type: 'contact-form',
  title: 'Contact the office',
  intro: 'Send us a message and we will reply within one business day.',
  successMessage: 'Thank you. Your message has been sent.',
  fields: { name: true, email: true, phone: true, message: true },
};

export const map: MapBlock = {
  id: 'map-1',
  type: 'map',
  title: 'Find us',
  embedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2965.08!2d-93.639!3d41.6039',
  address: '100 Harbor Way, Suite 1\nSample City, ST 00000',
  layout: 'side-by-side',
};

export const protectedLinks: ProtectedLinksBlock = {
  id: 'protected-links-1',
  type: 'protected-links',
  title: 'Residents and HOA documents',
  prompt: 'Enter the residents password to view documents.',
};

export function sampleSite(themeOverride?: Parameters<typeof resolveTheme>[1]): SiteContent {
  return {
    slug: 'story-site',
    name: 'Harborview Commons',
    domain: 'harborview.example',
    logo: undefined,
    favicon: undefined,
    seo: { description: '' },
    footerText: 'All rights reserved.',
    theme: resolveTheme(undefined, themeOverride),
    sections: [
      {
        id: 's1',
        slug: 'home',
        title: 'Home',
        menuLabel: 'Home',
        showInMenu: true,
        blocks: [hero],
      },
      {
        id: 's2',
        slug: 'about',
        title: 'About',
        menuLabel: 'About',
        showInMenu: true,
        blocks: [richText, gallery],
      },
      {
        id: 's3',
        slug: 'residents',
        title: 'Residents',
        menuLabel: 'Residents',
        showInMenu: true,
        blocks: [protectedLinks],
      },
      {
        id: 's4',
        slug: 'directory',
        title: 'Directory',
        menuLabel: 'Directory',
        showInMenu: true,
        blocks: [directory],
      },
      {
        id: 's5',
        slug: 'contact',
        title: 'Contact',
        menuLabel: 'Contact',
        showInMenu: true,
        blocks: [contact, map],
      },
    ],
  };
}

/** Alternative themes to prove that blocks respond to per-site styling. */
export const themeVariants = {
  default: {},
  coastal: {
    colors: { primary: '#0b4f6c', secondary: '#b3432b', background: '#ffffff', surface: '#eef4f7' },
  },
  forest: {
    colors: { primary: '#23402f', secondary: '#8a4b12', background: '#fbfaf6', surface: '#eef0e8' },
  },
} as const;
export type ThemeVariant = keyof typeof themeVariants;
