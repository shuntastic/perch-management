/**
 * Server-side SVG sanitizer.
 *
 * SVG is XML that can carry <script>, event handlers, external references and animation tricks.
 * In an <img> tag none of that runs, but the file is also reachable by direct URL on the CMS origin
 * (media library "open", copied links), where an unsanitized SVG becomes stored XSS. So every SVG is
 * rewritten against an allow-list *before* it is stored, and what is stored is what editors see.
 *
 * Built on DOMPurify (the de-facto standard) with a few extra rules for things DOMPurify allows by
 * default but a logo never needs: links, animation, remote references and CSS that fetches.
 */
import createDOMPurify from 'dompurify';
import type { DOMPurify } from 'dompurify';

/** A logo is a few KB. Anything near this limit is a mis-exported illustration or a trap. */
export const MAX_SVG_BYTES = 512 * 1024;

/** Thrown for input that cannot be turned into a safe SVG. The message is shown to editors. */
export class SvgSanitizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SvgSanitizeError';
  }
}

/** `#id` fragments and small embedded raster images are the only references a logo needs. */
const SAFE_REFERENCE = /^(#|data:image\/(?:png|jpe?g|gif|webp);base64,)/i;

const FORBIDDEN_TAGS = [
  'script',
  'foreignObject',
  'a',
  'iframe',
  'object',
  'embed',
  'handler',
  'listener',
  // Animation elements can rewrite href/on* attributes after sanitization.
  'animate',
  'animateColor',
  'animateMotion',
  'animateTransform',
  'set',
  'discard',
];

/** CSS cannot run code in a modern browser, but it can still fetch remote files (tracking) and import. */
export function scrubCss(css: string): string {
  // CSS escapes (`\75 rl(`) can hide `url(` from any text filter, so refuse them outright.
  if (css.includes('\\')) return '';
  return css
    .replace(/@import[^;{]*;?/gi, '')
    .replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (match, _quote: string, target: string) =>
      SAFE_REFERENCE.test(target.trim()) ? match : 'none',
    )
    .replace(/expression\s*\(|behavior\s*:|-moz-binding\s*:/gi, '');
}

interface Sanitizer {
  purify: DOMPurify;
  /** The jsdom window DOMPurify runs in; supplies XMLSerializer. */
  window: Window & typeof globalThis;
}

let sanitizer: Promise<Sanitizer> | undefined;

/** jsdom is heavy, so it is loaded on the first SVG upload instead of at server start. */
function getSanitizer(): Promise<Sanitizer> {
  sanitizer ??= import('jsdom').then(({ JSDOM }) => {
    const window = new JSDOM('').window as unknown as Window & typeof globalThis;
    const instance = createDOMPurify(window);

    instance.addHook('uponSanitizeAttribute', (_node, data) => {
      const name = data.attrName.toLowerCase();
      if (name === 'href' || name === 'xlink:href') {
        if (!SAFE_REFERENCE.test(data.attrValue.trim())) data.keepAttr = false;
      } else if (name === 'style') {
        data.attrValue = scrubCss(data.attrValue);
      }
    });
    instance.addHook('uponSanitizeElement', (node, data) => {
      if (data.tagName === 'style') node.textContent = scrubCss(node.textContent ?? '');
    });
    return { purify: instance, window };
  });
  return sanitizer;
}

/**
 * Returns a sanitized, standalone SVG document as a string.
 * @throws SvgSanitizeError when the input is too large, is not SVG, or has nothing left after cleaning.
 */
export async function sanitizeSvg(source: string | Buffer): Promise<string> {
  const byteLength = typeof source === 'string' ? Buffer.byteLength(source) : source.byteLength;
  if (byteLength > MAX_SVG_BYTES) {
    throw new SvgSanitizeError(
      `This SVG is ${Math.round(byteLength / 1024)} KB. SVG files are limited to ${MAX_SVG_BYTES / 1024} KB; ` +
        'export a simpler version (remove embedded photos, outline text, run it through SVGOMG).',
    );
  }
  const text = (typeof source === 'string' ? source : source.toString('utf8')).replace(/^\uFEFF/, '');
  if (!/<svg[\s>]/i.test(text)) throw new SvgSanitizeError('This file is not a valid SVG image.');

  const { purify, window } = await getSanitizer();
  const body = purify.sanitize(text, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: FORBIDDEN_TAGS,
    // `use` is blocked by DOMPurify because it can pull in remote documents; the href hook above
    // limits it to in-document `#id` references, which exporters (Illustrator, Figma) rely on.
    ADD_TAGS: ['use'],
    ADD_ATTR: ['role'],
    ALLOW_DATA_ATTR: false,
    RETURN_DOM: true,
  });

  const root = body?.children.length === 1 ? body.firstElementChild : null;
  if (!root || root.localName !== 'svg') {
    throw new SvgSanitizeError('This file is not a valid SVG image.');
  }

  // XML serialization (not innerHTML) keeps the output valid as a standalone .svg: it escapes
  // correctly and always declares the SVG namespace, without which browsers will not render it.
  return new window.XMLSerializer().serializeToString(root);
}

/** True for files that should go through {@link sanitizeSvg}. */
export function isSvgFile(file: { mimetype?: string | null; originalFilename?: string | null }) {
  return (
    file.mimetype?.toLowerCase().startsWith('image/svg') === true ||
    /\.svgz?$/i.test(file.originalFilename ?? '')
  );
}
