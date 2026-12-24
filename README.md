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

```bash
npm install
npm run dev
npm run build
```

The interface imports the canonical Markdown directly, keeping the visual explorer in
sync with the manuscripts. Its visual direction is recorded in `DESIGN_SYSTEM.md`.

### Phone edition (`/phone`)

A mobile-first, keyboard- and screen-reader-accessible edition of the Codex is served
at `/phone` (and `/phone/`) in both local Vite development (`npm run dev`) and Vercel
production. It lazy-loads a dedicated React shell (`src/components/phone/PhoneApp.jsx`)
backed by the canonical `src-phone/` engine modules (`dist-phone/codex-data.js`),
supporting the Threshold gate, the dodecahedral Wheel and Glyph Chamber, the Twelve
Star Lineages, the Five Chords, and the Natal Resonance Pass.
