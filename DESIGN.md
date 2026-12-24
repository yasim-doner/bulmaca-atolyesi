---
name: Bulmaca Atölyesi
description: Minimalist black-and-white Turkish crossword studio with full-color embedded pictures, hairline controls, and kelimeler.txt dictionary.
colors:
  paper: "#ffffff"
  paper-rail: "#f7f7f7"
  paper-cell: "#ffffff"
  ink: "#111111"
  ink-charcoal: "#111111"
  ink-muted: "#555555"
  ink-quiet: "#666666"
  rule: "#d4d4d4"
  rule-strong: "#222222"
  rule-soft: "#e5e5e5"
  accent: "#111111"
  accent-wash: "#ebebeb"
  danger: "#111111"
typography:
  title:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0.01em"
  brand:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.02em"
  grid-letter:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1
  body:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  control:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.35
  label:
    fontFamily: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.1em"
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "26px"
  canvas-x: "36px"
components:
  button-primary:
    backgroundColor: "transparent"
    textColor: "{colors.accent}"
    typography: "{typography.control}"
    rounded: "{rounded.none}"
    padding: "4px 0"
  button-primary-hover:
    textColor: "{colors.ink}"
  nav-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "2px 0 0"
  nav-tab-active:
    textColor: "{colors.accent}"
  line-input:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "5px 0 6px"
  grid-cell:
    backgroundColor: "{colors.paper-cell}"
    textColor: "{colors.ink}"
    typography: "{typography.grid-letter}"
    rounded: "{rounded.none}"
  grid-cell-active:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.accent}"
  grid-block:
    backgroundColor: "{colors.ink-charcoal}"
    rounded: "{rounded.none}"
---

# Design System: Bulmaca Atölyesi

## Overview

**Creative North Star: "The Editorial Proof Desk"**

Bulmaca Atölyesi borrows the quiet discipline of an independent literary journal's typesetting desk: warm unbleached paper, single-pixel hairline rules, crisp printer's ink, and one editorial serif carried steadily across every label, control, input, and letter square. It draws its craft bar from calm writing and publishing tools alongside classic Turkish newspaper puzzle supplements.

Every element avoids decorative chrome. Text and form inputs never sit inside shaded rectangles or rounded boxes; gradients, drop halos, emojis, and abrupt font switches are refused. Instead, alignment, baseline underlines, restrained contrast, and the embedded engraved illustration inside the crossword grid give the workspace its authority and warmth.

**Key Characteristics:**
- Flat warm paper ground paired with a single slightly deeper sidebar folio
- Unboxed transparent inputs and controls grounded by hairline underlines
- One self-hosted variable serif family across the entire interface and print sheets
- Restrained archival slate-teal accent reserved strictly for active states, selection, and primary actions
- Print-ready high-contrast grid geometry with embedded pen-and-ink journal plates

## Colors

A restrained archival palette derived from aged journal stock, printer's ink, and muted slate-teal binding cloth.

### Primary
- **Slate Teal** (`#2e4f4f`): Active navigation underlines, primary print action (`Yazdır`), active word outline, and selected row labels.
- **Slate Wash** (`#dce5e1`): Flat grid-only wash highlighting the currently selected crossword word and text selection (`::selection`).

### Neutral
- **Journal Paper** (`#f8f5ee`): Primary page field, top bar, status bar, and engraved plate paper backing.
- **Folio Rail** (`#efece3`): Left sidebar background separating working lists from the central puzzle stage.
- **Cell White** (`#fffdfa`): Clean letter squares inside the crossword grid, export popover surface, and print preview sheet.
- **Printer's Ink** (`#1f1d1a`): Primary text, active headings, word inputs, and embedded picture outer border.
- **Archival Charcoal** (`#26231f`): Solid filler blocks when `Dolu Çerçeve` (`boxed`) grid framing is enabled.
- **Muted Ink** (`#5b574f`): Secondary metadata, inactive tabs, cell numbers, and helper copy.
- **Quiet Ink** (`#5f5950`): Placeholder text and subtle remove triggers, tuned for comfortable WCAG AA legibility over `#efece3`.
- **Rule** (`#d8d1c4`): Primary structural hairlines separating header, sidebar, status strip, and section headers.
- **Rule Strong** (`#59554c`): Crisp crossword cell gridlines, popover frame, and default input bottom rules.
- **Rule Soft** (`#e3ddd0`): Quiet row dividers inside word, dictionary, and archive lists.

