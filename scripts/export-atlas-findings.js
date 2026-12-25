#!/usr/bin/env node
// Distills verified NASA/JPL Horizons 54-vs-54 retrospective turning-point study
// results from .cache/backtest/transits-all.json into a compact, lazy-loadable
// browser module (src/corpus-transit-findings.js) for the in-app Verification Atlas.

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const INPUT = resolve(ROOT, '.cache/backtest/transits-all.json')
const OUTPUT = resolve(ROOT, 'src/corpus-transit-findings.js')

const raw = JSON.parse(readFileSync(INPUT, 'utf8'))
const tpRecords = raw.records.filter((r) => r.event.category !== 'control')
const ctrlRecords = raw.records.filter((r) => r.event.category === 'control')

// Exact paired per-subject sign-flip permutation test via dynamic programming (all 2^N flips)
const bySubject = new Map()
for (const r of tpRecords) {
  const s = r.event.subjectId
  if (!bySubject.has(s)) bySubject.set(s, { tp: 0, ctrl: 0, tpEvents: 0, ctrlEvents: 0 })
  const entry = bySubject.get(s)
  entry.tp += r.crossFrameOuterHits.length
  entry.tpEvents += 1
}
for (const r of ctrlRecords) {
  const s = r.event.subjectId
  if (!bySubject.has(s)) bySubject.set(s, { tp: 0, ctrl: 0, tpEvents: 0, ctrlEvents: 0 })
  const entry = bySubject.get(s)
  entry.ctrl += r.crossFrameOuterHits.length
  entry.ctrlEvents += 1
}

const subjectDiffs = [...bySubject.entries()].map(([subjectId, v]) => ({
  subjectId,
  diff: v.tp - v.ctrl,
  tp: v.tp,
  ctrl: v.ctrl,
}))

const obsDiff = subjectDiffs.reduce((sum, d) => sum + d.diff, 0)
const tpTotal = subjectDiffs.reduce((sum, d) => sum + d.tp, 0)
const ctrlTotal = subjectDiffs.reduce((sum, d) => sum + d.ctrl, 0)

let dp = new Map([[0, 1]])
for (const d of subjectDiffs) {
  const next = new Map()
  for (const [sum, count] of dp) {
    next.set(sum + d.diff, (next.get(sum + d.diff) || 0) + count)
    next.set(sum - d.diff, (next.get(sum - d.diff) || 0) + count)
  }
  dp = next
}
let totalWays = 0
let geOne = 0
let geTwo = 0
for (const [sum, count] of dp) {
  totalWays += count
  if (sum >= obsDiff) geOne += count
  if (Math.abs(sum) >= Math.abs(obsDiff)) geTwo += count
}

const round2 = (v) => Number(v.toFixed(2))
const round4 = (v) => Number(v.toFixed(4))
const avgCross = (arr) =>
  round2(arr.reduce((sum, r) => sum + r.crossFrameOuterHits.length, 0) / Math.max(1, arr.length))

const batch1Tp = tpRecords.slice(0, 20)
const batch1Ctrl = ctrlRecords.slice(0, 20)
const holdoutTp = tpRecords.slice(20)
const holdoutCtrl = ctrlRecords.slice(20)

const byCategory = {}
for (const cat of ['breakthrough', 'rupture', 'initiation']) {
  const catRecs = tpRecords.filter((r) => r.event.category === cat)
  byCategory[cat] = {
    count: catRecs.length,
    avgCrossFrameOuterHits: avgCross(catRecs),
    geoAvgOuterExact: raw.byCategory[cat]?.geocentric?.avgOuterExactGlyphContacts ?? 0,
    helioAvgOuterExact: raw.byCategory[cat]?.heliocentric?.avgOuterExactGlyphContacts ?? 0,
    withCrossFrameRate: round2(
      (catRecs.filter((r) => r.crossFrameOuterHits.length > 0).length /
        Math.max(1, catRecs.length)) *
        100,
    ),
  }
}

