#!/usr/bin/env node
// Usage: npm run new-site -- <slug>
// Copies sites/_template to sites/<slug> and substitutes the slug.
import { cp, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const slug = process.argv[2];

if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug === '_template') {
  console.error('Usage: npm run new-site -- <slug>   (lowercase letters, numbers, hyphens)');
  process.exit(2);
}

const from = path.join(root, 'sites', '_template');
const to = path.join(root, 'sites', slug);
if (existsSync(to)) {
  console.error(`sites/${slug} already exists.`);
  process.exit(1);
}

await cp(from, to, {
  recursive: true,
  filter: (src) => !/[\\/](node_modules|dist|\.generated)([\\/]|$)/.test(src),
});

async function substitute(dir) {
  for (const name of await readdir(dir)) {
    const p = path.join(dir, name);
    if ((await stat(p)).isDirectory()) {
      await substitute(p);
    } else if (/\.(json|md|ts|tsx|html|mjs)$/.test(name)) {
      const text = await readFile(p, 'utf8');
      if (text.includes('__site_slug__'))
        await writeFile(p, text.replaceAll('__site_slug__', slug));
    }
  }
}
await substitute(to);

console.log(`Created sites/${slug}

Next steps:
  1. npm install
  2. In Strapi, create a Site whose slug is "${slug}" and add its sections.
  3. npm run build -w @perch/site-${slug}      (set STRAPI_URL and BUILD_EXPORT_SECRET)
  4. Add a GitHub Environment named "${slug}" with the deploy secrets (see docs/deployment.md).`);
