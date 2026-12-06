# Design: More Profit USA proposal pages

The locked system for every page under `/proposals/` that is generated from `proposals/_template/`. Every Hallmark run on a proposal reads this first, and proposal pages share it. Change it on purpose; the file is the rule. The rest of moreprofitusa.com keeps its own system in `/assets/site.css`; proposal pages reuse that file only for the site header and footer.

## System
- Genre: editorial, case-file register. A private document read once, carefully, by one person.
- Shape: Long Document. A hero film, then chapters, each one idea set big, ending on the terms.
- Theme: custom (vibe: "case file, screening room, navy and gold").
- Standard: clean and premium. Generous space (`--pp-sec` between sections; where two sections meet on the same surface, or a band would sit empty, the join tightens to `--s-8`). No ornament: every rule, fill and colour change carries information (a state, a rank, a lock, a highlight). No eyebrows, no tracked capitals, no icons, no video.
- Every page stays `noindex, nofollow, noarchive`.

## Tokens
`proposals/assets/tokens.css` is the source of truth.
- Colour: Profit Navy `#063978` is the ink and the primary surface; Profit Gold `#DEB540` is the single signal. Night `#03193a` is the chapter surface. Gold never sits on paper as text; use `--pp-gold-deep`.
- Type: Archivo for display, Inter for body. One scale only: `--t-xs` 14, `--t-sm` 16, `--t-base` 18, `--t-md` 22, `--t-lg` 24 to 28, `--t-xl` 32 to 48, `--t-2xl` 44 to 80, `--t-3xl` 72 to 136, `--t-mega` 150 to 400. No other font size appears in the stylesheet.
- Space: the 4px scale `--s-1` to `--s-10`; one column gap `--pp-col`; one measure `--pp-measure`.
- Shape: controls `--r-ctl` 8px; cells `--r-cell` 4px; everything else square.

## Controls
- Primary: gold fill, navy text, 8px radius, 52px tall. One per screen.
- Secondary: transparent, 2px currentColor border, same radius, 44px tall.
- Focus: 3px outline, navy on light surfaces and gold on navy, offset 3px, instant.

## Components
Each is rendered by `proposals/_template/build.mjs` from `prospect.json` (ARI pages live at `ari/<slug>/`; the standings and the rubric come from `ari/_data/san-francisco.json` through `ari/_tools/release.mjs`, the same source that writes the scorecard guide) and styled in `proposals/assets/proposal.css`.

| Component | Class | Data | What carries information |
| --- | --- | --- | --- |
| Standings table | `.ppStand` | `standings` | bar length is the score, shown at its final value; the prospect row is pinned last in gold |
| Citations list | `.ppCites` | `evidence`, `evidenceMore` | a white panel on the `--pp-mist` band; the numeral is the citation index; every verdict value carries `.ppVerdict`; a gold top rule marks the side in error |
| Field map | `.ppMap` | `fieldMap` | each cell is lit (solid gold), dim (gold at a third, outlined) or dark (filled `--pp-dark-cell`, labelled with `darkLabel`); every cell carries its state in text; the header shows platform marks (Google, YouTube, LinkedIn, Instagram) from `build.mjs`, coloured by the `--mk-*` tokens; the name column is frozen while the map scrolls sideways |
| Gap list | `.ppGaps` | `gaps`, `current` | the record line by line in rubric order (Google profile and reviews, citations, flagship, Google top results, YouTube); points held and points open on the right; the inspection tiles below, 16 in gold |
| Rubric calculator | `.ppSim` | the release rubric, `current` | one control per rubric line, exactly as published; the engines band is hatched because it is locked |
| About the record | `.ppRecord` | `record` | a measurement page closes on its method links and a corrections address, never an offer |
| Full screen number chapter | `.ppChapter` | `buyer.screens` | one number per screen at `--t-mega`, one sentence, the source small at the foot |

## Motion
- Character: calm. The hero film is the only motion: an 800ms title hold, 1100ms after each typed question, a names ticker that settles under the stage, and a Replay control on the final card. The standings render at their final values; chapters are still.
- Anchor stops clear the sticky header by 24px: `scroll-padding-top` is `--pp-hdr-h` plus `--pp-hdr-gap`, and proposal.js measures the real header.
- `transform` and `opacity` only. Content is visible with scripting off; script-only hidden states sit under `.js`. Under reduced motion everything ends at once.

## Exports
`tokens.css` in this folder. Pages link it before `proposal.css`.
