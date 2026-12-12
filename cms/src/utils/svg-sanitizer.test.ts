import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_SVG_BYTES, SvgSanitizeError, isSvgFile, sanitizeSvg, scrubCss } from './svg-sanitizer';

const svg = (inner: string, attrs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"${attrs}>${inner}</svg>`;

describe('sanitizeSvg', () => {
  it('keeps the artwork of the seed logo intact', async () => {
    const source = fs.readFileSync(path.join(__dirname, '../../seed/assets/logo.svg'), 'utf8');
    const out = await sanitizeSvg(source);
    expect(out).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(out).toContain('viewBox="0 0 240 64"'); // case-sensitive attribute survives
    expect(out).toContain('fill="#1f3a5f"');
    expect(out).toContain('HARBORVIEW');
    expect(out).toContain('aria-label="Harborview Commons"');
  });

  it('removes scripts, event handlers and javascript: links', async () => {
    const out = await sanitizeSvg(
      svg(
        '<script>alert(1)</script><rect width="5" height="5" onclick="alert(2)" onload="alert(3)"/>' +
          '<a href="javascript:alert(4)"><circle r="2"/></a>',
      ),
    );
    expect(out).not.toMatch(/script|onclick|onload|javascript:|<a[ >]/i);
    expect(out).toContain('<rect');
  });

  it('removes foreignObject, animation and embedded HTML', async () => {
    const out = await sanitizeSvg(
      svg(
        '<foreignObject><iframe src="https://evil.example"></iframe></foreignObject>' +
          '<rect width="1" height="1"><set attributeName="onmouseover" to="alert(1)"/></rect>',
      ),
    );
    expect(out).not.toMatch(/foreignObject|iframe|<set|evil\.example/i);
  });

  it('drops remote references but keeps in-document and embedded-image ones', async () => {
    const out = await sanitizeSvg(
      svg(
        '<defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs>' +
          '<use href="#g"/><use xlink:href="https://evil.example/x.svg#a" xmlns:xlink="http://www.w3.org/1999/xlink"/>' +
          '<image href="https://evil.example/track.png"/>' +
          '<image href="data:image/png;base64,iVBORw0KGgo="/>',
      ),
    );
    expect(out).not.toContain('evil.example');
    expect(out).toContain('href="#g"');
    expect(out).toContain('data:image/png;base64');
  });

  it('strips XML declarations, doctypes and entities (XXE / entity expansion)', async () => {
    const out = await sanitizeSvg(
      '<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>' +
        svg('<text>&x;</text>'),
    );
    expect(out).not.toMatch(/DOCTYPE|ENTITY|<\?xml|passwd/);
  });

  it('neutralizes CSS that fetches or imports, but keeps styling', async () => {
    const out = await sanitizeSvg(
      svg(
        '<style>@import url(https://evil.example/a.css); .a{fill:#c8553d} .b{fill:url(https://evil.example/p)}</style>' +
          '<rect class="a" style="fill:#fff;background:url(https://evil.example/t.png)" width="1" height="1"/>',
      ),
    );
    expect(out).not.toContain('evil.example');
    expect(out).toContain('fill:#c8553d');
    expect(out).toContain('fill:#fff');
  });

  it('always produces a standalone document (namespace declared, valid XML entities)', async () => {
    const out = await sanitizeSvg('<svg viewBox="0 0 1 1"><text>a\u00a0b &amp; c</text></svg>');
    expect(out).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(out).not.toContain('&nbsp;');
  });

  it('rejects input that is not an SVG', async () => {
    await expect(sanitizeSvg('<html><body>hi</body></html>')).rejects.toThrow(SvgSanitizeError);
    await expect(sanitizeSvg('<script>alert(1)</script>')).rejects.toThrow(SvgSanitizeError);
    await expect(sanitizeSvg(Buffer.from([0x1f, 0x8b, 0x08, 0x00]))).rejects.toThrow(
      SvgSanitizeError,
    );
  });

  it('rejects oversized files with an actionable message', async () => {
    const big = svg(`<desc>${'x'.repeat(MAX_SVG_BYTES)}</desc>`);
    await expect(sanitizeSvg(big)).rejects.toThrow(/limited to 512 KB/);
  });
});

describe('scrubCss', () => {
  it('refuses CSS escapes that could hide url()', () => {
    expect(scrubCss('fill:\\75 rl(https://evil.example)')).toBe('');
  });
});

describe('isSvgFile', () => {
  it('detects by mime type or extension', () => {
    expect(isSvgFile({ mimetype: 'image/svg+xml' })).toBe(true);
    expect(isSvgFile({ originalFilename: 'Logo.SVG', mimetype: 'application/octet-stream' })).toBe(
      true,
    );
    expect(isSvgFile({ mimetype: 'image/png', originalFilename: 'logo.png' })).toBe(false);
  });
});
