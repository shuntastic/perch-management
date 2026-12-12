#!/usr/bin/env node
// Snapshot a site's build-export plus all of its assets into a self-contained fixture, so the
// site can be built without a running Strapi (CI, demos, offline work).
//
// Usage: node tools/fetch-content/make-fixture.mjs <site-slug> [out-dir]
// Env:   STRAPI_URL, BUILD_EXPORT_SECRET
//
// The fixture contains export.json (with asset URLs rewritten to assets/<file>) and assets/.
// NOTE: fixtures may contain the bcrypt hashes of the area passwords. Only commit fixtures made
// from demo content.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { fetchExport, FetchContentError } from './lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const slug = process.argv[2];
if (!slug) {
  console.error('Usage: make-fixture <site-slug> [out-dir]');
  process.exit(2);
}
const outDir = path.resolve(process.argv[3] ?? path.join(root, 'sites', slug, 'fixtures'));
const strapiUrl = process.env.STRAPI_URL;
const secret = process.env.BUILD_EXPORT_SECRET;

const UPLOAD = /^(?:https?:\/\/[^/]+)?(\/uploads\/[^\s"'<>?#]+)$/;
const cache = new Map();

async function localise(url) {
  if (cache.has(url)) return cache.get(url);
  const abs = /^https?:/i.test(url) ? url : new URL(url, strapiUrl).toString();
  const res = await fetch(abs);
  if (!res.ok) throw new FetchContentError(`Download failed (${res.status}): ${abs}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const name = path.basename(new URL(abs).pathname);
  const file = `${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}-${name}`;
  await mkdir(path.join(outDir, 'assets'), { recursive: true });
  await writeFile(path.join(outDir, 'assets', file), bytes);
  const rel = `assets/${file}`;
  cache.set(url, rel);
  return rel;
}

async function walk(value) {
  if (typeof value === 'string') {
    if (UPLOAD.test(value)) return localise(value);
    // Images embedded in rich-text HTML.
    const urls = [...value.matchAll(/src="((?:https?:\/\/[^/"]+)?\/uploads\/[^"]+)"/g)].map(
      (m) => m[1],
    );
    let out = value;
    for (const u of new Set(urls)) out = out.split(`src="${u}"`).join(`src="${await localise(u)}"`);
    return out;
  }
  if (Array.isArray(value)) return Promise.all(value.map(walk));
  if (value && typeof value === 'object') {
    const entries = await Promise.all(
      Object.entries(value).map(async ([k, v]) => [k, await walk(v)]),
    );
    return Object.fromEntries(entries);
  }
  return value;
}

try {
  const raw = await fetchExport({ strapiUrl, secret, slug });
  const fixture = await walk(raw);
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'export.json'), JSON.stringify(fixture, null, 2) + '\n');
  console.log(
    `Fixture written to ${path.relative(process.cwd(), outDir)} (${cache.size} asset(s)).`,
  );
} catch (err) {
  if (err instanceof FetchContentError) {
    console.error(`make-fixture failed: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
