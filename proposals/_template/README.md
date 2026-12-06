# ARI page template

One page per person, driven by one data file. ARI pages are measurement reports: no pricing, no work list, nothing that offers work.

1. Copy `_private/ari/john-solaegui/prospect.json` to `ari/<new-slug>/prospect.json`. Data that must not be published goes under `_private/<page path>/prospect.json` instead: the builder reads it from there first, and `_private/` is never committed, so the site never serves it. Keep a backup of `_private/` outside this folder.
2. Change every person-specific value in it (names, findings, citations, the record in `current`, the gap list, dates).
3. Run `node proposals/_template/build.mjs ari/<new-slug>` to write `index.html`.
4. Commit and push to main. GitHub Pages serves it at `/ari/<new-slug>/`.

The standings and the rubric are not in `prospect.json`. They come from `ari/_data/san-francisco.json`, scored by `ari/_tools/release.mjs`. After changing that data, run `node ari/_tools/release.mjs --write` to rewrite the scorecard guide's standings, agent chips and rubric table, then rebuild every ARI page, so both places carry the same totals.

Shared files: `template.html` (site header, menu and footer, copied from the live site), `build.mjs` (renders the static page), and `/proposals/assets/proposal.css` and `proposal.js` (the film, the rubric calculator and the countdown). Sections for `work`, `whiteGlove` and `terms` render only when present, for private proposals. Pages are noindex and not in the sitemap.
