#!/usr/bin/env node
// Builds one site end to end:
//   1. fetch-content   Strapi (or fixture) -> sites/<slug>/.generated + public/media
//   2. vite build      -> sites/<slug>/dist
//   3. generate-php    -> dist/api, dist/api/private, .htaccess files
//
// Usage: node tools/build-site/index.mjs <slug> [--fixture path] [--skip-fetch]
// Env:   STRAPI_URL, BUILD_EXPORT_SECRET (unless --fixture / --skip-fetch)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FetchContentError, runFetchContent } from '../fetch-content/lib.mjs';
import { generatePhp } from '../generate-php/lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
const flag = (name) => args.includes(`--${name}`);
const fixtureIdx = args.indexOf('--fixture');
const fixture = fixtureIdx >= 0 ? args[fixtureIdx + 1] : process.env.CONTENT_FIXTURE;

if (!slug) {
  console.error('Usage: build-site <slug> [--fixture path] [--skip-fetch]');
  process.exit(2);
}
const siteDir = path.join(root, 'sites', slug);
if (!existsSync(path.join(siteDir, 'package.json'))) {
  console.error(`No site found at sites/${slug}. Create one with: npm run new-site -- ${slug}`);
  process.exit(2);
}

const step = (msg) => console.log(`\n== ${msg}`);

try {
  if (!flag('skip-fetch')) {
    step(`[1/3] Fetching content for "${slug}"`);
    await runFetchContent({
      slug,
      siteDir,
      strapiUrl: process.env.STRAPI_URL,
      secret: process.env.BUILD_EXPORT_SECRET,
      fixture,
      log: { info: console.log, warn: console.warn },
    });
  }

  step('[2/3] Building the app with Vite');
  const require = createRequire(path.join(siteDir, 'package.json'));
  const viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
  const vite = spawnSync(process.execPath, [viteBin, 'build'], { cwd: siteDir, stdio: 'inherit' });
  if (vite.status !== 0) process.exit(vite.status ?? 1);

  step('[3/3] Generating PHP handlers and server config');
  const result = await generatePhp({ siteDir, distDir: path.join(siteDir, 'dist') });
  console.log(
    `PHP ready: ${result.contactBlocks} contact form(s), ${result.protectedBlocks} protected block(s).`,
  );
  console.log(`\nDone. Deploy the contents of sites/${slug}/dist`);
} catch (err) {
  if (err instanceof FetchContentError) {
    console.error(`\nBuild failed: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