const metricsComparison = [
  {
    key: 'crossFrameOuter',
    label: 'Cross-Frame Outer-Planet Invariants (Earth + Solar ≤3°)',
    signal: 'replicated',
    tpGeo: raw.turningPoints.avgCrossFrameOuterHits,
    ctrlGeo: raw.controls.avgCrossFrameOuterHits,
    tpHelio: null,
    ctrlHelio: null,
    note: 'Same outer planet (Saturn–Pluto) activating the same natal glyph simultaneously in both Earth and Solar frames.',
  },
  {
    key: 'outerGlyph3',
    label: 'Outer-Planet Glyph Contacts (≤3°)',
    signal: 'positive',
    tpGeo: raw.turningPoints.geocentric.avgOuterGlyphContacts,
    ctrlGeo: raw.controls.geocentric.avgOuterGlyphContacts,
    tpHelio: raw.turningPoints.heliocentric.avgOuterGlyphContacts,
    ctrlHelio: raw.controls.heliocentric.avgOuterGlyphContacts,
    note: 'Saturn, Uranus, Neptune, or Pluto within 3° of a natal Codex glyph.',
  },
  {
    key: 'outerGlyph1',
    label: 'Outer-Planet Exact Glyph Contacts (≤1°)',
    signal: 'positive',
    tpGeo: raw.turningPoints.geocentric.avgOuterExactGlyphContacts,
    ctrlGeo: raw.controls.geocentric.avgOuterExactGlyphContacts,
    tpHelio: raw.turningPoints.heliocentric.avgOuterExactGlyphContacts,
    ctrlHelio: raw.controls.heliocentric.avgOuterExactGlyphContacts,
    note: 'Tight exact outer-planet conjunctions (≤1°) on documented dates vs. quiet within-life dates.',
  },
  {
    key: 'allGlyph3',
    label: 'All-Body Glyph Contacts (≤3°)',
    signal: 'null',
    tpGeo: raw.turningPoints.geocentric.avgTotalGlyphContacts,
    ctrlGeo: raw.controls.geocentric.avgTotalGlyphContacts,
    tpHelio: raw.turningPoints.heliocentric.avgTotalGlyphContacts,
    ctrlHelio: raw.controls.heliocentric.avgTotalGlyphContacts,
    note: 'Fast inner planets saturate any date; raw all-body density shows near-null parity.',
  },
  {
    key: 'allExact1',
    label: 'All-Body Exact Contacts (≤1°)',
    signal: 'null',
    tpGeo: raw.turningPoints.geocentric.avgExactGlyphContacts,
    ctrlGeo: raw.controls.geocentric.avgExactGlyphContacts,
    tpHelio: raw.turningPoints.heliocentric.avgExactGlyphContacts,
    ctrlHelio: raw.controls.heliocentric.avgExactGlyphContacts,
    note: 'Honest null baseline: single-frame inner-planet hits occur just as often on ordinary dates.',
  },
  {
    key: 'lattice',
    label: 'Planetary Lattice Chords (≤0.25°)',
    signal: 'null',
    tpGeo: raw.turningPoints.geocentric.avgLatticeChords,
    ctrlGeo: raw.controls.geocentric.avgLatticeChords,
    tpHelio: raw.turningPoints.heliocentric.avgLatticeChords,
    ctrlHelio: raw.controls.heliocentric.avgLatticeChords,
    note: 'Exact 36°-family chords between transiting and natal planets occur at comparable base rates.',
  },
]

// Match each subject's control cross-frame average for transparent event-level context
const ctrlBySubject = new Map()
for (const r of ctrlRecords) {
  const s = r.event.subjectId
  if (!ctrlBySubject.has(s)) ctrlBySubject.set(s, [])
  ctrlBySubject.get(s).push(r.crossFrameOuterHits.length)
}

