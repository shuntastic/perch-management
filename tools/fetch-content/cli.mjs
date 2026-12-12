#!/usr/bin/env node
// Usage: node tools/fetch-content/cli.mjs <site-slug> [--fixture path/to/export.json]
// Env:   STRAPI_URL, BUILD_EXPORT_SECRET
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FetchContentError, runFetchContent } from './lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
const fixtureIdx = args.indexOf('--fixture');
const fixture = fixtureIdx >= 0 ? args[fixtureIdx + 1] : process.env.CONTENT_FIXTURE;

if (!slug) {
  console.error('Usage: fetch-content <site-slug> [--fixture export.json]');
  process.exit(2);
}

try {
  await runFetchContent({
    slug,
    siteDir: path.join(root, 'sites', slug),
    strapiUrl: process.env.STRAPI_URL,
    secret: process.env.BUILD_EXPORT_SECRET,
    fixture,
    log: { info: console.log, warn: console.warn },
  });
} catch (err) {
  if (err instanceof FetchContentError) {
    console.error(`\nfetch-content failed: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
