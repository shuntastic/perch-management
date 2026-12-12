# Deployment

Sites are deployed by the **Deploy site** workflow (`.github/workflows/deploy.yml`). It only runs when an
administrator starts it from the Actions tab: choose the site slug, leave **Dry run** ticked to preview,
untick it to publish.

## What the workflow does

1. Validates the slug, checks out the repo, installs dependencies.
2. Builds: pulls published content from Strapi, validates it, downloads media, runs Vite, generates the PHP
   handlers and `.htaccess` files.
3. Lints the generated PHP and refuses to continue if the CMS secret or a `config.local.php` ended up in the output.
4. Uploads with `rsync` over SSH in two passes. The first uploads everything except `index.html`, the second
   uploads `index.html` and deletes files that are no longer part of the site. Visitors therefore never see a page
   that points at assets which are not there yet.
5. Runs post-deploy checks (if `SITE_URL` is set): the home page and token endpoint respond, and the private
   files (`api/private/config.php`, `api/lib/Config.php`) are **not** publicly readable.

Files that only exist on the server are never overwritten or deleted: `api/private/config.local.php` and
`api/private/state/` (rate-limit counters, the signing key, queued messages).

## One-time setup per repository

Create a GitHub **Environment** per site, named exactly like the slug. Add:

| Secret                | Value                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------ |
| `STRAPI_URL`          | `https://cms.example.com`, no trailing slash                                               |
| `BUILD_EXPORT_SECRET` | Same value as in the CMS environment. At least 24 characters, generated randomly.          |
| `SSH_HOST`            | Web host name                                                                              |
| `SSH_USER`            | Deploy user, ideally with access only to this site's directory                             |
| `SSH_KEY`             | Private key in OpenSSH format; give the matching public key to the deploy user             |
| `SSH_KNOWN_HOSTS`     | Output of `ssh-keyscan -t ed25519 <host>`. Pinning the host key prevents man-in-the-middle |
| `DEPLOY_PATH`         | Absolute web root, e.g. `/var/www/example.com/public_html`                                 |

Optional environment **variables**: `SSH_PORT` (default 22) and `SITE_URL` (`https://example.com`, enables the post-deploy checks).

Tips:

- Add **required reviewers** to the environment if production deploys should need a second approval.
- Use a dedicated SSH key per site. Rotating one site's key then affects nothing else.
- Restrict the key in `authorized_keys` (for example with `from="<GitHub runner ranges>"` if your host allows it, or at least
  `no-agent-forwarding,no-port-forwarding,no-X11-forwarding`).

## One-time setup per web server

Requirements: Apache 2.4 (`mod_headers` is recommended for the security and caching headers; `mod_deflate` and `mod_expires`
are optional), PHP 8.1+ with `json`, `mbstring`, `openssl` and `curl` (curl is only used for Cloudflare Turnstile), and SSH
access with `rsync`. No Node, database or Composer is needed on the host.

1. **Document root** points at the site folder (`DEPLOY_PATH`).
2. **`AllowOverride`** must be `All` (or at least `AuthConfig FileInfo Indexes Options Limit`) for that directory. The
   generated `.htaccess` files are what hide `api/private/`, `api/lib/` and dotfiles. Verify after the first deploy:
   `https://example.com/api/private/config.php` and `https://example.com/api/lib/Config.php` must return **403 or 404**,
   never 200. The workflow checks this for you when `SITE_URL` is set.
3. **Create `api/private/config.local.php`** on the server (copy `config.local.example.php` from the same folder) and
   set what belongs to this server only:
   - `smtp`: strongly recommended. PHP's `mail()` works on many hosts but is often spam-filtered. Use the host's SMTP
     relay or a transactional email service.
   - `turnstileSecret`: only if you enabled Cloudflare Turnstile (the public site key is a field on the Site in Strapi).
   - `secret`: optional 64+ character random string used to sign form tokens and access cookies. If omitted, one is generated into
     `api/private/state/secret.key` on first use.
   - `trustedProxyHeader`: only if the site is behind a proxy or CDN you control (for example `HTTP_CF_CONNECTING_IP`), so rate
     limits see the visitor's address rather than the proxy's.
     Make `api/private/state/` writable by the PHP user (`chmod 700` owned by that user is ideal).
4. **HTTPS only.** Cookies are marked `Secure` when HTTPS is detected (set `'forceSecureCookies' => true` in
   `config.local.php` if TLS is terminated at a proxy that PHP cannot see). Once the site is HTTPS only, enable the
   `Strict-Transport-Security` header line in the generated root `.htaccess` (it is included, commented out).
5. **Email authentication.** Set SPF, DKIM and DMARC for the domain you put in the Site's _mail from_ field,
   otherwise contact messages may land in spam.

## Rollback

Run the workflow again from an earlier Git commit: choose the commit's branch or tag in the "Use workflow from" dropdown. Content
comes from Strapi at build time, so a rollback restores the earlier **code**, not earlier content. To restore earlier content,
revert it in Strapi (it keeps draft and published versions) and deploy again.

## What editors should know about protected files

Protected files are stored in Strapi's media library and copied to the web host at deploy time, into a folder no web request can
read directly (`api/private/files`). Visitors reach them only through `api/download.php` after entering the password.

The CMS is the weak point: **an uploaded file has a public URL on the CMS host**, and Strapi does not support private media
out of the box. The URL is never published on the website, but anyone who obtains it could open the file. Mitigations:

- Keep the CMS address out of public pages (the site never links to it) and put the CMS behind HTTPS and, if possible, an
  IP allow-list or SSO for `/uploads`.
- Do not upload documents whose exposure would be harmful. Link to a service with real access control instead.
- Use a private storage provider for Strapi's Upload plugin (for example S3 with signed URLs) if you need stronger guarantees; the
  build already downloads files with a plain GET, so signed URLs would need a small change in `tools/fetch-content`.

## Strapi hosting notes

Strapi itself is deployed separately (any Node host, a container platform, or Strapi Cloud). It is the only component that needs a
database. Required environment: the standard `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`,
`JWT_SECRET`, `ENCRYPTION_KEY`, plus `BUILD_EXPORT_SECRET`. Leave `SEED_DEMO` unset in production. Back up the database and
the uploads folder; they are the only copy of the content.

Strapi's Community Edition has no per-site editor permissions. All editors with access to Content Manager can edit every site. If
different people must be confined to different properties, run separate Strapi instances, or use Strapi's paid role features.
