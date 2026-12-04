# Prospect proposal template

One page per prospect, driven by one data file.

1. Copy `proposals/john-solaegui/prospect.json` to `proposals/<new-slug>/prospect.json`.
2. Change every value in it (names, scores, findings, evidence, current rubric state, controls, work, dates, terms).
3. Run `node proposals/_template/build.mjs proposals/<new-slug>` to write `index.html`.
4. Commit and push to main. GitHub Pages serves it at `/proposals/<new-slug>/`.

Shared files: `template.html` (site header, menu and footer, copied from the live site), `build.mjs` (renders the static page), and `/proposals/assets/proposal.css` and `proposal.js` (the film, standings count-up, score simulator and countdown). Pages are noindex and not in the sitemap.

A control in `controls` with `"line": null` scores no rubric points; point it at a rubric line id to make it move one.
