// Installs git hooks only inside a git checkout and when husky is available (not in CI).
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

if (process.env.CI || !existsSync('.git')) process.exit(0);
try {
  execSync('npx --no-install husky', { stdio: 'ignore' });
} catch {
  // husky not installed yet; ignore
}
