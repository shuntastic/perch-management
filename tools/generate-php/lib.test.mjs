import { describe, expect, it } from 'vitest';
import { MEDIA_HTACCESS, buildCsp, phpExport, renderConfigPhp } from './lib.mjs';

describe('phpExport', () => {
  it('escapes quotes and backslashes so values cannot break out of the literal', () => {
    const out = phpExport("it's a \\ test'; system('x'); //");
    expect(out).toBe("'it\\'s a \\\\ test\\'; system(\\'x\\'); //'");
  });

  it('serializes nested arrays and maps, dropping undefined', () => {
    const out = phpExport({ a: [1, 'b', true, null], c: { d: undefined, e: 'x' } });
    expect(out).toContain("'a' => [");
    expect(out).toContain("'e' => 'x'");
    expect(out).not.toContain("'d'");
  });

  it('rejects NUL bytes', () => {
    expect(() => phpExport('a\u0000b')).toThrow();
  });
});

describe('renderConfigPhp', () => {
  const server = {
    siteSlug: 'demo',
    siteName: "Demo's Place",
    allowedOrigins: ['https://demo.example'],
    mail: { from: 'noreply@demo.example', defaultTo: ['a@demo.example'] },
    contactBlocks: {
      b1: {
        to: ['a@demo.example'],
        fields: { name: true, email: true, phone: false, message: true },
      },
    },
    protectedBlocks: {
      b2: {
        passwordHash: '$2b$10$' + 'a'.repeat(53),
        links: [
          { id: 'l1', label: 'Rules', type: 'url', url: 'https://example.com/r' },
          {
            id: 'l2',
            label: 'Doc',
            type: 'file',
            file: {
              url: 'http://cms/uploads/x.pdf',
              path: 'b2/l2-x.pdf',
              name: 'x.pdf',
              mime: 'application/pdf',
            },
          },
        ],
      },
    },
  };

  it('emits a PHP file with the hash, and never the CMS file URL', () => {
    const php = renderConfigPhp(server);
    expect(php.startsWith('<?php')).toBe(true);
    expect(php).toContain("'passwordHash' => '$2b$10$");
    expect(php).toContain("'path' => 'b2/l2-x.pdf'");
    expect(php).not.toContain('http://cms/uploads');
    expect(php).toContain("Demo\\'s Place");
  });
});

describe('buildCsp', () => {
  it('only allows Turnstile when a site key is configured', () => {
    expect(buildCsp({})).not.toContain('challenges.cloudflare.com');
    expect(buildCsp({ turnstileSiteKey: 'k' })).toContain('challenges.cloudflare.com');
  });
});

describe('MEDIA_HTACCESS', () => {
  it('serves SVG with the right type and a no-script, no-network policy', () => {
    expect(MEDIA_HTACCESS).toContain('AddType image/svg+xml .svg');
    expect(MEDIA_HTACCESS).toMatch(/FilesMatch "\\.svg\$"/);
    expect(MEDIA_HTACCESS).toContain("default-src 'none'");
    expect(MEDIA_HTACCESS).toContain('sandbox');
    expect(MEDIA_HTACCESS).toContain('max-age=2592000'); // still cached for 30 days
  });
});
