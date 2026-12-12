import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  FetchContentError,
  assertSafeSvg,
  buildContent,
  fetchExport,
  sanitizeRichText,
  validateExport,
} from './lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fixturePath = path.join(root, 'sites', 'sample-property', 'fixtures', 'export.json');
const silent = { info: () => undefined, warn: () => undefined };

describe('sanitizeRichText', () => {
  it('removes scripts, event handlers and javascript: URLs but keeps formatting', () => {
    const out = sanitizeRichText(
      '<h2 onclick="x()">Hi</h2><p>Text <a href="javascript:alert(1)">bad</a> <a href="https://ok.example">ok</a></p><script>alert(1)</script><iframe src="https://evil.example"></iframe>',
    );
    expect(out).not.toMatch(/script|onclick|javascript:|iframe/i);
    expect(out).toContain('<h2>Hi</h2>');
    expect(out).toContain('https://ok.example');
  });
});

describe('assertSafeSvg', () => {
  const svg = (inner: string) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4">${inner}</svg>`);

  it('accepts ordinary artwork, including text that happens to contain "on"', () => {
    expect(() =>
      assertSafeSvg(
        svg('<style>.a{fill:#fff}</style><text class="a">Live on air = fun</text><use href="#a"/>'),
        'logo.svg',
      ),
    ).not.toThrow();
  });

  it.each([
    ['a script element', '<script>alert(1)</script>'],
    ['an event handler', '<rect onload="alert(1)"/>'],
    ['foreignObject', '<foreignObject><p>x</p></foreignObject>'],
    ['a javascript: link', '<use href="javascript:alert(1)"/>'],
    ['an entity declaration', '<!DOCTYPE svg [<!ENTITY x "y">]>'],
  ])('rejects %s with a message that names the file', (_name, inner) => {
    expect(() => assertSafeSvg(svg(inner), 'logo.svg')).toThrow(/logo\.svg contains/);
  });

  it('rejects files that are not SVG at all', () => {
    expect(() => assertSafeSvg(Buffer.from('<html></html>'), 'logo.svg')).toThrow(
      /not a valid SVG/,
    );
  });
});

describe('fetchExport', () => {
  it('explains missing configuration instead of throwing a stack trace', async () => {
    await expect(fetchExport({ strapiUrl: '', secret: 'x', slug: 'a' })).rejects.toThrow(
      FetchContentError,
    );
    await expect(
      fetchExport({ strapiUrl: 'http://127.0.0.1:1', secret: '', slug: 'a' }),
    ).rejects.toThrow(/BUILD_EXPORT_SECRET/);
  });
});

describe.skipIf(!existsSync(fixturePath))('sample-property fixture', () => {
  let raw: unknown;
  let tmp: string;

  beforeAll(async () => {
    raw = JSON.parse(await readFile(fixturePath, 'utf8'));
    tmp = await mkdtemp(path.join(os.tmpdir(), 'perch-fetch-'));
  });
  afterAll(async () => {
    await rm(tmp, { recursive: true, force: true });
  });

  it('validates', () => {
    expect(() => validateExport(raw)).not.toThrow();
  });

  it('rejects a protected block without server configuration', () => {
    const broken = structuredClone(raw) as { server: { protectedBlocks: Record<string, unknown> } };
    broken.server.protectedBlocks = {};
    expect(() => validateExport(broken)).toThrow(/protected/i);
  });

  it('rejects duplicate block ids', () => {
    const broken = structuredClone(raw) as { public: { sections: { blocks: { id: string }[] }[] } };
    const blocks = broken.public.sections.flatMap((s) => s.blocks);
    blocks[1]!.id = blocks[0]!.id;
    expect(() => validateExport(broken)).toThrow(/Duplicate block id/);
  });

  it('writes content, server config and local media, with no CMS URLs left behind', async () => {
    const outDir = path.join(tmp, '.generated');
    const publicDir = path.join(tmp, 'public');
    const { site } = await buildContent({
      raw,
      fixtureDir: path.dirname(fixturePath),
      outDir,
      publicDir,
      log: silent,
    });

    const content = await readFile(path.join(outDir, 'content.json'), 'utf8');
    expect(content).not.toMatch(/\/uploads\//);
    expect(content).not.toContain('passwordHash');

    const server = JSON.parse(await readFile(path.join(outDir, 'server.json'), 'utf8')) as {
      protectedBlocks: Record<string, { passwordHash: string }>;
    };
    expect(Object.values(server.protectedBlocks)[0]?.passwordHash).toMatch(/^\$2[aby]\$/);

    // The sample site uses an SVG logo: it is copied as a safe, correctly-typed local file.
    const logo = (site as { logo: { url: string } }).logo;
    expect(logo.url).toMatch(/^media\/[0-9a-f]{10}-.*\.svg$/);
    expect(await readFile(path.join(publicDir, logo.url), 'utf8')).toMatch(/^<svg\s/);

    const hero = site.sections
      .flatMap((s: { blocks: unknown[] }) => s.blocks)
      .find((b: { type: string }) => b.type === 'hero');
    expect((hero as { image: { url: string } }).image.url).toMatch(/^media\//);
    expect(existsSync(path.join(publicDir, (hero as { image: { url: string } }).image.url))).toBe(
      true,
    );
  });
});
