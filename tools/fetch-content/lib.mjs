// Build-time content pipeline:
//   Strapi build-export (or a fixture file) -> validate -> sanitize -> download media
//   -> sites/<slug>/.generated/{content.json,server.json,private/files/*}
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sanitizeHtml from 'sanitize-html';
import { BuildExportSchema, findDuplicateIds } from '@perch/content';
import { checkThemeContrast } from '@perch/theme/core';

const SAFE_HTML = {
  allowedTags: [
    'p',
    'br',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'ul',
    'ol',
    'li',
    'a',
    'strong',
    'em',
    'u',
    's',
    'code',
    'pre',
    'blockquote',
    'hr',
    'figure',
    'figcaption',
    'img',
  ],
  allowedAttributes: {
    a: ['href', 'rel', 'target'],
    img: ['src', 'alt', 'width', 'height', 'loading'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  allowProtocolRelative: false,
  transformTags: {
    a: (tag, attribs) => {
      const external = /^https?:/i.test(attribs.href || '');
      return {
        tagName: 'a',
        attribs: external ? { ...attribs, rel: 'noopener noreferrer' } : attribs,
      };
    },
  },
};

export function sanitizeRichText(html) {
  return sanitizeHtml(html, SAFE_HTML);
}

const safeName = (name) =>
  String(name || 'file')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(-80) || 'file';

export class FetchContentError extends Error {}

/**
 * Tripwire for SVG files. Strapi sanitizes every SVG when it is uploaded, so a clean file never
 * trips this. It exists so that a file that got into the media library some other way (a direct
 * database or disk change, an older CMS version) fails the build instead of being published
 * on the live domain. It detects; it does not repair: re-upload the file in Strapi to fix it.
 */
const UNSAFE_SVG = [
  [/<\s*script/i, 'a <script> element'],
  [/<\s*foreignObject/i, 'a <foreignObject> element'],
  [/<\s*(iframe|object|embed)\b/i, 'embedded HTML content'],
  [
    /<\s*(animate|set)\b[^>]*attributeName\s*=\s*["']?(on|href|xlink:href)/i,
    'script-capable animation',
  ],
  [/<[^>]*\son[a-z]+\s*=/i, 'an event-handler attribute (onclick, onload, ...)'],
  [
    /(?:xlink:)?href\s*=\s*["']\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpe?g|gif|webp);base64,))/i,
    'a script-capable link',
  ],
  [/<!ENTITY|<!DOCTYPE[^>]*\[/i, 'an XML entity declaration'],
];

export function assertSafeSvg(bytes, label) {
  const text = bytes.toString('utf8');
  if (!/<svg[\s>]/i.test(text)) throw new FetchContentError(`${label} is not a valid SVG file.`);
  const found = UNSAFE_SVG.find(([pattern]) => pattern.test(text));
  if (found) {
    throw new FetchContentError(
      `${label} contains ${found[1]}, which is not allowed in SVG files. ` +
        'Re-upload it in Strapi (uploads are cleaned automatically), or export a plain SVG from your design tool.',
    );
  }
}

/** Fetches the raw export JSON from Strapi. */
export async function fetchExport({ strapiUrl, secret, slug }) {
  if (!strapiUrl) throw new FetchContentError('STRAPI_URL is not set.');
  if (!secret) throw new FetchContentError('BUILD_EXPORT_SECRET is not set.');
  const url = new URL(`/api/build-export/${encodeURIComponent(slug)}`, strapiUrl);
  let res;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${secret}` } });
  } catch (err) {
    throw new FetchContentError(`Could not reach Strapi at ${url.origin}: ${err.message}`);
  }
  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 300);
    try {
      detail = JSON.parse(text).error ?? detail;
    } catch {
      /* not json */
    }
    throw new FetchContentError(`Strapi returned ${res.status} for "${slug}": ${detail}`);
  }
  return JSON.parse(text);
}

export function validateExport(raw) {
  const parsed = BuildExportSchema.safeParse(raw);
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`,
    );
    throw new FetchContentError(`Content from Strapi is invalid:\n${lines.join('\n')}`);
  }
  const data = parsed.data;
  const dupes = findDuplicateIds(data.public);
  if (dupes.length) throw new FetchContentError(`Content problems:\n  - ${dupes.join('\n  - ')}`);

  const slugMismatch = data.public.slug !== data.server.siteSlug;
  if (slugMismatch)
    throw new FetchContentError('Site slug differs between public and server data.');

  // Cross-check that every protected/contact block referenced by the UI has server config.
  for (const s of data.public.sections) {
    for (const b of s.blocks) {
      if (b.type === 'protected-links' && !data.server.protectedBlocks[b.id]) {
        throw new FetchContentError(`Protected block ${b.id} has no server configuration.`);
      }
      if (b.type === 'contact-form' && !data.server.contactBlocks[b.id]) {
        throw new FetchContentError(`Contact block ${b.id} has no server configuration.`);
      }
    }
  }
  return data;
}

/**
 * Downloads (or copies, in fixture mode) every asset and returns maps old URL -> local path.
 */
class AssetStore {
  constructor({ strapiUrl, fixtureDir, mediaDir, privateDir, log }) {
    this.strapiUrl = strapiUrl;
    this.fixtureDir = fixtureDir;
    this.mediaDir = mediaDir;
    this.privateDir = privateDir;
    this.log = log;
    this.cache = new Map();
  }

  async readBytes(url) {
    if (/^https?:\/\//i.test(url)) {
      const res = await fetch(url);
      if (!res.ok) throw new FetchContentError(`Download failed (${res.status}): ${url}`);
      return Buffer.from(await res.arrayBuffer());
    }
    if (this.fixtureDir) {
      return readFile(path.resolve(this.fixtureDir, url.replace(/^\//, '')));
    }
    if (!this.strapiUrl) throw new FetchContentError(`Cannot resolve relative URL: ${url}`);
    return this.readBytes(new URL(url, this.strapiUrl).toString());
  }

  /** Public media. Returns a path relative to the site root, e.g. media/ab12cd34-hero.jpg */
  async publicMedia(url, nameHint) {
    if (this.cache.has(url)) return this.cache.get(url);
    const bytes = await this.readBytes(url);
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
    const ext = path.extname(safeName(nameHint || new URL(url, 'http://x').pathname)) || '';
    if (ext.toLowerCase() === '.svg') assertSafeSvg(bytes, nameHint || path.basename(url));
    const base = safeName(path.basename(nameHint || url, ext)).slice(0, 50);
    const file = `${hash}-${base}${ext}`;
    await mkdir(this.mediaDir, { recursive: true });
    await writeFile(path.join(this.mediaDir, file), bytes);
    const rel = `media/${file}`;
    this.cache.set(url, rel);
    return rel;
  }

  /** Protected file. Returns the path relative to the private files dir. */
  async privateFile(url, blockId, linkId, name) {
    const bytes = await this.readBytes(url);
    const rel = `${safeName(blockId)}/${safeName(linkId)}-${safeName(name)}`;
    const abs = path.join(this.privateDir, 'files', rel);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, bytes);
    return rel;
  }
}

async function rewriteMedia(media, store) {
  if (!media) return media;
  return { ...media, url: await store.publicMedia(media.url, media.name) };
}

async function rewriteHtmlImages(html, store) {
  const urls = new Set();
  html.replace(/<img\b[^>]*?\ssrc="([^"]+)"/gi, (_, u) => urls.add(u));
  let out = html;
  for (const u of urls) {
    const decoded = u.replace(/&amp;/g, '&');
    if (/^(data:|#)/i.test(decoded)) continue;
    const local = await store.publicMedia(decoded);
    out = out.split(`src="${u}"`).join(`src="${local}"`);
  }
  return out;
}

/**
 * Full pipeline. Writes outputs under `outDir` (sites/<slug>/.generated) and public media under
 * `publicDir` (sites/<slug>/public).
 */
export async function buildContent({
  raw,
  strapiUrl,
  fixtureDir,
  outDir,
  publicDir,
  log = console,
}) {
  const data = validateExport(raw);

  await rm(outDir, { recursive: true, force: true });
  await rm(path.join(publicDir, 'media'), { recursive: true, force: true });
  const privateDir = path.join(outDir, 'private');
  const store = new AssetStore({
    strapiUrl,
    fixtureDir,
    mediaDir: path.join(publicDir, 'media'),
    privateDir,
    log,
  });

  const site = structuredClone(data.public);
  site.logo = await rewriteMedia(site.logo, store);
  site.favicon = await rewriteMedia(site.favicon, store);
  if (site.seo.image) site.seo.image = await rewriteMedia(site.seo.image, store);

  for (const section of site.sections) {
    for (const block of section.blocks) {
      if (block.type === 'hero') block.image = await rewriteMedia(block.image, store);
      if (block.type === 'gallery') {
        block.images = await Promise.all(block.images.map((m) => rewriteMedia(m, store)));
        const missingAlt = block.images.filter((m) => !m.alt).length;
        if (missingAlt)
          log.warn?.(`  ! Gallery ${block.id}: ${missingAlt} image(s) have no alternative text.`);
      }
      if (block.type === 'hero' && !block.image.alt && !block.title) {
        log.warn?.(`  ! Hero ${block.id}: image has no alternative text.`);
      }
      if (block.type === 'rich-text') {
        block.html = await rewriteHtmlImages(sanitizeRichText(block.html), store);
      }
    }
  }

  const server = structuredClone(data.server);
  for (const [blockId, pb] of Object.entries(server.protectedBlocks)) {
    for (const link of pb.links) {
      if (link.type === 'file') {
        link.file.path = await store.privateFile(link.file.url, blockId, link.id, link.file.name);
        // The CMS URL is not needed (or wanted) on the web host.
        delete link.file.url;
      }
    }
  }

  const issues = checkThemeContrast(site.theme);
  for (const i of issues) {
    log.warn?.(`  ! Theme contrast: ${i.pair} is ${i.ratio}:1 (needs ${i.required}:1)`);
  }

  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'content.json'), JSON.stringify(site, null, 2));
  await writeFile(path.join(outDir, 'server.json'), JSON.stringify(server, null, 2));
  return { site, server, contrastIssues: issues };
}

/** Convenience wrapper used by the CLI and by build-site. */
export async function runFetchContent({
  slug,
  siteDir,
  strapiUrl,
  secret,
  fixture,
  log = console,
}) {
  let raw;
  let fixtureDir;
  if (fixture) {
    const abs = path.resolve(fixture);
    if (!existsSync(abs)) throw new FetchContentError(`Fixture not found: ${abs}`);
    raw = JSON.parse(await readFile(abs, 'utf8'));
    fixtureDir = path.dirname(abs);
    log.info?.(`Using fixture ${path.relative(process.cwd(), abs)}`);
  } else {
    log.info?.(`Fetching "${slug}" from ${strapiUrl}`);
    raw = await fetchExport({ strapiUrl, secret, slug });
  }
  const result = await buildContent({
    raw,
    strapiUrl,
    fixtureDir,
    outDir: path.join(siteDir, '.generated'),
    publicDir: path.join(siteDir, 'public'),
    log,
  });
  log.info?.(
    `Content ready: ${result.site.sections.length} sections, ` +
      `${Object.keys(result.server.contactBlocks).length} contact form(s), ` +
      `${Object.keys(result.server.protectedBlocks).length} protected block(s).`,
  );
  return result;
}
