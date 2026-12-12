# Property sites platform

One Strapi CMS manages the content of many property websites. Each site is a fast, single-page,
statically built React app (Vite, MUI, GSAP) deployed to ordinary LAMP hosting. The only dynamic
parts, the contact form and the password-protected documents, are tiny PHP files that the build
generates and ships next to the static files. No Docker, Node or database is needed on the web host.

```mermaid
flowchart LR
  Editors -->|edit| Strapi[(Strapi CMS)]
  Admin -->|run workflow| GHA[GitHub Actions]
  GHA -->|GET /api/build-export/:slug| Strapi
  GHA --> Build["fetch-content → vite build → generate-php"]
  Build -->|rsync over SSH| Host[LAMP host]
  Host --- Static["index.html + assets"]
  Host --- PHP["api/*.php (mail, password, downloads)"]
```

## What is in the box

| Path                  | What it is                                                                                         |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `cms/`                | Strapi 5 project: content model, build-export endpoint, demo seed. Not an npm workspace.           |
| `packages/theme`      | Theme schema (zod), contrast checks, motion tokens, MUI theme factory.                             |
| `packages/content`    | Zod schema for the site content and for the server-only config; the contract between CMS and site. |
| `packages/ui`         | Shell (header, full-screen menu, scroll-spy, deep links), the seven blocks, Storybook.             |
| `packages/server-php` | The PHP handlers (`contact`, `token`, `unlock`, `download`) with PHPUnit and PHPStan.              |
| `tools/fetch-content` | Pulls the export from Strapi, validates, sanitizes, downloads media, writes `.generated/`.         |
| `tools/generate-php`  | Copies the handlers into `dist/api` and generates config, `.htaccess` files and the CSP.           |
| `tools/build-site`    | Runs the three build steps for one site.                                                           |
| `tools/vite-site`     | Shared Vite config used by every site (including a mock API for `vite dev`).                       |
| `tools/new-site`      | Scaffolds `sites/<slug>` from `sites/_template`.                                                   |
| `tools/llm`           | Optional developer helper that drafts files with a local llama.cpp server.                         |
| `sites/_template`     | The starting point for a new site (clean, flat, full-bleed imagery).                               |
| `sites/<slug>`        | One folder per property site, each with its own theme override and build.                          |
| `.github/workflows`   | `ci.yml` (every PR) and `deploy.yml` (manual, per site).                                           |

## Quick start

Requirements: Node 20.19+ (24 recommended). PHP 8.1+ is only needed to run the PHP checks locally;
CI always runs them.

```bash
npm install                      # also installs git hooks (husky)

# 1. Start the CMS with a demo site
cd cms
cp .env.example .env             # then fill in the secrets (see the comments in the file)
npm install
SEED_DEMO=true npm run develop   # http://localhost:1337/admin, create the first admin user
cd ..

# 2. Work on a site against the live CMS
scripts/dev sample-property      # fetches content from the local CMS, starts Vite
scripts/content sample-property  # later: re-pull content after editing in Strapi
# Windows: npm run dev -- sample-property

# 3. Or build everything without a CMS, from the committed fixture
npm run build:fixture -w @perch/site-sample-property
```

Storybook, with the same themes the sites use and a theme switcher in the toolbar:

```bash
npm run storybook
```

## Everyday commands

| Command                           | Purpose                                                           |
| --------------------------------- | ----------------------------------------------------------------- |
| `npm run lint` / `npm run format` | ESLint (including jsx-a11y) and Prettier.                         |
| `npm run typecheck`               | `tsc` in every workspace, plus PHPStan level 8.                   |
| `npm test`                        | Vitest (theme, content, tools, every story with axe) and PHPUnit. |
| `npm run build-storybook`         | Static Storybook in `packages/ui/storybook-static`.               |
| `npm run new-site -- <slug>`      | Create a new site. See [adding a site](docs/adding-a-site.md).    |
| `npm run build:site -- <slug>`    | Full build of one site (needs `STRAPI_URL`, secret).              |

## Documentation

- [Adding a site](docs/adding-a-site.md)
- [Editor guide](docs/editor-guide.md) for the people who write the content
- [Deployment](docs/deployment.md) including the one-time server setup and the secrets to configure
- [Architecture notes and trade-offs](docs/architecture.md)

## Conventions

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/) (enforced by commitlint).
  Use scopes such as `ui`, `theme`, `cms`, `php`, `tools`, `site-<slug>`.
- **Branches**: short-lived feature branches into `main`; `main` is always buildable. CI must pass.
- **Ownership**: `.github/CODEOWNERS` routes CMS, PHP and workflow changes to the platform team.
  Replace the placeholder team name before you push.
- **Dependencies** are kept current by Dependabot (npm weekly, including `cms/`; Composer and Actions monthly).
- **Content contract**: any change to what the CMS exports starts in `packages/content/src/schema.ts`.
  The build validates the export against it and fails with a readable message when it does not match.

## Security at a glance

- The CMS is never exposed to site visitors. Sites contain content only; the Strapi URL is not in the output.
- `GET /api/build-export/:slug` is the only route that returns private data (recipient emails, password
  hashes). It requires a bearer secret (compared in constant time) and answers 503 until a long secret is
  configured. Serve the CMS over HTTPS and consider restricting that route to GitHub's runners or adding
  rate limiting at your proxy.
- Passwords are stored by editors in plain text in Strapi (so they can be read back and shared) but are
  exported as bcrypt hashes. Only the hash is ever deployed.
- Unlocking sets a signed, `HttpOnly`, `SameSite=Strict` cookie. Protected files are streamed by
  `api/download.php` from a deny-all folder; they have no public URL on the web host.
- The contact form has a hidden honeypot field, a signed time-trap token, per-IP rate limiting, an
  origin check, strict server-side validation and optional Cloudflare Turnstile.
- Rich text is sanitized at build time. The generated CSP restricts scripts to the site itself and
  frames to Google Maps (and Turnstile when enabled).
- See [docs/deployment.md](docs/deployment.md#what-editors-should-know-about-protected-files) for the
  limits of protected files uploaded to Strapi.
