# Architecture notes

Decisions worth knowing before changing things, and the trade-offs behind them.

## Static build, content at build time

Sites are plain static files. Strapi is read only while building. Benefits: the web host needs no runtime other than PHP for two
small endpoints, pages load fast and cannot be taken down by CMS outages, and the CMS never needs to be reachable by visitors.
Cost: publishing means running the deploy workflow. That is intentional: a human decides when a change goes live.

## One monorepo

Sites share the UI, theme and tooling, so a fix lands in every site at the next deploy and Storybook documents exactly what ships.
Isolation between sites is by folder, build and GitHub Environment (separate credentials), not by repository.
`cms/` is outside the npm workspaces on purpose: Strapi has a large dependency tree of its own and keeping it out avoids hoisting
conflicts. It has its own lockfile and CI job.

## The content contract

`packages/content/src/schema.ts` is the only definition of what a site consumes. Strapi's `build-export` endpoint produces it; the build
validates it with zod and stops with a readable message otherwise. Two shapes come out of the endpoint:

- `public`: content for the browser bundle.
- `server`: recipients, password hashes and the protected links; written only into `api/private/config.php`.

## Why PHP for the two dynamic features

The host is LAMP, so PHP is free. The handlers live in `packages/server-php` as reviewed, tested source (PHPUnit, PHPStan level 8, no
Composer runtime dependencies). The build does not generate logic, only a **config file** (`api/private/config.php`) and
`.htaccess` files, which keeps the security-sensitive code static and testable. Config values are written with a strict literal
serializer (`phpExport`) that escapes quotes and backslashes and rejects NUL bytes, so CMS content cannot inject PHP.

## Spam defence in layers (contact form)

1. Hidden honeypot field (`company_url`) that humans never fill in.
2. Signed time-trap token: a submission arriving faster than `minSubmitSeconds` after the token was issued is rejected.
3. Per-IP and per-form rate limits using `flock`-protected files.
4. Origin and Referer check against the site's domain.
5. Strict server-side validation, header-injection safe mail building.
6. Optional Cloudflare Turnstile (set the public key in the CMS and the secret in `config.local.php`).

## Passwords

Editors type the password into Strapi in plain text (it is a private field), and the export hashes it with bcrypt. Only the hash
leaves Strapi. Unlock sets a one-hour signed cookie that is bound to the current hash, so deploying with a changed password revokes
earlier access. Wrong-password attempts are rate limited.

## SVG uploads (logos)

SVG is allowed in the Strapi media library, mainly for logos. It is XML that can carry scripts, so it is treated as untrusted at
every layer instead of trusting any single one:

1. **Upload (Strapi).** `src/extensions/upload/strapi-server.ts` wraps the upload plugin's `upload` and `replace` services, which every
   path uses (admin panel, content API, seed). Each SVG is rewritten by DOMPurify (`src/utils/svg-sanitizer.ts`): no scripts, event
   handlers, links, animation, `foreignObject`, DTD/entities, or references other than `#id` and small embedded rasters; CSS that fetches
   remote files is neutralized; the result is a standalone, namespaced SVG. Files over 512 KB are refused with a message in the admin panel.
2. **Serving (Strapi and the site host).** SVGs are sent with `Content-Security-Policy: default-src 'none'; sandbox` and `nosniff`
   (`src/middlewares/svg-headers.ts` and `media/.htaccess`), so one opened directly is an inert picture.
3. **Build (`tools/fetch-content`).** `assertSafeSvg` fails the build if a downloaded SVG still contains active content, which stops a
   file that bypassed the upload path from reaching the live domain.
4. **Render.** The logo is always an `<img>` (never inlined), so the browser runs no script from it. The trade-off is that the artwork
   cannot be recolored with CSS, hence "light artwork" and "outline text" in the editor guide.

The social sharing image cannot be an SVG (previews would be blank); this is validated when saving the Site and again at export.

## Motion and accessibility

GSAP drives the scroll-spy, reveal animations, gallery transitions and menu. All of it is disabled or reduced to instant changes under
`prefers-reduced-motion`, and the autoplay gallery cannot autoplay in that case. Other decisions:

- Skip link, one `h1`, labelled landmarks, visible focus outline from the theme, hash links that move focus to the section.
- The menu is a MUI `Modal`, which traps focus and restores it on close.
- Theme colors are checked at build time against WCAG AA ratios (4.5:1 for text, 3:1 for control boundaries).
- Every story is rendered with axe-core in CI.

## Theme

`ThemeSchema` has sensible defaults, so an almost empty theme in the CMS still renders. Merge order: schema defaults, CMS theme,
`sites/<slug>/src/theme.override.ts`. The header is transparent over a hero image and solid elsewhere. Logos should be light artwork
so they read on both dark and image backgrounds; a dark logo needs a theme with `header.style = solid` and a light primary color.

Code-only options (set in `theme.override.ts`, not exposed in the CMS): `header.style = 'transparent-then-white'` (no background at the
top of the page, white with dark text once scrolled; the logo must read on white), `header.menuButton = 'icon'` (hamburger icon only)
`typography.h1MaxSize` (rem; upper bound of the hero title's fluid size, default 5.5) and `layout.centerContent` (centers narrow
columns such as single-column text and the password form on the page; text inside stays left-aligned) and `gallery.controls = 'centered'`
(centered dots with borderless previous/next arrows on either side).

## Local model helper

`tools/llm` talks to a local llama.cpp server (default `http://127.0.0.1:64667/v1`, override with `LLM_BASE_URL`/`LLM_MODEL`) to draft
files or answer questions during development. It is deliberately not part of the build: output must be reviewed by a person, and
builds must be reproducible and offline-capable.

## Known limitations and follow-ups

- Strapi Community has no per-site editor permissions (see [deployment](deployment.md)).
- Files uploaded to Strapi have public URLs on the CMS host (see [deployment](deployment.md)).
- A browser-level end-to-end test (Playwright against `php -S`) would complement the existing jsdom and PHP integration tests.
- The mapper that turns Strapi data into the export has no automated tests yet; it is covered by the build's schema validation and
  by the end-to-end flow with the demo seed.
- The JavaScript bundle is a single chunk (about 200 KB gzipped, mostly MUI, GSAP and React). Splitting the menu and blocks that
  are not on every page is a possible optimization.
