# Galactic Astrology Codex

## Canonical files

- `codex_of_celestial_glyphs.md` — the primary 108-seat canon, including the Five
  Chords of the Wheel.
- `star_lineage_companion_codex.md` — the twelve ratified Star Lineages, their face
  braid, echo webs, practices, and Outer Court.
- `natal_resonance_template.md` — the sanitized structure and integrity checklist for
  future natal readings.

The `files/` directory preserves the pasted source manuscripts used for the July 2026
canonical merge. Those files are retained as provenance and are not the working canon.
Personal natal readings remain local and are excluded from version control.

## Canon census

- 108 numbered seats, continuous from 01 through 108
- 105 catalogue-backed seats and three invoked-presence seats
- 99 unique voices: 96 distinct catalogue bodies and three invoked presences
- Nine deliberately repeated voices forming the Nine Seams
- Twelve Star Lineages braided one-to-one with the twelve dodecahedral faces
- Thirteen historical phantom-seat repairs, all closed

## Editorial status

The census, face braid, lineage structure, and healing ledger are reconciled. The
canonical manuscripts and sanitized reading template are the baseline for subsequent
interface, editorial, export, and publication work.

## Interface development

The repository ships a single unified, responsive React 19 + Vite application for both
desktop and mobile viewports. Legacy `/phone` links redirect automatically to `/`.

```bash
npm ci
npm run dev
npm test
npm run build
```

The interface imports the canonical Markdown directly, keeping the visual explorer in
sync with the manuscripts without any separate phone bundle or manual template patching.
GitHub Actions CI (`.github/workflows/ci.yml`) runs `npm test` and `npm run build` on
every pull request and push to `main`. Its visual direction is recorded in
`DESIGN_SYSTEM.md`.
