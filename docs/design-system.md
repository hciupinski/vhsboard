# VHSBOARD Design System

## Purpose

VHSBOARD should feel like an invitation from people who genuinely spend time
outside: sun-bleached, direct, lively, and human. It is an editorial travel
brand for surf and snowboard trips, not a polished corporate travel portal and
not a generic SaaS interface.

The public site creates desire and confidence through photography, short
confident copy, and clear calls to action. The admin panel uses the same visual
DNA, but puts clarity and efficient editing first.

## Source of truth

The implemented tokens live in [`src/styles.css`](../src/styles.css). Reuse
their semantic Tailwind utilities (`bg-background`, `text-primary`,
`bg-secondary`, `border-border`, and so on) instead of introducing near-match
hex values or a second palette.

| Role          | CSS token           | Light-theme value         | Intent                                         |
| ------------- | ------------------- | ------------------------- | ---------------------------------------------- |
| Page ground   | `--background`      | `oklch(0.985 0.012 85)`   | Warm cream, never sterile white.               |
| Main text     | `--foreground`      | `oklch(0.22 0.03 60)`     | Deep warm brown for high contrast.             |
| Brand action  | `--primary`         | `oklch(0.56 0.17 42)`     | Volcanic orange for primary CTAs and emphasis. |
| Place/context | `--accent`          | `oklch(0.54 0.11 210)`    | Ocean blue, used with restraint.               |
| Quiet section | `--secondary`       | `oklch(0.94 0.03 85)`     | Sand-tinted surface.                           |
| Boundaries    | `--border`          | `oklch(0.9 0.02 80)`      | Soft separation without cold grey.             |
| Warm emphasis | `--gradient-sunset` | Orange-to-golden gradient | Use for memorable small surfaces and CTAs.     |

Supporting tokens are `--sunset`, `--ocean`, `--sand`, and `--shadow-warm`.
All CSS color additions must use OKLCH, matching the existing stylesheet.

## Seasonal portal theme

CMS → Portal can publish either the original palette above or the winter
palette selected for VHS-050. The public site applies the shared setting on
`html[data-portal-theme="winter"]`, including body-level dialogs. The CMS
keeps its original operational palette.

Winter uses snow-white ground (`oklch(0.97799 0.00622 255.475)`), navy text
(`oklch(0.26438 0.04846 253.2)`), glacier-blue primary actions
(`oklch(0.49174 0.11133 244.139)`), pale ice surfaces, and slate supporting
text. Existing semantic utilities, photographs, fonts and layouts remain.
Warm decorative gradients and shadows receive cool equivalents.

Winter buttons are blue at rest and use the original orange
`--interaction: oklch(0.56 0.17 42)` on hover. Text links use orange text on
hover; filled controls keep light, readable labels. The `winter:` variant
handles secondary/outline controls without changing their original-theme
behavior. Photo overlays remain readable and error/destructive states keep
their semantic colors. Hover never becomes a requirement for touch use.

## Typography

- Use **Bebas Neue** (`font-display`) for display headings, card titles, prices,
  and compact editorial labels. Its large, condensed character is a defining
  part of the brand.
- Use **Barlow** (`font-sans`) for paragraphs, forms, navigation, and all text
  that must be read at normal size.
- Keep display headings large and compact (`leading-[0.95]` is established for
  hero titles); let supporting copy provide breathing room beneath them.
- Use small uppercase eyebrow labels with measured letter spacing for section
  context, such as `SURF · SNOWBOARD · WYJAZDY GRUPOWE`.
- Do not replace the display type with an arbitrary sans-serif or use
  all-uppercase for body paragraphs.

## Layout and imagery

### Public pages

- Lead major pages with strong, authentic outdoor photography. Use a dark,
  readable overlay when copy appears over an image.
- Camps and events use `PageHero` with a shared 36.5rem desktop minimum height,
  heading scale and body typography. The photograph and its focal point are
  set per page.
- In the events gallery, each event type has one description and one photo.
  Selection changes only on user input. Keep the 5:4 photo above the list
  on mobile and beside it from 768 px. Respect reduced motion when switching.
