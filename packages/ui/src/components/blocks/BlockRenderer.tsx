import type { Block } from '@perch/content';
import { ContactForm } from './ContactForm';
import { DirectoryTable } from './DirectoryTable';
import { Gallery } from './Gallery';
import { Hero } from './Hero';
import { MapBlock } from './MapBlock';
import { ProtectedLinks } from './ProtectedLinks';
import { RichText } from './RichText';

export function BlockRenderer({ block }: { block: Block }) {
  switch (block.type) {
    case 'hero':
      return <Hero block={block} />;
    case 'rich-text':
      return <RichText block={block} />;
    case 'directory-table':
      return <DirectoryTable block={block} />;
    case 'gallery':
      return <Gallery block={block} />;
    case 'contact-form':
      return <ContactForm block={block} />;
    case 'map':
      return <MapBlock block={block} />;
    case 'protected-links':
      return <ProtectedLinks block={block} />;
    default: {
      const _exhaustive: never = block;
      return _exhaustive;
    }
  }
}
