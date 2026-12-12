import type { Schema, Struct } from '@strapi/strapi';

export interface BlocksContactForm extends Struct.ComponentSchema {
  collectionName: 'components_blocks_contact_forms';
  info: {
    description: "Messages go to the site's contact email unless overridden here.";
    displayName: 'Contact form';
    icon: 'envelop';
  };
  attributes: {
    intro: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 500;
      }>;
    recipientsOverride: Schema.Attribute.String;
    showEmail: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    showMessage: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    showName: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    showPhone: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    successMessage: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }> &
      Schema.Attribute.DefaultTo<'Thank you. Your message has been sent.'>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
  };
}

export interface BlocksDirectoryTable extends Struct.ComponentSchema {
  collectionName: 'components_blocks_directory_tables';
  info: {
    description: 'Commercial directory. Add columns first, then rows with one cell per column.';
    displayName: 'Directory table';
    icon: 'table';
  };
  attributes: {
    columns: Schema.Attribute.Component<'directory.column', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    rows: Schema.Attribute.Component<'directory.row', true>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
  };
}

export interface BlocksGallery extends Struct.ComponentSchema {
  collectionName: 'components_blocks_galleries';
  info: {
    description: 'Slider or fader. Set alternative text on each image in the Media Library.';
    displayName: 'Image gallery';
    icon: 'images';
  };
  attributes: {
    autoplay: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    images: Schema.Attribute.Media<'images', true> & Schema.Attribute.Required;
    intervalMs: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 20000;
          min: 2000;
        },
        number
      > &
      Schema.Attribute.DefaultTo<6000>;
    layout: Schema.Attribute.Enumeration<['full-width', 'contained']> &
      Schema.Attribute.DefaultTo<'contained'>;
    maxWidth: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 2400;
          min: 320;
        },
        number
      > &
      Schema.Attribute.DefaultTo<1100>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
    transition: Schema.Attribute.Enumeration<['slide', 'fade']> &
      Schema.Attribute.DefaultTo<'fade'>;
  };
}

export interface BlocksHero extends Struct.ComponentSchema {
  collectionName: 'components_blocks_heroes';
  info: {
    description: 'Full-browser-window image with optional title, text and button.';
    displayName: 'Header image (hero)';
    icon: 'picture';
  };
  attributes: {
    cta: Schema.Attribute.Component<'shared.cta', false>;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    positionX: Schema.Attribute.Enumeration<['left', 'center', 'right']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'left'>;
    positionY: Schema.Attribute.Enumeration<['top', 'center', 'bottom']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'bottom'>;
    text: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 400;
      }>;
    textAlign: Schema.Attribute.Enumeration<['left', 'center', 'right']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'left'>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
  };
}

export interface BlocksMap extends Struct.ComponentSchema {
  collectionName: 'components_blocks_maps';
  info: {
    description: 'Google Maps embed with the address beside or below it.';
    displayName: 'Map and address';
    icon: 'pin';
  };
  attributes: {
    address: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 400;
      }>;
    embed: Schema.Attribute.Text & Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<['side-by-side', 'stacked']> &
      Schema.Attribute.DefaultTo<'side-by-side'>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
  };
}

export interface BlocksProtectedLink extends Struct.ComponentSchema {
  collectionName: 'components_blocks_protected_links';
  info: {
    displayName: 'Protected link';
    icon: 'link';
  };
  attributes: {
    file: Schema.Attribute.Media<'files' | 'images' | 'videos' | 'audios'>;
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 160;
      }>;
    type: Schema.Attribute.Enumeration<['file', 'url']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'file'>;
    url: Schema.Attribute.String;
  };
}

export interface BlocksProtectedLinks extends Struct.ComponentSchema {
  collectionName: 'components_blocks_protected_links_groups';
  info: {
    description: 'Links stay hidden until the visitor enters the password.';
    displayName: 'Password-protected documents';
    icon: 'lock';
  };
  attributes: {
    links: Schema.Attribute.Component<'blocks.protected-link', true>;
    password: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 8;
      }>;
    prompt: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 300;
      }> &
      Schema.Attribute.DefaultTo<'Enter the password to view documents.'>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }> &
      Schema.Attribute.DefaultTo<'Residents Documents'>;
  };
}