- Below the desktop breakpoint, the homepage, camps and events heroes fill
  the visible screen below the header and align copy and any CTA to the
  bottom over a gradient. They can grow on short screens to keep the content
  accessible. On small phones, the homepage hero uses compact heading and body type.
- On portrait screens below the desktop breakpoint, the homepage carousel
  serves the matching dedicated portrait crop for each of its four ordered
  desktop scenes. Use the generated image catalogue and choose source sizes
  that account for the cover crop.
- Keep primary content inside `max-w-6xl` containers with `px-5` mobile
  gutters. Increase vertical rhythm at larger breakpoints rather than shrinking
  content into desktop-only layouts.
- Use broad sections, clear content order, and substantial whitespace. The
  homepage moves from story, to offers, to a high-contrast contact conversion
  block.
- Trip and camp listings share `OfferCard`: a full-card photograph with a
  bottom gradient, activity/status labels, dates, title, starting price, and
  “Sprawdź szczegóły”. Camp listing actions stay visible without hovering.
  Finished offers use grayscale photographs and have no detail link or CTA.
  The homepage and category listings show upcoming offers first, then cards
  marked `W trakcie`, followed by offers finished within one rolling calendar
  month. The homepage shows at most six cards; category listings show all
  eligible offers. Undated category offers follow dated unfinished ones; the
  homepage omits offers without a start date. Camp status follows individual
  terms. Started terms have disabled registration controls.
- Detail pages pair a generous hero with concise trip facts, then organise
  longer content into readable sections: story, highlights, schedule, what is
  included, gallery, and related trips.
- Price details use distinct cards for included items, mandatory costs and
  refundable deposits and optional costs. The mandatory-cost list is labelled
  “Poza ceną”, with amounts right-aligned beside their descriptions. Hide
  empty groups; optional costs collapse on narrow screens. Camp term prices
  remain in the price section.
- Trip and camp detail pages use a persistent mobile booking bar with safe-area
  spacing. Camp bookings link to the terms section when terms exist; otherwise
  they use the external booking URL. The floating booking action is desktop-only.
- Align long-form public copy and FAQ answers to the start on mobile. FAQ answers
  may be justified from the desktop breakpoint; offer descriptions remain start-aligned.

### Admin CMS

- Use the vertical section tabs in the desktop offer editor and the section
  selector on narrow screens. Keep save and publication actions in the editor
  header. Validation summaries open the relevant section and focus an invalid
  control when available.
- Use compact rows for repeatable price and insurance fields. Put secondary
  details in collapsible groups and keep the main labels legible on narrow
  screens. Accommodation uses the same disclosure pattern and shows photo
  thumbnails in the assignment controls. Refresh those choices when the photo
  manager reports a change, keeping pending form edits intact.
- Retain the same rounded forms, warm palette, and typography, but do not use
  decorative hero treatment that slows operational work.
- Keep destructive actions visually distinct and accessible; an icon alone is
  insufficient without an accessible name or a confirming interaction when the
  action becomes persistent.
- Reuse `ImageUploadForm` for file and alternative-text inputs. Keep labels,
  controls and wrapping hints aligned across desktop columns, and stack them on
  narrow screens. Associate field errors with their input, focus the first
  invalid field on submission, and prevent duplicate uploads while pending.
  Reset fields only after persistence succeeds so failed uploads can be retried.

## Components and interaction

- Use existing Radix-based UI primitives from `src/components/ui` before adding
  a dependency or reimplementing accessible behavior.
- Public cards and gallery tiles use named `hover-lift` / `hover-zoom` classes,
  guarded by fine-pointer, hover-capable, and no-reduced-motion media queries.
  Avoid exaggerated parallax and decorative animation.
- Use `rounded-full` for compact CTAs, pills, and tags. Use `rounded-2xl` or
  `rounded-3xl` for cards, images, and major content panels.
- Primary actions use the orange `primary` token. Outline/secondary actions
  should remain visibly secondary; a page should have one obvious primary CTA
  per decision point.
