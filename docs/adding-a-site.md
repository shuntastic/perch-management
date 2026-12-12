# Adding a site

A site is one Strapi **Site** entry plus one folder under `sites/`. The two are tied together by the
**slug**: the folder name must equal the Site's slug in Strapi.

## 1. Create the content in Strapi

1. **Content Manager → Site → Create new entry.** Fill in name, slug (lowercase, hyphens), domain
   (without `https://`), logo, favicon, SEO text, footer text.
2. **Contact email** (the form's recipients; comma-separate several) and **mail from** (an address on
   the site's own domain, so SPF/DKIM pass). Both are private: they never reach the browser.
3. Pick the colors, fonts and motion in the **Theme** component. The build prints a warning if a
   color pair fails WCAG contrast (for example buttons whose text would be hard to read).
4. Create **Sections** (Home, About, Residents, Directory, Contact, or your own). Each has a slug
   that becomes the share link (`https://example.com/#directory`), a menu label, an order and a list
   of blocks. See the [editor guide](editor-guide.md).
5. **Publish** the Site and its Sections. Drafts are never exported.

## 2. Create the front-end folder

```bash
npm run new-site -- harborview     # creates sites/harborview from sites/_template
npm install                        # links the new workspace
```

This gives you:

```
sites/harborview/
  index.html            title and meta tags are injected at build time from the CMS
  vite.config.ts        one line: createSiteConfig({ siteDir })
  src/main.tsx          mounts <SiteApp> with the generated content
  src/theme.override.ts code-level theme tweaks, applied on top of the CMS theme
  package.json          scripts: content, dev, build, build:fixture, preview
```

Per-site customization has three levels, from least to most invasive:

1. **Theme in the CMS**: colors, fonts, radius, motion preset, header style. Editors can change these.
2. **`theme.override.ts`**: anything in the theme schema that should be fixed in code.
3. **Site-specific code**: add components under `sites/<slug>/src` and compose them in `main.tsx`. Prefer
   improving `packages/ui` when the change would help every site.

## 3. Build it locally

With the CMS running in another terminal (`npm run dev:cms`):

```bash
scripts/dev harborview             # fetch content from the CMS, then start Vite with live reload
scripts/content harborview         # later: refresh content after editing in Strapi (Vite reloads)
```

`scripts/dev` also accepts `site-harborview`, `--no-fetch` (skip the fetch), and passes any other option to Vite (for example
`--port 5174 --open`). Forms are mocked in dev and the protected-section password is `demo`. On Windows, use the npm aliases
`npm run dev -- harborview` and `npm run content -- harborview`.

It finds the CMS at `STRAPI_URL` (default `http://127.0.0.1:1337`, or the `PORT` in `cms/.env`) and reads `BUILD_EXPORT_SECRET`
from the environment, a gitignored `.env.local` in the repo root, or `cms/.env`. If the CMS is not reachable it keeps the content
already on disk, or falls back to `fixtures/export.json` if there is none.

A production build, as the deploy workflow runs it:

```bash
export STRAPI_URL=http://127.0.0.1:1337
export BUILD_EXPORT_SECRET=...                 # same as in cms/.env
npm run build -w @perch/site-harborview        # full production build into sites/harborview/dist
```

To test the PHP handlers for real, serve the build with PHP's built-in server:

```bash
php -S 127.0.0.1:8080 -t sites/harborview/dist
```

Add a `dist/api/private/config.local.php` containing
`return ['allowedOrigins' => ['http://127.0.0.1:8080'], 'mailTransport' => 'file', 'minSubmitSeconds' => 2];`
and messages will be written to `dist/api/private/state/outbox/` instead of being emailed.

## 4. Create the GitHub environment

In the repository settings create an **Environment** named exactly like the slug and add the secrets
listed at the top of [`deploy.yml`](../.github/workflows/deploy.yml). Details are in
[deployment](deployment.md).

## 5. Optional: a CMS-free fixture

`node tools/fetch-content/make-fixture.mjs <slug>` snapshots a site's export and assets into
`sites/<slug>/fixtures`. Builds from a fixture need no CMS (`npm run build:fixture -w ...`), which
is what CI does for `sample-property`. Only commit fixtures made from demo content: they contain the
bcrypt hash of the demo password.

## Removing a site

Delete the folder, unpublish or delete the Site in Strapi, and remove the GitHub environment.
The files already on the web host are not touched; remove them there.
