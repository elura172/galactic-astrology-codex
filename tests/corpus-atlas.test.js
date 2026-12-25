import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseCodex } from '../src/codex.js'
import { buildCorpusAtlas } from '../src/corpus-atlas.js'
import { CORPUS_TRANSIT_STUDY } from '../src/corpus-transit-findings.js'
import { buildShareUrl, parseShareParams } from '../src/specimen-card.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const codexText = readFileSync(resolve(__dirname, '../codex_of_celestial_glyphs.md'), 'utf8')
const glyphs = parseCodex(codexText)

test('buildCorpusAtlas computes all 41 Horizons figures with seam deduplication and frame split metrics', () => {
  const atlas = buildCorpusAtlas(glyphs)
  assert.equal(atlas.subjects.length, 41)
  assert.equal(atlas.summary.totalSubjects, 41)
  assert.equal(atlas.summary.minYear, 1749)
  assert.equal(atlas.summary.maxYear, 1967)
  assert.equal(atlas.summary.highPrecisionCount, atlas.summary.aaCount + atlas.summary.aCount)
  assert.ok(atlas.summary.highPrecisionCount >= 36)

  const domainSum =
    atlas.summary.domainCounts.music +
    atlas.summary.domainCounts.science +
    atlas.summary.domainCounts.literature +
    atlas.summary.domainCounts.artfilm +
    atlas.summary.domainCounts.mind
  assert.equal(domainSum, 41)

  // Seam Voices must be deduplicated by physical body (no duplicate planet|bodyKey in a subject's invariants)
  for (const subject of atlas.subjects) {
    const keys = new Set()
    for (const inv of subject.crossFrameInvariants) {
      const k = `${inv.planet}|${inv.bodyKey}`
      assert.ok(!keys.has(k), `Duplicate cross-frame invariant ${k} in ${subject.name}`)
      keys.add(k)
      assert.ok(inv.lineage && inv.lineage.length > 0, `Missing starline lineage on ${inv.glyph}`)
    }
    for (const hit of [...subject.topGeoExact, ...subject.topHelioExact]) {
      assert.ok(
        hit.rawOrb <= 1.0 && hit.tier === 'exact',
        `Non-exact contact leaked into exact list: ${subject.name} ${hit.planet}-${hit.glyph} (${hit.rawOrb}°)`,
      )
    }
  }

  // Regression guard for >1.0° contacts that round to 1.000° at 3 decimals
  // (Curie helio Uranus-Chariklo = 1.0005°, Ramanujan geo Moon-Goethe = 1.0003°)
  const curie = atlas.subjects.find((s) => s.id === 'curie')
  assert.equal(curie.helioExactCount, 5)
  const ramanujan = atlas.subjects.find((s) => s.id === 'ramanujan')
  assert.equal(ramanujan.geoExactCount, 5)

  // Curated addition Frank Herbert appears with exact Horizons hits, cross-frame invariant, and 2 turning points
  const herbert = atlas.subjects.find((s) => s.id === 'herbert')
  assert.ok(herbert, 'Frank Herbert must be included in Corpus Atlas')
  assert.equal(herbert.roddenRating, 'AA')
  assert.equal(herbert.domainBucket, 'literature')
  assert.ok(herbert.crossFrameInvariants.some((i) => i.glyph === 'Ixion' && i.planet === 'Saturn'))
  assert.equal(herbert.turningPoints.length, 2)
  assert.deepEqual(
    herbert.turningPoints.map((tp) => tp.id),
    ['herbert-dunes', 'herbert-dune-published'],
  )

  // Earth vs Solar split partitions the cohort cleanly
  assert.equal(atlas.summary.subjectsWithInvariants + atlas.summary.subjectsPureDivergence, 41)
  assert.ok(atlas.frameSplit.pureDivergenceSubjects.some((s) => s.id === 'vangogh'))
  assert.ok(atlas.frameSplit.topRecurringSeats.length === 12)
  assert.equal(atlas.namesakeAudit.selfResonance.length, 3)
  assert.equal(atlas.namesakeAudit.crossResonance.length, 7)
})

test('CORPUS_TRANSIT_STUDY preserves exact 54-vs-54 Horizons timing statistics and event integrity', () => {
  assert.equal(CORPUS_TRANSIT_STUDY.counts.subjects, 40)
  assert.equal(CORPUS_TRANSIT_STUDY.counts.turningPoints, 54)
  assert.equal(CORPUS_TRANSIT_STUDY.counts.controls, 54)
  assert.equal(CORPUS_TRANSIT_STUDY.events.length, 54)

  const { crossFrameOuter } = CORPUS_TRANSIT_STUDY.headline
  assert.equal(crossFrameOuter.tpTotal, 69)
  assert.equal(crossFrameOuter.ctrlTotal, 45)
  assert.ok(crossFrameOuter.tpAvg > crossFrameOuter.ctrlAvg)
  assert.ok(crossFrameOuter.oneSidedP < 0.03)
  assert.ok(crossFrameOuter.twoSidedP < 0.05)
  assert.ok(crossFrameOuter.batch1.tpAvg > crossFrameOuter.batch1.ctrlAvg)
  assert.ok(crossFrameOuter.holdout.tpAvg > crossFrameOuter.holdout.ctrlAvg)

  const atlas = buildCorpusAtlas(glyphs)
  const subjectIds = new Set(atlas.subjects.map((s) => s.id))
  for (const ev of CORPUS_TRANSIT_STUDY.events) {
    assert.ok(
      subjectIds.has(ev.subjectId),
      `Event ${ev.id} references unknown subject ${ev.subjectId}`,
    )
    assert.ok(ev.title && ev.date)
  }
})

test('Atlas deep-link round-trips cleanly and strips personal natal coordinates when sharing', () => {
  const parsed = parseShareParams('?tab=atlas')
  assert.equal(parsed.kind, 'default')
  assert.equal(parsed.tab, 'atlas')

  const shareUrl = buildShareUrl({
    origin: 'https://galactic-astrology-codex.vercel.app',
    pathname: '/',
    tab: 'atlas',
    perspective: 'geocentric',
    activeHistoricalId: null,
    skyMode: 'birth',
    birthParams: {
      name: 'PRIVATE USER',
      moment: '1988-04-12T08:15',
      latitude: 43.6532,
      longitude: -79.3832,
      timezone: 'America/Toronto',
      city: 'Toronto, Canada',
      confidence: 'exact',
    },
  })

  const u = new URL(shareUrl)
  assert.equal(u.searchParams.get('tab'), 'atlas')
  assert.equal(u.searchParams.get('moment'), null)
  assert.equal(u.searchParams.get('lat'), null)
  assert.equal(u.searchParams.get('lon'), null)
  assert.equal(u.searchParams.get('city'), null)
  assert.equal(u.searchParams.get('tz'), null)
})