### Semantic
- **Proof Crimson** (`#8c2d23`): Validation errors, unplaced-word warnings (`Kesişim yok`), and delete confirmation text.

### Named Rules
**The Unboxed Line Rule.** Text labels, word rows, tabs, and form inputs must sit directly on the flat paper plane (`background: transparent`) using bottom hairline rules (`1px`–`2px`) instead of filled background boxes or pills.
**The Grid-Only Wash Rule.** `#dce5e1` is reserved strictly for selected crossword letter cells and text selection; never spread tinted boxes behind ordinary text labels or sidebar cards.

## Typography

**Display, Body, Controls & Grid Font:** `Source Serif 4 Variable` (`@fontsource-variable/source-serif-4`, fallback `'Source Serif 4', Georgia, serif`) with both `latin` and `latin-ext` subsets bundled locally for complete Turkish orthography (`Ç, Ğ, İ, I, Ö, Ş, Ü`). Tabular numerals (`font-variant-numeric: tabular-nums`) are enabled globally.

### Hierarchy
- **Title** (600, `26px` desktop / `22px` mobile, `1.25` line-height, `0.01em` tracking): Editable puzzle title above the canvas.
- **Brand** (600, `19px`, `1.2` line-height, `0.02em` tracking): `Bulmaca Atölyesi` top-bar wordmark.
- **Grid Letter** (600, `clamp(10.5px, 0.44 * cell, 24px)`, `1` line-height): Centered uppercase Turkish letters inside crossword squares.
- **Body** (400, `14px`, `1.45` line-height): Navigation tabs, standard inputs, empty-state guidance, and uppercase word list entries (`font-weight: 600; letter-spacing: 0.05em`).
- **Control** (500–600, `13px`, `1.35` line-height): Top-bar actions, sidebar tabs, display toggles, and metadata rows.
- **Label** (700, `11px`, `1.2` line-height, `0.1em` tracking, uppercase): Section headers (`YENİ KELİME`, `IZGARA GÖRSELİ`, `HAZIR DERGİ GRAVÜRLERİ`).
- **Cell Number** (600, `clamp(6.5px, 0.19 * cell, 10px)`, `1` line-height): Corner grid indices cleared above and left of letter glyphs.

### Named Rules
**The Single Serif Voice Rule.** Never introduce a second display, sans-serif, or monospace font anywhere inside the workspace or print sheets. Hierarchy is carried solely by scale, weight, uppercase tracking, and tabular numerals.

## Layout

A two-pane desktop workspace framed between a `56px` hairline-ruled top bar and a `34px` status strip (`100%` viewport height on desktop; full scrollable flow on mobile).

- **Desktop (`> 900px`):** `316px` left folio sidebar (`#efece3`, `border-right: 1px solid #d8d1c4`) paired with a fluid main stage (`padding: 20px 36px 18px`) that measures its available box via `ResizeObserver` and dynamically scales `--cell-size` (`18px`–`54px`) so any auto-generated grid fits cleanly without scrollbars.
- **Mobile (`<= 900px`):** Top bar wraps cleanly into navigation above secondary actions; the workspace flips via `flex-direction: column-reverse` so the dynamic crossword grid leads immediately below the header and the tabbed folio stacks underneath with generous `36px` minimum tap targets.
- **Print (`@media print`):** Chrome (`topbar`, `statusbar`, `print-toolbar`) hides completely; A4 portrait sheets (`12mm` page margin) output blank puzzle, answer key, or both separated by `page-break-after: always`.

## Elevation & Depth

