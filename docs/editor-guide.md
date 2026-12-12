# Editor guide

For the people who write and maintain the content of a property site in Strapi.

## The model in one minute

- A **Site** holds the name, logo, theme and contact settings.
- A site has **Sections**. Each section is one band of the long page. The order field sets the order.
- A section contains **blocks** (the components below), stacked top to bottom.
- **Publish** a Site or Section to make it eligible for the next deploy. Saving a draft changes nothing
  on the live website. The website only changes when an administrator runs the **Deploy site** workflow.

## Sections and share links

| Field        | Notes                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Title        | Used as the accessible name of the section.                                                                                |
| Slug         | Lowercase letters, numbers and hyphens. It becomes the link: `https://example.com/#contact`. Changing it breaks old links. |
| Menu label   | What the full-screen menu shows.                                                                                           |
| Show in menu | Turn off for sections you only want to link to.                                                                            |
| Order        | Smaller numbers come first.                                                                                                |

Visitors can copy a link to any section from the small link button next to its heading; the address
bar also follows them as they scroll, so sharing the current page always lands on the right place.

## Blocks

**Hero** - full-screen image with an optional title, text and one button.
Use a landscape photo at least 1920 px wide and always fill in **alternative text** unless the hero has a
title that already describes it. Text is laid over a dark gradient so it stays readable on bright photos.
Button links may be `https://...`, `#section-slug`, `mailto:` or `tel:`.
Three options control the text block:

| Field     | Choices             | What it does                                                                           |
| --------- | ------------------- | -------------------------------------------------------------------------------------- |
| positionX | left, center, right | Where the block sits across the image.                                                 |
| positionY | top, center, bottom | Where the block sits down the image.                                                   |
| textAlign | left, center, right | How the title, text and button line up inside the block (independent of the position). |

The gradient behind the text follows the position (darker at the top, in the middle or at the bottom),
so any combination stays readable. Still, put the text over the calmest part of the photo, and check the
result at phone width: the block always spans the full width there, so `positionX` only matters on wider screens.

**Text** - rich text with a one- or two-column layout. Use **Heading 1** for the section's main
heading (it becomes the section's second-level heading on the site) and **Heading 2** for sub-headings.
Skip levels only if you have a good reason: screen reader users navigate by heading.
Write link text that makes sense alone ("Download the lease checklist", not "click here").
Pasted formatting from Word is cleaned automatically; scripts and styles are removed.

**Directory table** - add the columns you need (start with Business, Suite, Phone, Website, Hours),
then rows. Every row needs one cell per column; the admin panel will tell you if one is missing.
Phone numbers and web addresses become links automatically.

**Gallery** - images shown as a fader or a slider, full width or limited to a maximum width.
Give every image alternative text. Optional autoplay always includes a pause button, and visitors who
have turned on "reduce motion" never get automatic movement.

**Contact form** - choose which fields to show. Messages go to the Site's **Contact email**.
Spam protection is automatic (hidden trap field, time check, rate limit, optional Turnstile). If
you change the recipient, the new address takes effect on the next deploy.

**Map** - paste the **embed code or the embed URL** from Google Maps (Share, then Embed a map). Add the
address, then choose stacked or side-by-side.

**Protected documents** - a password-gated list of files and links.

- Set a **password** of at least 8 characters. Share it with residents through your usual channel.
- Add **links**: either upload a file or enter an `https://` address.
- Changing the password, or any link, takes effect on the next deploy. Access lasts one hour per
  visitor, and every deploy signs everyone out, so a changed password locks out people who knew
  the old one.

## What editors should know about protected files

Uploaded files live in Strapi's media library. The **website** never reveals their location: it serves
them only after the password is entered. But the media library itself is a different place: anyone who
somehow learned a file's direct Strapi address could open it. Treat the CMS address as private, and
**do not upload documents that would be damaging if the address leaked**. For highly sensitive files,
enter a link to a service with its own access control instead.

## Images and files

- Photos: JPG or WebP, no larger than about 500 KB where possible. Use the media library to compress or
  resize before upload.
- **Logo:** use an **SVG** where you can. It stays sharp on every screen and is tiny. A transparent PNG
  or WebP (at least 2x the displayed size, about 480 px wide) also works.
  - The header is a dark color or sits over a photo, so the logo must be **light artwork** (white or a pale tint).
  - Convert any text to outlines (in Illustrator, Figma or Inkscape) so the font cannot change.
  - Fill in the logo's alternative text, or the site name is used.
- SVG is meant for logos and simple illustrations. Use JPG or WebP for photos, and a JPG or PNG for the
  social sharing (SEO) image, because social networks do not show SVG.
- SVG files are cleaned automatically when uploaded: scripts, links, animations and anything that loads
  from another website are removed, and files over 512 KB are refused. If a logo looks different after
  upload, re-export it as a plain SVG ("Presentation Attributes" styling, no filters or embedded fonts).
- Allowed documents: PDF, Word, Excel, PowerPoint, ZIP, plain text and CSV.

## Accessibility checklist before publishing

- Every image has alternative text (or is purely decorative, in which case leave it blank on purpose).
- Headings go in order, with no jumps from Heading 1 to Heading 3.
- Link text describes the destination.
- Do not rely on color alone to convey meaning.
- Theme colors: the build prints a contrast warning if text on a color is hard to read. Fix it before
  deploying.

## Asking for a deployment

Ask an administrator to run the **Deploy site** workflow on GitHub for your site. They can run it
with _dry run_ ticked first to preview what will change.
