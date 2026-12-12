#!/usr/bin/env node
// Local development for one site: fetch content from the running CMS, then start Vite.
//
//   scripts/dev <site>                 fetch content, then start the dev server
//   scripts/dev <site> --no-fetch      start immediately with the content already on disk
//   scripts/dev <site> --port 5174     anything unknown is passed through to Vite
//   scripts/content <site>             only refresh content (the dev server reloads by itself)
//
// <site> may be written as "sample-property" or "site-sample-property".
//
// Settings are read from the environment, then from a gitignored `.env.local` in the repo root,
// then (BUILD_EXPORT_SECRET and PORT only) from cms/.env so a local CMS works with no setup.
//   STRAPI_URL            default http://127.0.0.1:<cms PORT or 1337>
//   BUILD_EXPORT_SECRET   must match the CMS
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FetchContentError, runFetchContent } from '../fetch-content/lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Minimal .env reader that never overrides values that are already set. */
function loadEnvFile(file, only) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i.exec(line);
    if (!m || m[1].startsWith('#')) continue;
    const [, key, raw] = m;
    if (only && !only.includes(key)) continue;
    if (process.env[key] !== undefined && process.env[key] !== '') continue;
    process.env[key] = raw.replace(/^(['"])(.*)\1$/, '$2');
  }
}

function parseArgs(argv) {
  const opts = { slug: undefined, fetch: true, contentOnly: false, fixture: undefined, vite: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--no-fetch') opts.fetch = false;
    else if (a === '--content-only') opts.contentOnly = true;
    else if (a === '--fixture') opts.fixture = argv[++i];
    else if (!opts.slug && !a.startsWith('-')) opts.slug = a.replace(/^site-/, '');
    else opts.vite.push(a);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));

if (!opts.slug) {
  const sitesDir = path.join(root, 'sites');
  const sites = existsSync(sitesDir) ? readdirSync(sitesDir).filter((d) => !d.startsWith('_')) : [];
  console.error('Usage: scripts/dev <site> [--no-fetch] [--fixture file] [vite options]');
  if (sites.length) console.error(`Sites: ${sites.join(', ')}`);
  process.exit(2);
}

const { slug } = opts;
const siteDir = path.join(root, 'sites', slug);
if (!existsSync(path.join(siteDir, 'package.json'))) {
  console.error(`No site found at sites/${slug}. Create one with: npm run new-site -- ${slug}`);
  process.exit(2);
}

loadEnvFile(path.join(root, '.env.local'));
loadEnvFile(path.join(root, 'cms', '.env'), ['BUILD_EXPORT_SECRET', 'PORT']);
const strapiUrl = process.env.STRAPI_URL || `http://127.0.0.1:${process.env.PORT || 1337}`;
const secret = process.env.BUILD_EXPORT_SECRET;

const contentFile = path.join(siteDir, '.generated', 'content.json');
const fixtureFile = opts.fixture ?? path.join(siteDir, 'fixtures', 'export.json');
const log = { info: (m) => console.log(m), warn: (m) => console.warn(m) };

async function refreshContent() {
  if (opts.fixture) {
    await runFetchContent({ slug, siteDir, fixture: opts.fixture, log });
    return;
  }
  try {
    await runFetchContent({ slug, siteDir, strapiUrl, secret, log });
  } catch (err) {
    if (!(err instanceof FetchContentError)) throw err;
    if (opts.contentOnly) throw err;
    console.error(`\n! Could not refresh content: ${err.message}`);
    if (existsSync(contentFile)) {
      console.error(
        '! Continuing with the content already on disk (start the CMS and run scripts/content to refresh).\n',
      );
    } else if (existsSync(fixtureFile)) {
      console.error(`! No content on disk yet; using ${path.relative(root, fixtureFile)}.\n`);
      await runFetchContent({ slug, siteDir, fixture: fixtureFile, log });
    } else {
      throw err;
    }
  }
}

try {
  if (opts.fetch || opts.contentOnly) await refreshContent();
  else if (!existsSync(contentFile)) {
    throw new FetchContentError('No content on disk yet. Run without --no-fetch once.');
  }
} catch (err) {
  if (err instanceof FetchContentError) {
    console.error(`\nFailed: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

if (opts.contentOnly) process.exit(0);

const require = createRequire(path.join(siteDir, 'package.json'));
const viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
console.log(
  `\nStarting ${slug} (Vite). Forms are mocked; the protected-section password is "demo".`,
);
const child = spawn(process.execPath, [viteBin, ...opts.vite], { cwd: siteDir, stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 0));
