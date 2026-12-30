import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateSkyInput } from '../src/sky-input.js'
import { parseCodex } from '../src/codex.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import { buildDeepSynthesis } from '../src/deep-synthesis.js'
import { buildReceiptData, formatPlainTextReceipt } from '../src/receipt-formatter.js'
import { MAJOR_BODIES } from '../src/chart.js'
import { planetaryCourts, populatedCourts } from '../src/reading.js'

const codexMd = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMd)

test('validateSkyInput rejects invalid momentIso and never substitutes new Date()', () => {
  const bad = validateSkyInput({ mode: 'birth', momentIso: 'not-a-date', ianaTimezone: 'America/Toronto' })
  assert.equal(bad.ok, false)
  assert.equal(bad.field, 'momentIso')
  assert.match(bad.error, /invalid/i)

  const rollover = validateSkyInput({ mode: 'birth', momentIso: '2026-02-31T12:00', ianaTimezone: 'America/Toronto' })
  assert.equal(rollover.ok, false)
  assert.equal(rollover.field, 'momentIso')

  const rolloverUtc = validateSkyInput({ mode: 'birth', momentIso: '2026-02-31T12:00:00Z' })
  assert.equal(rolloverUtc.ok, false)
  assert.equal(rolloverUtc.field, 'momentIso')

  const missing = validateSkyInput({ mode: 'birth', momentIso: '', ianaTimezone: 'America/Toronto' })
  assert.equal(missing.ok, false)
  assert.equal(missing.field, 'momentIso')
})

test('validateSkyInput rejects invalid ianaTimezone and nonexistent DST gap times', () => {
  const badTz = validateSkyInput({ mode: 'birth', momentIso: '2026-06-15T10:30', ianaTimezone: 'Mars/Olympus' })
  assert.equal(badTz.ok, false)
  assert.equal(badTz.field, 'ianaTimezone')
  assert.match(badTz.error, /timezone/i)

  const badTzWithUtc = validateSkyInput({ mode: 'birth', momentIso: '2026-06-15T14:30:00Z', ianaTimezone: 'Not/Real' })
  assert.equal(badTzWithUtc.ok, false)
  assert.equal(badTzWithUtc.field, 'ianaTimezone')

  // 2026-03-08 02:30 does not exist in America/Toronto (spring forward)
  const dstGap = validateSkyInput({ mode: 'birth', momentIso: '2026-03-08T02:30', ianaTimezone: 'America/Toronto' })
  assert.equal(dstGap.ok, false)
  assert.equal(dstGap.field, 'momentIso')
})

test('validateSkyInput accepts valid local+IANA, UTC ISO, and live mode defaults', () => {
  const local = validateSkyInput({ mode: 'birth', momentIso: '2026-06-15T10:30', ianaTimezone: 'America/Toronto' })
  assert.equal(local.ok, true)
  assert.equal(local.instant, '2026-06-15T14:30:00.000Z')

  const withSeconds = validateSkyInput({ mode: 'birth', momentIso: '2026-06-15T10:30:00', ianaTimezone: 'America/Toronto' })
  assert.equal(withSeconds.ok, true)
  assert.equal(withSeconds.instant, '2026-06-15T14:30:00.000Z')

  const utc = validateSkyInput({ mode: 'birth', momentIso: '1985-07-15T12:00:00.000Z' })
  assert.equal(utc.ok, true)
  assert.equal(utc.instant, '1985-07-15T12:00:00.000Z')

  const live = validateSkyInput({ mode: 'live' })
  assert.equal(live.ok, true)
  assert.ok(Number.isFinite(live.date.getTime()))
})

