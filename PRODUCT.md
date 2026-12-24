# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript

## Users

Newsletter and small-publication editors in Turkey preparing recurring print and web crossword puzzles for their issues.

## Product Purpose

A Turkish Crosserville-inspired editorial crossword construction studio (*Bulmaca Atölyesi*) with fixed, pre-selected grid dimensions (`4×4` up to `25×25`), symmetry modes, interactive keyboard entry, arbitrary-size embedded pictures inside the grid, live scored Turkish candidate lookup, CSP backtracking auto-fill, linked Across/Down clue editing, optionality heat map diagnostics, restore points, and press-ready exports.

## Positioning

A Turkish-language equivalent of Crosserville designed for print-journal and newsletter editors—combining exact fixed-grid authoring, native Turkish orthography (`Ç, Ğ, İ, I, Ö, Ş, Ü`), freely resizable/draggable embedded pictures of any `W × H` cell dimensions inside the grid, local scored word-list autofill, and archival editorial print sheets in one calm desk.

## Operating Context

Editors work on recurring publication issues (weekly or monthly newsletters, literary journals, local periodicals), preparing puzzles for both print layout and web distribution. The entire interface, word list, starter puzzle, clues, keyboard shortcuts, diagnostics, and print sheets operate in Turkish (`tr-TR`).

## Capabilities and Constraints

- **Fixed pre-selected grid dimensions:** Editors set `Genişlik × Yükseklik` upfront (`4..25`) with presets (`7×7`, `9×9`, `11×11`, `13×13`, `15×15`) and symmetry modes (`180°`, `Yatay`, `Dikey`, `Yok`). Resizing preserves overlapping letters and blocks.
- **Interactive Crosserville-style grid editor:** Cell-by-cell Turkish keyboard typing (`i→İ`, `ı→I`, `ç→Ç`, `ğ→Ğ`, `ö→Ö`, `ş→Ş`, `ü→Ü`), black-square toggling with symmetry, undo/redo (`Ctrl+Z` / `Ctrl+Shift+Z`), arrow/tab navigation, right-click slot candidate menu, grayed forced-letter hints (`Shift+Enter`), constrained-slot indicators, and optionality heat map (`Ctrl+Shift+H`).
- **Arbitrary-size embedded pictures inside the grid:** Editors can place one or more images of ANY `W × H` cell size (`1×1` up to `cols × rows`) anywhere inside the grid—by dragging to move, dragging the bottom-right handle to resize, drag-drawing in `Görsel Çiz` mode, or entering exact `Genişlik / Yükseklik / Satır / Sütun` coordinates. Images keep their original colors and have no caption text.
- **Word list:** Exclusively powered by `kelimeler.txt` (`89` Turkish entries), supporting editable scores, exclusions, wildcard/regex search, and backtracking CSP auto-fill (`Bölgeyi Doldur` and `Tümünü Doldur`).
- **Linked clue editor:** Synchronized `Soldan Sağa` and `Yukarıdan Aşağıya` clue lists with active-slot sync, missing-clue filter, completion metrics, and inline active-slot clue editing beneath the grid.
- **Diagnostics, restore points & multi-issue archive:** Live grid statistics (word count, block %, image area, average length, 3-letter/2-letter counts, fill %, duplicates, optionality), local restore points, and `localStorage` issue archive.
- **Print & export:** A4 print preview and `@media print` sheets (`Boş Bulmaca`, `Cevap Anahtarı`, `İkisi Birlikte`, optional two-column clues), JSON save/load, Across Lite `.puz`, and `.ipuz`.
- **Language:** Entire app must be in Turkish.
- **Binding user constraints:** Old journal vibes; no background boxes behind text or text inputs; no abrupt font changes; no gradients; no emojis.

## Brand Commitments

- **Minimalist monochrome UI:** Pure black & white interface palette (`#FFFFFF`, `#F7F7F7`, `#111111`, `#555555`, `#D4D4D4`, `#EBEBEB`) with full-color embedded images and single unified `Source Serif 4 Variable` typography.
- **Strict surface constraints (binding):**
  - No background boxes behind text or text inputs.
  - No abrupt font changes.
  - No gradients.
  - No emojis.
- **Language:** Turkish throughout.

## Evidence on Hand

- Built starter puzzle (`Matbaa ve Sözcükler`, 11×11), engraved journal plates, and built-in Turkish word list are authored as demonstration data; no commercial claims or external user metrics exist and none will be fabricated.

## Product Principles

1. **Familiar constructor power, zero clutter:** Match Crosserville's productive multi-pane workflow with calm hairline organization.
2. **Native Turkish orthography everywhere:** Normalization, candidate lookup, auto-fill, duplicate detection, clues, and exports handle `Ç, Ğ, İ, I, Ö, Ş, Ü` accurately.
3. **Images as first-class grid structure:** Any `W × H` embedded picture breaks slots, renumbers cleanly, and moves/resizes directly on the grid.
4. **Quiet typographic clarity:** Hierarchy comes from alignment, hairlines, spacing, and a single unified serif family—never filled boxes behind text, abrupt font shifts, gradients, or emojis.

## Accessibility & Inclusion

- Complete keyboard workflow with Turkish shortcut guide (`Kısayollar`), WCAG AA contrast, and Turkish ARIA labels across grid squares and controls.
