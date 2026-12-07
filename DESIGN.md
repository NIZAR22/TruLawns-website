---
name: Tru Lawns
description: Lawn care for homes and properties in Palm Bay and Brevard County, FL
colors:
  canopy: "#0F4A30"
  canopy-deep: "#0B3824"
  turf: "#166C46"
  mower: "#187A4F"
  gold: "#F9AE29"
  gold-hover: "#FFC04D"
  ink: "#171717"
  ink-soft: "#3F4A45"
  paper: "#F4F7F5"
  white: "#FFFFFF"
  off-white: "#F7FAF8"
  on-dark-soft: "#CFE3D8"
  line: "#D5DFD9"
  field-line: "#6B7A73"
  placeholder-text: "#5E6B65"
  dew: "#DCEEE6"
  error: "#B3261E"
  error-tint: "#FBE9E7"
  error-line: "#F0B5AE"
  todo-fill: "#FFF1A8"
  todo-text: "#4A3B00"
  todo-line: "#A68200"
typography:
  display:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 1.6rem + 3.2vw, 3.75rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 1.4rem + 1.6vw, 2.5rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  door:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 1.2rem + 0.8vw, 1.75rem)"
    fontWeight: 800
    lineHeight: 1.2
  title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.15
  lede:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(1.1875rem, 1.1rem + 0.4vw, 1.375rem)"
    fontWeight: 400
    lineHeight: 1.5
  large:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
  control:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
  small:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
  caption:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
  fine:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
rounded:
  hairline: "2px"
  tag: "3px"
  control: "6px"
  panel: "10px"
spacing:
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1.5rem"
  lg: "2rem"
  section: "clamp(3.5rem, 8vw, 6rem)"
components:
  button-quote:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "3.5rem"
  button-quote-hover:
    backgroundColor: "{colors.gold-hover}"
  button-outline-light:
    textColor: "{colors.off-white}"
    rounded: "{rounded.control}"
    height: "3.5rem"
  door:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.panel}"
    padding: "2rem"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "3.25rem"
  choice-selected:
    backgroundColor: "{colors.dew}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "3rem"
  contact-bar:
    backgroundColor: "{colors.canopy}"
    textColor: "{colors.off-white}"
    height: "4rem"
---

# Design System: Tru Lawns

<!-- Recorded from the production-refresh static site (site/css/site.css) on 2026-11-29. -->

## Overview

**Creative North Star: "The Fresh-Cut Front Yard"**

The site looks like the business: deep lawn greens and a gold sun from the logo, real photos of the crew and of a lawn they keep, and plain, sturdy type. It should feel like a tidy yard the morning after Tim's been there. It's neat and confident, with nothing fussy and nothing that could belong to any other company.

Pages are built from full-width bands, not floating cards. A canopy-green band carries the headline and the main actions; light bands hold the detail, separated by hairlines and a pale paper tint rather than shadows. Type is large on purpose: body text is 18px and nothing a visitor needs to read is under 15px, because many homeowners reading it are older.

**Key Characteristics:**
- Home: Tim's Turf and Landscape banner full width, fading into canopy green, with the headline, sub-line, trust line, a big gold FREE ESTIMATE button with a round call button, and a badge row, all centred below it; inner pages: canopy-green hero bands with the real crew or lawn photo beside the headline
- One gold button per view: getting a quote
- Lists divided by hairlines; no shadowed card grids
- Call, text and email always one tap away (top strip on desktop, bottom bar on phones)
- Unconfirmed facts shown as yellow [TIM: …] tags until filled in

## Colors

Lawn greens carry the brand, gold is the one bright accent, and a pale green-gray paper keeps light sections calm.

