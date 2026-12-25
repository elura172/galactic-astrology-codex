import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCodex } from '../src/codex.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import {
  formatFallbackSourceLabel,
  LIVE_HORIZONS_SOURCE,
  resolveSkyEphemeris,
} from '../src/ephemeris-fallback.js'

const codexMarkdown = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMarkdown)

test('resolveSkyEphemeris uses live Horizons when healthy without invoking offline fallback', async () => {
  let instantCalled = false
  let fetchCount = 0

  const res = await resolveSkyEphemeris({
    engine: 'horizons',
    glyphs,
    instant: '2000-01-01T12:00:00.000Z',
    persp: 'geocentric',
    fetchHorizons: async ({ bodies }) => {
      fetchCount += 1
      return {
        placements: bodies.map((b, i) => ({
          command: b.command,
          name: b.name,
          longitude: (i * 3) % 360,
          latitude: 0,
        })),
      }
    },
    computeInstant: () => {
      instantCalled = true
      throw new Error('should not fall back when Horizons succeeds')
    },
  })

  assert.equal(fetchCount, 1)
  assert.equal(instantCalled, false)
  assert.equal(res.isOfflineFallback, false)
  assert.equal(res.ephemerisError, null)
  assert.equal(res.sourceLabel, LIVE_HORIZONS_SOURCE)
  assert.ok(res.glyphPlacements.size > 0)
  assert.equal(res.majorPlacements.length, 10)
})

test('resolveSkyEphemeris falls back to bundled J2000 JPL anchors on Horizons failure', async () => {
  const res = await resolveSkyEphemeris({
    engine: 'horizons',
    glyphs,
    instant: '2000-01-01T12:00:00.000Z',
    persp: 'geocentric',
    fetchHorizons: async () => {
      throw new Error('HTTP 503: Horizons unreachable')
    },
    computeInstant: computeInstantSky,
  })

  const expectedInstant = computeInstantSky({
    glyphs,
    instant: '2000-01-01T12:00:00.000Z',
    perspective: 'geocentric',
  })
  assert.equal(res.isOfflineFallback, true)
  assert.equal(res.ephemerisError, 'HTTP 503: Horizons unreachable')
  assert.equal(res.glyphPlacements.size, expectedInstant.glyphPlacements.size)
  assert.ok(res.glyphPlacements.size >= 105)
  assert.equal(res.majorPlacements.length, 10)
  assert.match(res.sourceLabel, /Offline JPL Epoch Anchors/i)
  assert.match(res.sourceLabel, new RegExp(String(res.glyphPlacements.size)))
})

test('resolveSkyEphemeris falls back to offline multi-epoch Keplerian on off-anchor dates and preserves major-planets-only fallback when unanchored', async () => {
  const offAnchor = await resolveSkyEphemeris({
    engine: 'horizons',
    glyphs,
    instant: '2024-03-15T12:00:00.000Z',
    persp: 'geocentric',
    fetchHorizons: async () => {
      throw new Error('Network offline')
    },
    computeInstant: computeInstantSky,
  })

  assert.equal(offAnchor.isOfflineFallback, true)
  assert.equal(offAnchor.ephemerisError, 'Network offline')
  assert.equal(offAnchor.glyphPlacements.size, 105)
  assert.equal(offAnchor.majorPlacements.length, 10)
  assert.match(offAnchor.sourceLabel, /Offline Multi-Epoch Keplerian/i)

  const unanchored = await resolveSkyEphemeris({
    engine: 'horizons',
    glyphs,
    instant: '2024-03-15T12:00:00.000Z',
    persp: 'geocentric',
    fetchHorizons: async () => {
      throw new Error('Network offline')
    },
    computeInstant: () => ({
      glyphPlacements: new Map(),
      majorPlacements: offAnchor.majorPlacements,
      source: 'Offline Keplerian Major Planets Only',
    }),
  })

  assert.equal(unanchored.isOfflineFallback, true)
  assert.equal(unanchored.ephemerisError, 'Network offline')
  assert.equal(unanchored.glyphPlacements.size, 0)
  assert.equal(unanchored.majorPlacements.length, 10)
  assert.match(unanchored.sourceLabel, /Keplerian Major Planets Only/i)
})

test('resolveSkyEphemeris does not trigger fallback on AbortError', async () => {
  let instantCalled = false
  const abortErr = new Error('The operation was aborted.')
  abortErr.name = 'AbortError'

  await assert.rejects(
    () =>
      resolveSkyEphemeris({
        engine: 'horizons',
        glyphs,
        instant: '2000-01-01T12:00:00.000Z',
        persp: 'geocentric',
        fetchHorizons: async () => {
          throw abortErr
        },
        computeInstant: () => {
          instantCalled = true
          return { glyphPlacements: new Map(), majorPlacements: [], source: '' }
        },
      }),
    (err) => err.name === 'AbortError'
  )

  assert.equal(instantCalled, false)
})

test('formatFallbackSourceLabel distinguishes anchored epochs from Keplerian-only fallback', () => {
  const anchored = new Map([[1, { longitude: 10 }], [2, { longitude: 20 }]])
  assert.match(formatFallbackSourceLabel(anchored), /JPL Epoch Anchors/i)
  assert.match(formatFallbackSourceLabel(new Map()), /Keplerian Major Planets Only/i)
})

test('reliability audit checks O1 and O6 pass across CodexContext and primary views', () => {
  const codexContextSrc = readFileSync(new URL('../src/context/CodexContext.jsx', import.meta.url), 'utf8')
  const appSrc = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const topBarSrc = readFileSync(new URL('../src/components/navigation/TopBar.jsx', import.meta.url), 'utf8')
  const kioskSrc = readFileSync(new URL('../src/components/vending/VendingKiosk.jsx', import.meta.url), 'utf8')

  // O1: calculateSky catches Horizons errors and falls back to computeInstantSky, skipping AbortError
  assert.match(codexContextSrc, /catch\s*\(horizonsErr\)[\s\S]*AbortError[\s\S]*computeInstantSky\s*\(/)
  assert.match(codexContextSrc, /ephemerisError/)
  assert.match(codexContextSrc, /isOfflineFallback/)
  assert.match(codexContextSrc, /retryCalculateSky/)

  // O6: primary views outside CastingForm surface ephemerisError and retry controls
  assert.match(appSrc, /ephemerisError/)
  assert.match(appSrc, /EphemerisStatusBanner/)
  assert.match(topBarSrc, /ephemerisError/)
  assert.match(topBarSrc, /isOfflineFallback/)
  assert.match(topBarSrc, /retryCalculateSky/)
  assert.match(kioskSrc, /ephemerisError/)
  assert.match(kioskSrc, /retryCalculateSky/)
})