- Preserve sticky headers only where they improve navigation. They must keep a
  readable background and a clear bottom boundary while scrolling.
- Reuse the shared `FaqSection`: questions/answers are 16 px on mobile and
  20/18 px from the 1024 px breakpoint. Keep its existing accordion behavior.
- Use `OfferGallery` for offer and accommodation photos. Its Radix lightbox
  contains the full image without cropping, supports looping previous/next
  controls, arrow keys and horizontal touch swipes on the enlarged photo,
  announces the current photo, and returns focus to
  the opening thumbnail on close. Controls have at least 44 × 44 px targets;
  missing signed URLs do not produce empty thumbnails.

## Content voice

Public visitor-visible copy is **Polish**. It should sound warm, specific,
capable, and slightly informal — written by a trip organiser who rides, rather
than a sales catalogue.

- Prefer concrete sensory or practical details: a named place, activity,
  equipment, group size, or moment from the trip.
- Use short, clear sentences around a larger editorial headline.
- Avoid corporate superlatives, empty luxury language, urgency tricks, and
  generic phrases such as “an unforgettable adventure”.
- Do not promise booking, live availability, or payment handling on VHSBOARD.
  The booking action directs visitors to the configured external registration system.
- Use „obozy” in visitor-facing copy. Keep the technical `day_camp` identifier
  and existing routes; wording changes do not require renaming the data model.

## Responsive and accessibility requirements

- Build mobile-first. A multi-column layout must collapse cleanly without
  horizontal scrolling, clipped labels, or hidden actions.
- Use semantic landmarks, heading hierarchy, native buttons and links, and
  descriptive link text. Do not use a clickable `div` when a link or button is
  appropriate.
- Every meaningful image needs concise Polish alternative text that conveys its
  subject or purpose. Decorative images may use `alt=""`.
- Keep visible keyboard focus, sufficient contrast, target sizes appropriate
  for touch, and status/error feedback that does not rely on color alone.
- Keep animations short and nonessential. Do not make motion the only way to
  discover or understand content.

## Review checklist

Before approving a UI change, check:

1. Does it use the semantic palette and the existing type roles?
2. Does it feel image-led and editorial on public pages, while remaining calm
   and practical in admin views?
3. Does it work on a narrow viewport and with keyboard navigation?
4. Is the Polish copy specific, human, and consistent with an external registration
   handoff?
5. Has it reused an existing Radix primitive or focused component where one
   already exists?

### Contrast and focus

Primary actions use solid `--primary-hover: oklch(0.52 0.17 42)` on hover. Avoid
opacity blends that lighten their background. Gradient labels and contact text
use `--sunset-foreground`. The shared focus ring is `oklch(0.56 0.17 42)`; native
interactive controls have a 2px outline with 3px offset. On dark photographs use
a cream focus ring, and on the sunset gradient use the dark sunset foreground.

### Header and motion

The public header has a consistent 73 px height; desktop navigation starts at
1024 px (`lg`), with the mobile menu below it. Keep the matching section anchor
offset so headings remain visible below the sticky navigation. Escape closes
the mobile menu and returns focus to its trigger.

On the development site, retain the fixed yellow `WERSJA DEWELOPERSKA` label
with dark text in both portal themes and the CMS. Its 24 px reserved height is
additional to header and anchor offsets; the label must not intercept clicks.

Buttons transition for 160 ms and press to scale .98 only without reduced
motion. Cards and gallery tiles animate opacity/transform for 160 ms. Keyboard
focus reveals hidden actions immediately; touch/mobile content remains visible.
Topic panels use layout/snap widths without animating dimensions.
Dialogs/sheets open in 200 ms and close in 150 ms; reduced motion disables
these transitions. The homepage carousel only autoplays when there are at least
two images, the page is visible, and reduced motion is off; it listens for live
preference changes. Offer scrollers use immediate movement for keyboard access
and reduced motion, smooth movement for pointer use otherwise.

Keep descriptive section eyebrows where they add context. Do not restore the
homepage's decorative 01/02/03 labels.
