# Galactic Astrology Codex

A **108-seat celestial astrolabe** and **NASA/JPL Horizons ephemeris instrument** built on a unified canonical manuscript, dual-frame (Earth Geocentric & Solar Heliocentric) astronomical calculation, and an empirical 41-chart historical verification atlas.

**Live Instrument:** [galactic-astrology-codex.vercel.app](https://galactic-astrology-codex.vercel.app/)

---

## What It Does

- **Instant Dual-Frame Chart Casting** — Casts both **Geocentric (Earth Vessel)** and **Heliocentric (Solar Soul Root)** skies across 10 major planets and 96 distinct minor-planet/asteroid catalogue bodies using an offline Keplerian solver for instant rendering, with optional live **NASA/JPL Horizons** verification via `/api/ephemeris`.
- **108-Seat Radial Mandala & Five Chords** — Interactive wheel displaying all 108 canonical seats, the **Nine Seams**, and the five decagonal chords (**36° Step**, **72° Gift**, **108° Vow**, **144° Spiral**, **180° Mirror**), paired with a Seat Inspector and just-intonation acoustic profiles.
- **41-Figure Verification Atlas (1749–1967)** — Empirically verified NASA/JPL Horizons historical corpus featuring Rodden-rated charts, a **54-vs-54 turning-point transit backtest**, Earth/Solar frame-split analysis, Unmanifested Gifts & Frame Tension lens, and a namesake glyph audit.
- **Synastry & Shareable Artifacts** — Side-by-side synastry comparison (between custom charts or any of the 41 archive figures), Life-Year Transit Scrubber, privacy-safe deep links, archival SVG **Specimen Cards**, and an ESC/POS receipt dispenser kiosk.
- **3D Heliocentric Orrery & 12 Star Lineages** — Interactive 3D heliocentric solar view braided with the 12 Star Lineages, 10-gate decagonal Initiatory Walk, Sky Calibration, and Chamber Workspace.
- **Hybrid Stage-2 Alchemical Synthesis** — Deterministic Stage-1 evidence packet composition with optional Stage-2 LLM synthesis via `/api/synthesize` (Gemini, OpenRouter, or local LM Studio).

---

## Canonical Architecture

The interface imports the canonical Markdown manuscripts directly so the explorer stays locked to the source texts:

| File | Role |
| --- | --- |
| [`codex_of_celestial_glyphs.md`](./codex_of_celestial_glyphs.md) | Primary 108-seat canon (105 catalogue-backed seats + 3 invoked presences, 99 unique voices, 9 Seams) and the Five Chords of the Wheel. |
| [`star_lineage_companion_codex.md`](./star_lineage_companion_codex.md) | Twelve ratified Star Lineages braided 1:1 with the twelve dodecahedral faces, echo webs, practices, and Outer Court. |
| [`natal_resonance_template.md`](./natal_resonance_template.md) | Sanitized structure and integrity checklist for natal readings. |
| [`EPHEMERIS_ARCHITECTURE.md`](./EPHEMERIS_ARCHITECTURE.md) | Calculation layers, JPL Horizons provider boundary, normalized placement schema, and privacy rules. |
| [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) | Visual language, archival typography, and pigment tokens. |

> The `files/` directory preserves source manuscripts from the canonical merge for provenance. Personal natal readings remain local and are excluded from version control (`.gitignore`).

---

## Stack & Project Layout

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, custom Canvas/SVG instruments
- **Serverless API (Vercel):**
  - `api/ephemeris.js` — NASA/JPL Horizons proxy with bounded concurrency, retry backoff, and immutable caching
  - `api/geocode.js` — Open-Meteo city search with offline gazetteer fallback and rate limiting
  - `api/synthesize.js` — Stage-2 AI synthesis endpoint (origin-checked, rate-limited, backed by `server/ai-alchemist.js`)
- **Offline Phone Engine:** `src-phone/` compiled into `dist-phone/` via `scripts/build-phone-engine.js`

```text
api/               Vercel serverless functions (ephemeris, geocode, synthesize)
server/            Shared Horizons client, Stage-2 AI alchemist, local sky server
src/               React app, ephemeris/astrology engines, 41-figure atlas, synastry, cards
src-phone/         Standalone offline Keplerian & reading-pass engine
scripts/           Reference audits, backtests, Horizons builders, phone-engine compiler
tests/             Node test runner suite (135 tests)
```

---

## Local Development

Requires **Node.js 22+**.

```bash
npm install
npm run dev
```

To run the local Horizons ephemeris & geocoding proxy alongside Vite (`http://127.0.0.1:8787`):

```bash
npm run sky
```

### Phone Edition (`/phone`)

A mobile-first, keyboard- and screen-reader-accessible edition of the Codex is served at `/phone` (and `/phone/`) in both local Vite development (`npm run dev`) and Vercel production. It lazy-loads a dedicated React shell (`src/components/phone/PhoneApp.jsx`) backed by the canonical `src-phone/` engine modules (`dist-phone/codex-data.js`), supporting the Threshold gate, the dodecahedral Wheel and Glyph Chamber, the Twelve Star Lineages, the Five Chords, and the Natal Resonance Pass.

### Environment Variables

Copy `.env.example` to `.env.local` if you want to enable Stage-2 AI synthesis or customize CORS:

```bash
cp .env.example .env.local
```

All core chart casting, 41-figure atlas exploration, synastry, and Stage-1 deterministic readings work **without** any API keys.

### Common Commands

```bash
npm test                     # Run unit & integration tests
npm run build                # Rebuild phone engine and Vite production build
npm run check:phone          # Verify offline phone engine parity with src/
npm run preview              # Preview production dist/ locally
npm run backtest             # Run empirical historical cohort backtest
npm run backtest:transits    # Run 54-vs-54 turning-point transit backtest
npm run audit:reference      # Audit canonical seat & Horizons manifest integrity
```

---

## Privacy Boundary

- Birth dates, times, coordinates, and names are transient by default and never committed to the repository.
- Shareable deep links for the Verification Atlas strip personal natal coordinates automatically.
- Synthesis packets omit raw birthplace strings and reader identity before reaching any LLM provider.
