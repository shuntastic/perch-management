import { z } from 'zod';

const hex = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Expected a hex color such as #1a2b3c');

export const MotionPresetSchema = z.enum(['calm', 'standard', 'snappy']);
export type MotionPreset = z.infer<typeof MotionPresetSchema>;

export const ThemeSchema = z.object({
  colors: z
    .object({
      primary: hex.default('#1f3a5f'),
      onPrimary: hex.default('#ffffff'),
      secondary: hex.default('#b3432b'),
      onSecondary: hex.default('#ffffff'),
      background: hex.default('#ffffff'),
      surface: hex.default('#f3f4f6'),
      text: hex.default('#111827'),
      textMuted: hex.default('#4b5563'),
      /** Text and icon color placed over full-bleed imagery (scrimmed). */
      onImage: hex.default('#ffffff'),
      /** Scrim color laid over imagery to guarantee text contrast. */
      scrim: hex.default('#0b1220'),
      /** Used for input and control boundaries, so it must reach 3:1 against the background. */
      border: hex.default('#8c929c'),
    })
    .prefault({}),
  typography: z
    .object({
      headingFont: z.string().default('"Manrope Variable", "Helvetica Neue", Arial, sans-serif'),
      bodyFont: z.string().default('"Inter Variable", "Helvetica Neue", Arial, sans-serif'),
      baseFontSize: z.number().min(14).max(20).default(16),
      headingWeight: z.number().min(300).max(900).default(700),
      /** Upper limit, in rem, of the fluid size of `h1` (the hero title) on wide screens. */
      h1MaxSize: z.number().min(2.5).max(8).default(5.5),
    })
    .prefault({}),
  shape: z
    .object({
      /** Pixels. The initial template uses a small-to-none radius. */
      buttonRadius: z.number().min(0).max(32).default(0),
      cardRadius: z.number().min(0).max(32).default(0),
    })
    .prefault({}),
  motion: z
    .object({
      preset: MotionPresetSchema.default('calm'),
    })
    .prefault({}),
  layout: z
    .object({
      /**
       * Centers narrow content columns (single-column text, the password form, a gallery title)
       * horizontally on the page. The text inside each column stays left-aligned.
       */
      centerContent: z.boolean().default(false),
    })
    .prefault({}),
  gallery: z
    .object({
      /**
       * `default`: outlined arrows on the left, dots on the right. `centered`: the dots are centered
       * with plain (borderless) previous and next arrows on either side of them.
       */
      controls: z.enum(['default', 'centered']).default('default'),
    })
    .prefault({}),
  header: z
    .object({
      /**
       * `transparent` floats over the hero; `solid` always paints the background color;
       * `transparent-then-white` has no background at the top of the page and turns white (with
       * dark text and icons) as soon as the visitor scrolls. Use it with a logo that reads on white.
       */
      style: z.enum(['transparent', 'solid', 'transparent-then-white']).default('transparent'),
      /** Height of the logo image in the header (and the menu overlay), in pixels. */
      logoHeight: z.number().min(16).max(80).default(40),
      /** `labeled` is an outlined "Menu" button; `icon` shows only the hamburger icon. */
      menuButton: z.enum(['labeled', 'icon']).default('labeled'),
    })
    .prefault({}),
});

export type ThemeConfig = z.infer<typeof ThemeSchema>;
/** Input shape accepted from the CMS or from a site override (everything optional). */
export type ThemeInput = z.input<typeof ThemeSchema>;
