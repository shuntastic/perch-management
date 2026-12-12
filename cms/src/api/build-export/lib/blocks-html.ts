/**
 * Converts Strapi's "Rich text (Blocks)" JSON into clean HTML.
 * All text and attribute values are escaped; URLs are limited to safe schemes.
 * The output is additionally sanitized by tools/fetch-content before it reaches a site.
 */

type Node = Record<string, any>;

const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function safeUrl(url: unknown): string | null {
  const u = String(url ?? '').trim();
  if (/^(https?:|mailto:|tel:|#|\/)/i.test(u)) return u;
  return null;
}

function inline(node: Node): string {
  if (node.type === 'link') {
    const href = safeUrl(node.url);
    const inner = (node.children || []).map(inline).join('');
    if (!href) return inner;
    const external = /^https?:/i.test(href);
    return `<a href="${esc(href)}"${external ? ' rel="noopener noreferrer"' : ''}>${inner}</a>`;
  }
  let out = esc(node.text).replace(/\n/g, '<br>');
  if (node.code) out = `<code>${out}</code>`;
  if (node.bold) out = `<strong>${out}</strong>`;
  if (node.italic) out = `<em>${out}</em>`;
  if (node.underline) out = `<u>${out}</u>`;
  if (node.strikethrough) out = `<s>${out}</s>`;
  return out;
}

const children = (n: Node): string => (n.children || []).map(inline).join('');

function listItems(items: Node[]): string {
  return items
    .map((li) => {
      if (li.type === 'list') return block(li);
      // Nested lists live inside list-item children.
      const inlineParts = (li.children || []).filter((c: Node) => c.type !== 'list');
      const nested = (li.children || []).filter((c: Node) => c.type === 'list');
      return `<li>${inlineParts.map(inline).join('')}${nested.map(block).join('')}</li>`;
    })
    .join('');
}

function block(n: Node): string {
  switch (n.type) {
    case 'paragraph': {
      const html = children(n);
      return html.trim() === '' ? '' : `<p>${html}</p>`;
    }
    case 'heading': {
      // The page owns h1; body headings start at h2.
      const level = Math.min(6, Math.max(2, Number(n.level || 1) + 1));
      return `<h${level}>${children(n)}</h${level}>`;
    }
    case 'list': {
      const tag = n.format === 'ordered' ? 'ol' : 'ul';
      return `<${tag}>${listItems(n.children || [])}</${tag}>`;
    }
    case 'quote':
      return `<blockquote>${children(n)}</blockquote>`;
    case 'code':
      return `<pre><code>${(n.children || []).map((c: Node) => esc(c.text)).join('')}</code></pre>`;
    case 'image': {
      const img = n.image || {};
      const src = safeUrl(img.url);
      if (!src) return '';
      const dims = img.width && img.height ? ` width="${esc(img.width)}" height="${esc(img.height)}"` : '';
      return `<figure><img src="${esc(src)}" alt="${esc(img.alternativeText || '')}"${dims} loading="lazy"></figure>`;
    }
    default:
      return '';
  }
}

export function blocksToHtml(body: unknown): string {
  if (typeof body === 'string') return body; // tolerate legacy HTML strings
  if (!Array.isArray(body)) return '';
  return body.map(block).join('');
}
