import { describe, expect, it } from 'vitest';
import { BlockSchema, DirectoryTableBlockSchema, MapBlockSchema, SiteSchema } from './index.ts';

describe('content schemas', () => {
  it('rejects table rows that do not match the column count', () => {
    const r = DirectoryTableBlockSchema.safeParse({
      id: 'b1',
      type: 'directory-table',
      columns: ['Business', 'Suite'],
      rows: [['Acme', '101'], ['Only one']],
    });
    expect(r.success).toBe(false);
  });

  it('only allows Google Maps embed URLs', () => {
    const base = { id: 'm1', type: 'map', address: '1 Main St' };
    expect(
      MapBlockSchema.safeParse({ ...base, embedUrl: 'https://evil.example/maps/embed' }).success,
    ).toBe(false);
    expect(
      MapBlockSchema.safeParse({
        ...base,
        embedUrl: 'https://www.google.com/maps/embed?pb=!1m18',
      }).success,
    ).toBe(true);
  });

  it('applies block defaults', () => {
    const b = BlockSchema.parse({ id: 'r1', type: 'rich-text', html: '<p>Hi</p>' });
    expect(b.type === 'rich-text' && b.columns).toBe('one');
  });

  it('defaults the hero text block to bottom-left with left-aligned text', () => {
    const b = BlockSchema.parse({
      id: 'h1',
      type: 'hero',
      image: { url: 'media/a.jpg', alt: '' },
    });
    expect(b.type === 'hero' && [b.positionX, b.positionY, b.textAlign]).toEqual([
      'left',
      'bottom',
      'left',
    ]);
  });

  it('accepts every hero position and rejects unknown ones', () => {
    const hero = (extra: object) =>
      BlockSchema.safeParse({
        id: 'h1',
        type: 'hero',
        image: { url: 'media/a.jpg', alt: '' },
        ...extra,
      });
    for (const positionX of ['left', 'center', 'right']) {
      for (const positionY of ['top', 'center', 'bottom']) {
        expect(hero({ positionX, positionY, textAlign: positionX }).success).toBe(true);
      }
    }
    expect(hero({ positionX: 'middle' }).success).toBe(false);
    expect(hero({ positionY: 'left' }).success).toBe(false);
    expect(hero({ textAlign: 'justify' }).success).toBe(false);
  });

  it('parses a minimal site with theme defaults', () => {
    const site = SiteSchema.parse({
      slug: 'demo',
      name: 'Demo',
      domain: 'demo.example',
      theme: {},
      sections: [{ id: '1', slug: 'home', title: 'Home', menuLabel: 'Home', blocks: [] }],
    });
    expect(site.theme.shape.buttonRadius).toBe(0);
  });
});