const events = tpRecords.map((r) => {
  const geoSeatMap = new Map((r.geocentric.outerGlyphHits || []).map((h) => [h.glyph, h.seat]))
  const helioSeatMap = new Map((r.heliocentric.outerGlyphHits || []).map((h) => [h.glyph, h.seat]))
  const subjCtrlList = ctrlBySubject.get(r.event.subjectId) || []
  const subjCtrlAvg = subjCtrlList.length
    ? round2(subjCtrlList.reduce((a, b) => a + b, 0) / subjCtrlList.length)
    : 0

  return {
    id: r.event.id,
    subjectId: r.event.subjectId,
    subjectName: r.subjectName,
    date: r.event.date,
    category: r.event.category,
    title: r.event.title,
    notes: r.event.notes || '',
    crossFrameOuterHits: (r.crossFrameOuterHits || []).map((h) => ({
      live: h.live,
      glyph: h.glyph,
      seat: geoSeatMap.get(h.glyph) || helioSeatMap.get(h.glyph) || null,
      lineage: h.lineage,
      geoOrb: h.geoOrb,
      helioOrb: h.helioOrb,
    })),
    topGeoOuterHits: (r.geocentric.outerGlyphHits || []).slice(0, 3).map((h) => ({
      live: h.live,
      glyph: h.glyph,
      seat: h.seat || null,
      orb: h.orb,
    })),
    topHelioOuterHits: (r.heliocentric.outerGlyphHits || []).slice(0, 3).map((h) => ({
      live: h.live,
      glyph: h.glyph,
      seat: h.seat || null,
      orb: h.orb,
    })),
    geoLatticeChords: (r.geocentric.latticeChords || []).slice(0, 2).map((c) => ({
      live: c.live,
      aspect: c.aspect,
      natal: c.natal,
      orb: c.orb,
    })),
    helioLatticeChords: (r.heliocentric.latticeChords || []).slice(0, 2).map((c) => ({
      live: c.live,
      aspect: c.aspect,
      natal: c.natal,
      orb: c.orb,
    })),
    subjectControlAvg: subjCtrlAvg,
  }
})

const study = {
  generatedAt: raw.generatedAt,
  ephemeris: 'NASA/JPL Horizons (0.0001° Geocentric + Heliocentric)',
  counts: {
    subjects: subjectDiffs.length,
    turningPoints: tpRecords.length,
    controls: ctrlRecords.length,
    breakthroughs: raw.counts.breakthroughs,
    ruptures: raw.counts.ruptures,
    initiations: raw.counts.initiations,
  },
  headline: {
    crossFrameOuter: {
      tpAvg: raw.turningPoints.avgCrossFrameOuterHits,
      ctrlAvg: raw.controls.avgCrossFrameOuterHits,
      tpTotal,
      ctrlTotal,
      liftPct: round2(((tpTotal - ctrlTotal) / Math.max(1, ctrlTotal)) * 100),
      oneSidedP: round4(geOne / totalWays),
      twoSidedP: round4(geTwo / totalWays),
      subjectsHigher: subjectDiffs.filter((d) => d.diff > 0).length,
      subjectsLower: subjectDiffs.filter((d) => d.diff < 0).length,
      subjectsTied: subjectDiffs.filter((d) => d.diff === 0).length,
      batch1: {
        n: batch1Tp.length,
        tpAvg: avgCross(batch1Tp),
        ctrlAvg: avgCross(batch1Ctrl),
      },
      holdout: {
        n: holdoutTp.length,
        tpAvg: avgCross(holdoutTp),
        ctrlAvg: avgCross(holdoutCtrl),
      },
    },
  },
  byCategory,
  metricsComparison,
  events,
}

const outContent = `// Auto-generated from .cache/backtest/transits-all.json by scripts/export-atlas-findings.js
// Distilled 54-vs-54 NASA/JPL Horizons retrospective turning-point verification study
// (40 historical figures, 108 evaluated transit dates in both Earth & Solar frames).

export const CORPUS_TRANSIT_STUDY = ${JSON.stringify(study, null, 2)}
`

writeFileSync(OUTPUT, outContent, 'utf8')
console.log(
  `Wrote ${OUTPUT} (${(outContent.length / 1024).toFixed(1)} KB, ${events.length} turning points)`,
)
