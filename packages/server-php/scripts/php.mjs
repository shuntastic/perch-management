// Runs PHP tooling from whichever source is available:
//   1. .tools/ (portable php + phars installed in the repo root)
//   2. php / vendor/bin on PATH (CI via setup-php + composer install)
// Skips with a clear message (exit 0) when PHP is absent, unless CI=true, where it fails.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(pkgDir, '..', '..');
const tools = join(root, '.tools');
const isWin = process.platform === 'win32';

const localPhp = join(tools, 'php', isWin ? 'php.exe' : 'php');
const php = existsSync(localPhp) ? localPhp : 'php';

function have(cmd, args = ['-v']) {
  return spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;
}

if (!have(php)) {
  const msg = 'PHP not found. Install PHP 8.1+ (or run the repo bootstrap) to run PHP checks.';
  if (process.env.CI) {
    console.error(msg);
    process.exit(1);
  }
  console.warn(`[server-php] ${msg} Skipping.`);
  process.exit(0);
}

function tool(name, vendorBin) {
  const phar = join(tools, `${name}.phar`);
  if (existsSync(phar)) return [php, [phar]];
  const vendor = join(pkgDir, 'vendor', 'bin', vendorBin);
  if (existsSync(vendor)) return [php, [vendor]];
  return null;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: pkgDir });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function phpFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? phpFiles(p) : e.name.endsWith('.php') ? [p] : [];
  });
}

const mode = process.argv[2];
if (mode === 'lint') {
  for (const f of phpFiles(join(pkgDir, 'src'))) run(php, ['-l', f]);
} else if (mode === 'test') {
  const t = tool('phpunit', 'phpunit');
  if (!t) {
    console.error('[server-php] phpunit not found (.tools/phpunit.phar or composer install).');
    process.exit(process.env.CI ? 1 : 0);
  }
  run(t[0], [...t[1], ...process.argv.slice(3)]);
} else if (mode === 'analyse') {
  const t = tool('phpstan', 'phpstan');
  if (!t) {
    console.error('[server-php] phpstan not found (.tools/phpstan.phar or composer install).');
    process.exit(process.env.CI ? 1 : 0);
  }
  run(t[0], [...t[1], 'analyse', '--memory-limit=512M', '--no-progress']);
} else {
  console.error('Usage: php.mjs lint|test|analyse');
  process.exit(2);
}