### Primary
- **Canopy** (#0F4A30): header, hero bands, closing call to action, contact bar. Off-white text on it is 9.9:1.
- **Canopy Deep** (#0B3824): footer and pressed states.
- **Turf** (#166C46): headings and links on light backgrounds (6.4:1 on white), selected-choice borders.
- **Mower** (#187A4F): icons on light backgrounds and filled green buttons (white text 5.3:1).

### Secondary
- **Gold** (#F9AE29): the quote button (Ink text, 9.5:1), stars, focus rings, the contact bar's top edge, footer headings and icons on dark green.
- **Gold Hover** (#FFC04D): quote button hover.

### Neutral
- **Ink** (#171717): body text and text on gold.
- **Ink Soft** (#3F4A45): secondary text on light (8.6:1 on white).
- **Paper** (#F4F7F5): alternating light sections and hover fills.
- **White** (#FFFFFF), **Off-White** (#F7FAF8): page and text on dark.
- **On-Dark Soft** (#CFE3D8): secondary text on Canopy (7.5:1).
- **Line** (#D5DFD9): hairlines and panel borders. **Field Line** (#6B7A73): input and choice borders (4.6:1). **Placeholder Text** (#5E6B65).
- **Dew** (#DCEEE6): selected choices and success status.
- **Error** (#B3261E), **Error Tint** (#FBE9E7), **Error Line** (#F0B5AE): form errors.
- **To-do Fill / Text / Line** (#FFF1A8 / #4A3B00 / #A68200): the [TIM: …] placeholder tags only. They disappear once every fact is confirmed.

### Named Rules
**The Gold Is Never Text Rule.** Gold on white is 1.9:1. On light backgrounds gold is a fill, a star or a focus ring and never carries words. On Canopy it may (headings in the footer, 6.3:1+).

**The One Gold Button Rule.** Only the quote action is gold. Calls and texts are outlined on dark or plain links on light.

## Typography

**Display and body font:** Archivo (variable, 400–800, self-hosted, latin subset 35 KB), with system-ui as the fallback.

**Character:** a sturdy grotesque that echoes the logo's heavy lettering; extra-bold and slightly tight in headings, plain and open in body text.

### Hierarchy
- **Display** (800, 2.25rem → 3.75rem fluid, 1.15, -0.025em): the one h1 per page.
- **Headline** (800, 1.75rem → 2.5rem, -0.015em): section h2s, in Turf on light and white on dark.
- **Door** (800, 1.375rem → 1.75rem): the two audience links on the home page.
- **Title** (700, 1.25rem): h3s, list items, contact labels.
- **Lede** (400, 1.1875rem → 1.375rem, 1.5): the paragraph under each h1/h2, in Ink Soft or On-Dark Soft.
- **Body** (400, 1.125rem, 1.6); **Large** 1.1875rem for one-line prompts; **Control** (700, 1.0625rem) for buttons and labels.
- **Small** 1rem (footer, errors), **Caption** 0.9375rem (crumbs, hints, top strip), **Fine** 0.875rem (photo captions).

### Named Rules
**The Readable First Rule.** Body text is never under 18px; nothing a visitor must read is under 15px. Headings use `text-wrap: balance`, running text `text-wrap: pretty`.

## Layout

Content sits in a 72rem column with a fluid 1.25–2rem gutter. Sections are full-width bands with fluid 3.5–6rem vertical padding, alternating white and Paper. The home hero is Tim's banner image (1376:692, capped at 560px tall on wide screens, cropped toward the path) fading into canopy green, then a centred text block (max 50rem) with the FREE ESTIMATE button; a round 4rem Mower-green call button sits beside FREE ESTIMATE (under it on phones). Section headings, short intros and calls to action are centred site-wide; long text, service lists, reviews and form fields stay left-aligned; inner-page heroes split 1.15 : 0.85 with a rounded photo. Lists go 1 → 2 → 3 columns at 640px and 1024px. Below 1024px the header shows only the logo and a menu, and a fixed three-button contact bar (4rem) sits at the bottom with matching body padding.

## Elevation & Depth

Flat. Depth comes from color bands (Canopy vs. Paper vs. White) and hairlines, not shadows. The only shadow is under the open phone menu panel (`0 12px 24px rgba(11, 56, 36, 0.3)`), and photo captions sit on a translucent Canopy Deep plate (`rgba(11, 56, 36, 0.86)`).

### Named Rules
**The No Floating Cards Rule.** Don't put content in shadowed cards. Group with hairlines, a Paper band, or a 2px Line border on things you can click.

## Shapes

Small, practical corners: 6px on buttons, inputs and choices; 10px on panels, photos and the clickable doors; 2–3px only on focus rings and placeholder tags. Step numbers and the success check are circles. No one-sided accent borders on rounded boxes.

## Components

### Buttons
- **Quote:** Gold with Ink text, 3.5rem tall in heroes (3rem default, 2.75rem in the header), arrow icon after the label. Hover: Gold Hover.
- **Outline on dark:** 2px off-white border at 70%, off-white text; hover adds a 12% off-white fill.
- **Focus (everything):** 3px Gold outline, 2px offset, with a 2px Ink ring inside it, visible on light and dark.

### Doors (home page)
Two large links, 2px Line border, 10px corners, Turf title with an arrow that nudges 4px right on hover; hover also turns the border Turf and the fill Paper.

### Inputs / Fields
- **Style:** white, 1.5px Field Line border, 6px corners, 3.25rem tall, 18px text; labels above in bold, hints in parentheses in Ink Soft.
- **Choices:** radio and checkbox pills (3rem tall) that turn Dew with a Turf border when picked.
- **Error:** 2px Error border, Error message under the field, focus moves to the first problem.
- **Status:** a Dew panel for progress, an Error Tint panel for failures; the success view replaces the form.

### Navigation
- **Desktop:** a top strip with the town, Call, Text and Email; then logo, three page links (current page underlined in Gold) and the quote button.
- **Phone:** logo and a Menu toggle that opens a full-width Canopy panel; the contact bar handles call, text and email.

### Contact bar (phones)
Canopy, 2px Gold top edge, three equal buttons (icon in Gold over a bold label), 4rem tall plus the safe-area inset.

## Do's and Don'ts

### Do:
- **Do** take every color from the tokens above.
- **Do** keep body text at 18px+ and every tap target at 44px+.
- **Do** use real Tru Lawns photos only, with alt text that describes what's in them.
- **Do** keep the phone number in one form everywhere: (321) 549-7011.

### Don't:
- **Don't** put Gold text on a light background.
- **Don't** use more than one Gold button in a view.
- **Don't** use shadowed card grids, eyebrow labels over headings, or one-sided accent borders.
- **Don't** mention an AI receptionist, 24/7 answering or Facebook posting anywhere.