export interface BlocksRichText extends Struct.ComponentSchema {
  collectionName: 'components_blocks_rich_texts';
  info: {
    description: 'Formatted text (headings, lists, links, images), shown in one or two columns.';
    displayName: 'Text block';
    icon: 'align-left';
  };
  attributes: {
    body: Schema.Attribute.Blocks & Schema.Attribute.Required;
    columns: Schema.Attribute.Enumeration<['one', 'two']> & Schema.Attribute.DefaultTo<'one'>;
  };
}

export interface DirectoryCell extends Struct.ComponentSchema {
  collectionName: 'components_directory_cells';
  info: {
    displayName: 'Cell';
    icon: 'layout';
  };
  attributes: {
    value: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 300;
      }>;
  };
}

export interface DirectoryColumn extends Struct.ComponentSchema {
  collectionName: 'components_directory_columns';
  info: {
    displayName: 'Column';
    icon: 'layout';
  };
  attributes: {
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 60;
      }>;
  };
}

export interface DirectoryRow extends Struct.ComponentSchema {
  collectionName: 'components_directory_rows';
  info: {
    description: 'One cell per column, in the same order as the columns above.';
    displayName: 'Row';
    icon: 'bulletList';
  };
  attributes: {
    cells: Schema.Attribute.Component<'directory.cell', true>;
  };
}

export interface SharedCta extends Struct.ComponentSchema {
  collectionName: 'components_shared_ctas';
  info: {
    description: 'A button. Use a #section-slug to scroll to another section.';
    displayName: 'Call to action';
    icon: 'cursor';
  };
  attributes: {
    href: Schema.Attribute.String & Schema.Attribute.Required;
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 60;
      }>;
    newTab: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    variant: Schema.Attribute.Enumeration<['contained', 'outlined']> &
      Schema.Attribute.DefaultTo<'contained'>;
  };
}

export interface ThemeTheme extends Struct.ComponentSchema {
  collectionName: 'components_theme_themes';
  info: {
    description: 'Colors, fonts and shape for this site. Hex colors like #1f3a5f.';
    displayName: 'Theme';
    icon: 'brush';
  };
  attributes: {
    background: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#ffffff'>;
    baseFontSize: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 20;
          min: 14;
        },
        number
      > &
      Schema.Attribute.DefaultTo<16>;
    bodyFont: Schema.Attribute.String;
    border: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#8c929c'>;
    buttonRadius: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 32;
          min: 0;
        },
        number
      > &
      Schema.Attribute.DefaultTo<0>;
    cardRadius: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 32;
          min: 0;
        },
        number
      > &
      Schema.Attribute.DefaultTo<0>;
    headerStyle: Schema.Attribute.Enumeration<['transparent', 'solid']> &
      Schema.Attribute.DefaultTo<'transparent'>;
    headingFont: Schema.Attribute.String;
    headingWeight: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 900;
          min: 300;
        },
        number
      > &
      Schema.Attribute.DefaultTo<700>;
    motionPreset: Schema.Attribute.Enumeration<['calm', 'standard', 'snappy']> &
      Schema.Attribute.DefaultTo<'calm'>;
    onImage: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#ffffff'>;
    onPrimary: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#ffffff'>;
    onSecondary: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#ffffff'>;
    primary: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#1f3a5f'>;
    scrim: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#0b1220'>;
    secondary: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#b3432b'>;
    surface: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#f3f4f6'>;
    text: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#111827'>;
    textMuted: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#4b5563'>;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'blocks.contact-form': BlocksContactForm;
      'blocks.directory-table': BlocksDirectoryTable;
      'blocks.gallery': BlocksGallery;
      'blocks.hero': BlocksHero;
      'blocks.map': BlocksMap;
      'blocks.protected-link': BlocksProtectedLink;
      'blocks.protected-links': BlocksProtectedLinks;
      'blocks.rich-text': BlocksRichText;
      'directory.cell': DirectoryCell;
      'directory.column': DirectoryColumn;
      'directory.row': DirectoryRow;
      'shared.cta': SharedCta;
      'theme.theme': ThemeTheme;
    }
  }
}