The interface is flat and paper-grounded with zero shadows on panels, inputs, buttons, or grid frames. Only the transient `Dışa Aktar` popover lifts off the paper plane.

**Shadow Vocabulary:**
- `popover`: `0 8px 20px rgba(31, 29, 26, 0.08)` — Applied exclusively to the floating `.export-popover` menu with a `1px solid #59554c` border.

## Shapes

Strictly rectilinear (`0px` border radius everywhere) mirroring letterpress rules, cut paper sheets, and classic Turkish newspaper grids. Hairlines use `1px` solid dividers (`#d8d1c4`, `#e3ddd0`, `#59554c`), active indicators use `1.5px`–`2px` bottom rules or cell outlines, and the embedded image uses a single crisp `1.5px solid #1f1d1a` border with no nested decorative inner frames.

## Components

- **Top Bar Actions & Primary Action (`Yazdır`):** Transparent text actions with `1.5px`-stroke inline SVG icons and `6px` gap; bottom rule appears on hover and stays anchored in `#2e4f4f` on the primary `Yazdır` action. Disabled state uses `opacity: 0.4`.
- **Navigation & Sidebar Tabs:** Plain text buttons seated on the shared `1px` bottom rail; active tab shifts to `font-weight: 600` with a `2px solid #2e4f4f` bottom rule that sits flush on the divider.
- **Unboxed Line Inputs:** Transparent `<input>` elements with zero side/top borders and a single bottom rule (`#59554c` default, `#2e4f4f` on focus, `#1f1d1a` `1.5px` for primary word entry).
- **Word Rows:** Hairline-divided (`#e3ddd0`) list rows sorted by grid number and direction (`Yatay` / `Dikey`), with unplaced entries underlined in `#8c2d23` (`Kesişim yok`). Selected row shifts to `#2e4f4f` and reveals an inline `Düzenle` button alongside the `×` remove control.
- **Crossword Grid & Cells:** Dynamic CSS Grid sized by `--cols`, `--rows`, and `--cell-size`. Default `Serbest Kenar` (`open`) collapses adjacent cell hairlines via `-1px` margins onto the `#f8f5ee` paper; `Dolu Çerçeve` (`boxed`) frames the full bounding rectangle with `#26231f` solid blocks. Numbered cells add top/left padding so single- and double-digit corner indices never collide with letters.
- **Embedded Picture Frame:** Spans `imgRect.width × imgRect.height` grid slots inside the word cluster with a single `1.5px solid #1f1d1a` border, optional archival `Baskı Tonu` (`grayscale(100%) sepia(20%) contrast(1.06)`), and a bottom caption shown only when `cellSize >= 38` and `width >= 3`.
- **Export Popover:** Floating `#fffdfa` menu anchored under `Dışa Aktar`, offering `JSON Kaydet`, `.puz İndir (Across Lite)`, and `JSON İçe Aktar` with Escape and outside-click dismissal.

## Do's and Don'ts

### Do:
- **Do** keep all inputs, buttons, and metadata rows transparent on `#f8f5ee` or `#efece3` using hairline bottom rules (`1px`–`2px`).
- **Do** use `Source Serif 4 Variable` exclusively with `latin-ext` loaded so `Ç, Ğ, İ, I, Ö, Ş, Ü` render cleanly across every weight.
- **Do** reserve `#dce5e1` strictly for active crossword word highlighting and browser text selection.
- **Do** hide embedded image captions below `cellSize < 38` so labels never clip mid-word on narrow phones.
- **Do** keep `1px` collapsed gridlines in `Serbest Kenar` mode so adjoining squares never double to `2px`.

### Don't:
- **Don't** place filled rectangles, bordered boxes, or pill badges behind text labels or text inputs.
- **Don't** introduce abrupt font changes (no sans-serif UI chrome or monospace counters).
- **Don't** use CSS or SVG gradients anywhere in the interface or illustrations.
- **Don't** use emojis or Unicode pictographs in place of `1.5px`-stroke SVG icons.
- **Don't** add text-clue editors, clue lists, or test-solve controls to this desk.