test('computeInstantSky returns explicit coverage metadata for anchor vs non-anchor dates', () => {
  const nonAnchor = computeInstantSky({
    glyphs,
    instant: '1985-07-15T12:00:00.000Z',
    perspective: 'heliocentric',
  })
  assert.equal(nonAnchor.isAnchorEpoch, false)
  assert.equal(nonAnchor.matchedGlyphCount, 96)
  assert.equal(nonAnchor.totalGlyphCount, 96)
  assert.equal(nonAnchor.glyphPlacements.size, 105)

  const anchor = computeInstantSky({
    glyphs,
    instant: '2000-01-01T12:00:00.000Z',
    perspective: 'geocentric',
  })
  assert.equal(anchor.isAnchorEpoch, true)
  assert.equal(anchor.matchedGlyphCount, 96)
  assert.equal(anchor.totalGlyphCount, 96)
  assert.equal(anchor.glyphPlacements.size, 105)
})

test('buildDeepSynthesis and formatPlainTextReceipt surface degraded companion coverage when companion glyphs are missing', () => {
  const primarySky = computeInstantSky({
    glyphs,
    instant: '2000-01-01T12:00:00.000Z',
    perspective: 'geocentric',
  })

  const courts = planetaryCourts(glyphs, primarySky.glyphPlacements, primarySky.majorPlacements, MAJOR_BODIES)
  const populated = populatedCourts(courts)
  const baseReading = {
    isHelio: false,
    majorBodies: MAJOR_BODIES,
    courts,
    populatedCourts: populated,
    silentCourts: [],
    angles: [],
    nodeResults: [],
    populatedNodes: [],
    cluster: null,
    chordFamilies: new Map(),
    gatesOcc: [],
    silentGates: [],
    walk: [],
    braid: [],
    transmission: { evidence: [] },
    sentence: 'Test chart sentence.',
    evidence: [],
  }

  // Full offline Keplerian companion coverage should NOT be flagged as degraded
  const fullCompanion = buildDeepSynthesis({
    readingData: baseReading,
    glyphs,
    majorPlacements: primarySky.majorPlacements,
    skyPlacements: primarySky.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: [],
    companionCoverage: {
      isAnchorEpoch: false,
      matchedGlyphCount: 96,
      totalGlyphCount: 96,
    },
  })
  assert.equal(fullCompanion.companionDegraded, false)
  assert.equal(fullCompanion.companionCoverageNotice, null)

  // Missing companion glyph placements MUST be flagged as degraded and surfaced in receipts
  const deepSynthesis = buildDeepSynthesis({
    readingData: baseReading,
    glyphs,
    majorPlacements: primarySky.majorPlacements,
    skyPlacements: primarySky.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: [],
    companionCoverage: {
      isAnchorEpoch: false,
      matchedGlyphCount: 0,
      totalGlyphCount: 96,
    },
  })

  assert.equal(deepSynthesis.companionDegraded, true)
  assert.ok(deepSynthesis.companionCoverageNotice)
  assert.match(deepSynthesis.companionCoverageNotice, /unavailable/i)
  assert.match(deepSynthesis.companionCoverageNotice, /anchor epoch/i)

  const receipt = buildReceiptData({
    readingData: { ...baseReading, deepSynthesis },
    majorPlacements: primarySky.majorPlacements,
    skyPlacements: primarySky.glyphPlacements,
    chartAngles: null,
    angleConfidence: 'exact',
    birthParams: {
      name: 'TEST SEEKER',
      moment: '1985-07-15T12:00',
      city: 'Toronto, Ontario, Canada',
      latitude: 43.6479,
      longitude: -79.4001,
      timezone: 'America/Toronto',
    },
    skyTimestamp: '1985-07-15T12:00:00.000Z',
    skyMode: 'birth',
    perspective: 'geocentric',
    ephemerisSource: 'NASA/JPL Horizons Ephemeris',
  })

  const text = formatPlainTextReceipt(receipt)
  assert.match(text, /NOTICE: COMPANION COURTS UNAVAILABLE/i)
  assert.match(text, /minor-planet\s+courts are unavailable/i)
  assert.match(text, /anchor epoch/i)
})
