import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import anchors from '../src/ephemeris-anchors.js'
import { parseCodex } from '../src/codex.js'
import { angularSeparation } from '../src/astrology.js'
import { uniqueMeasuredBodies } from '../src/sky.js'
import { ASTEROID_ELEMENTS, ASTEROID_EPOCH_JDS } from '../src/asteroid-elements.js'
import {
  asteroidHelioXYZ,
  computeAsteroidPlacement,
  computeInstantSky,
  computeMajorPlanets,
  hasCompleteHorizonsAnchor,
  moonLongitude,
} from '../src/instant-ephemeris.js'
import { HISTORICAL_SKIES } from '../src/historical-skies.js'
import { ALL_HISTORICAL_COHORTS } from '../src/backtest-cohort.js'

const codexMarkdown = await readFile(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMarkdown)
const measuredBodies = uniqueMeasuredBodies(glyphs)

function angularDiff(a, b) {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180)
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
}

test('ASTEROID_ELEMENTS covers every canonical catalogue body across all 26 epochs (1800–2050)', () => {
  assert.equal(ASTEROID_EPOCH_JDS.length, 26)
  for (let i = 1; i < ASTEROID_EPOCH_JDS.length; i += 1) {
    assert.ok(ASTEROID_EPOCH_JDS[i] > ASTEROID_EPOCH_JDS[i - 1], 'epoch JDs must be strictly increasing')
  }

  assert.equal(measuredBodies.length, 96)
  for (const body of measuredBodies) {
    const rows = ASTEROID_ELEMENTS[body.command]
    assert.ok(Array.isArray(rows), `Missing orbital elements for ${body.command} (${body.name})`)
    assert.equal(rows.length, ASTEROID_EPOCH_JDS.length)
    for (const row of rows) {
      assert.equal(row.length, 7)
      assert.ok(row.every(Number.isFinite), `Non-finite element in ${body.command}`)
      assert.ok(row[0] > 0, `Semi-major axis must be positive for ${body.command}`)
      assert.ok(row[1] >= 0 && row[1] < 1, `Eccentricity must be elliptical for ${body.command}`)
    }
  }
})

test('moonLongitude computes normalized ecliptic longitude and bounded latitude', () => {
  const posJ2000 = moonLongitude(new Date('2000-01-01T12:00:00.000Z'))
  assert.ok(posJ2000.longitude >= 0 && posJ2000.longitude < 360)
  assert.ok(Math.abs(posJ2000.latitude) <= 6)
  // Should be within ~0.5° of the JPL J2000 Moon anchor
  const sep = angularSeparation(posJ2000.longitude, anchors['301'].j2000[0])
  assert.ok(sep < 0.5, `expected Moon J2000 within 0.5°, got ${sep}°`)
})

test('computeMajorPlanets returns exact cached JPL anchor coordinates at all four standard anchor epochs', () => {
  const cases = [
    ['2000-01-01T12:00:00.000Z', 'geocentric', 'j2000', 10],
    ['2026-01-01T00:00:00.000Z', 'geocentric', 'j2026', 10],
    ['2000-01-01T12:00:00.000Z', 'heliocentric', 'j2000h', 9],
    ['2026-01-01T00:00:00.000Z', 'heliocentric', 'j2026h', 9],
  ]

  for (const [iso, perspective, epochKey, expectedCount] of cases) {
    const planets = computeMajorPlanets(iso, perspective)
    assert.equal(planets.length, expectedCount)
    for (const planet of planets) {
      assert.deepEqual(
        [planet.longitude, planet.latitude],
        anchors[planet.command][epochKey],
        `${planet.name} at ${epochKey} should match cached JPL anchor`
      )
    }
  }
})

test('computeMajorPlanets computes continuous geocentric and heliocentric positions off-anchor', () => {
  const geo = computeMajorPlanets('2024-06-15T18:00:00.000Z', 'geocentric')
  assert.equal(geo.length, 10)
  assert.ok(geo.some(p => p.name === 'Sun' && p.command === '10'))
  assert.ok(geo.some(p => p.name === 'Moon' && p.command === '301'))
  for (const p of geo) {
    assert.ok(Number.isFinite(p.longitude) && p.longitude >= 0 && p.longitude < 360)
    assert.ok(Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 25)
  }

  const helio = computeMajorPlanets('2024-06-15T18:00:00.000Z', 'heliocentric')
  assert.equal(helio.length, 9)
  assert.ok(helio.some(p => p.name === 'Earth' && p.command === '399'))
  assert.ok(!helio.some(p => p.name === 'Sun'))
  for (const p of helio) {
    assert.ok(Number.isFinite(p.longitude) && p.longitude >= 0 && p.longitude < 360)
    assert.ok(Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 25)
  }
})

test('regression: computeMajorPlanets has no heliocentric precession discontinuity for Pluto 30 minutes past j2026h', () => {
  const atAnchor = computeMajorPlanets('2026-01-01T00:00:00.000Z', 'heliocentric')
  const pastAnchor = computeMajorPlanets('2026-01-01T00:30:00.000Z', 'heliocentric')

  const plutoAt = atAnchor.find(p => p.name === 'Pluto')
  const plutoPast = pastAnchor.find(p => p.name === 'Pluto')
  assert.ok(plutoAt && plutoPast)

  const plutoDelta = angularSeparation(plutoAt.longitude, plutoPast.longitude)
  // Previously jumped by ~0.36°–0.44° due to geocentric precession (1.39775 * T) being added to heliocentric J2000
  assert.ok(
    plutoDelta < 0.1,
    `expected Pluto heliocentric longitude 30m past j2026h to stay continuous (< 0.1°), got ${plutoDelta.toFixed(4)}° (${plutoAt.longitude} -> ${plutoPast.longitude})`
  )

  const earthAt = atAnchor.find(p => p.name === 'Earth')
  const earthPast = pastAnchor.find(p => p.name === 'Earth')
  const earthDelta = angularSeparation(earthAt.longitude, earthPast.longitude)
  assert.ok(earthDelta < 0.1, `expected Earth heliocentric longitude to stay continuous, got ${earthDelta.toFixed(4)}°`)
})

test('standard J2000 and J2026 epochs resolve to exact NASA/JPL Horizons anchors in both frames with zero network fetches', () => {
  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = () => {
    fetchCalls += 1
    throw new Error('Unexpected network fetch for bundled JPL anchor epoch')
  }

  try {
    for (const instant of ['2000-01-01T12:00:00.000Z', '2026-01-01T00:00:00.000Z']) {
      for (const perspective of ['geocentric', 'heliocentric']) {
        assert.equal(
          hasCompleteHorizonsAnchor({ glyphs, instant, perspective }),
          true,
          `Expected ${instant} (${perspective}) to have complete bundled anchors`,
        )
        const sky = computeInstantSky({ glyphs, instant, perspective })
        assert.equal(sky.source, 'NASA/JPL Horizons (Standard Epoch Anchor)')
        assert.equal(sky.glyphPlacements.size, 105)
        assert.equal(sky.majorPlacements.length, perspective === 'heliocentric' ? 9 : 10)
      }
    }
    assert.equal(fetchCalls, 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('hasCompleteHorizonsAnchor returns false for unanchored timestamps, invalid dates, and missing bodies', () => {
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs, instant: '2024-06-15T12:00:00.000Z', perspective: 'geocentric' }),
    false,
  )
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs, instant: '2024-06-15T12:00:00.000Z', perspective: 'heliocentric' }),
    false,
  )
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs, instant: 'not-a-valid-date', perspective: 'geocentric' }),
    false,
  )
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs: null, instant: '2000-01-01T12:00:00.000Z', perspective: 'geocentric' }),
    false,
  )

  const glyphsWithUnanchoredBody = [
    ...glyphs,
    { number: 999, name: 'Unanchored Test Body', catalogueId: { horizonsCommand: '999999;' } },
  ]
  assert.equal(
    hasCompleteHorizonsAnchor({
      glyphs: glyphsWithUnanchoredBody,
      instant: '2000-01-01T12:00:00.000Z',
      perspective: 'geocentric',
    }),
    false,
  )
})

test('off-anchor dates propagate all 105 seats offline in both Geocentric and Heliocentric frames', () => {
  const dates = [
    '1879-03-14T10:50:03.000Z',
    '1947-01-08T09:00:00.000Z',
    '1985-07-15T14:30:00.000Z',
    '2026-06-21T12:00:00.000Z',
  ]
  for (const instant of dates) {
    for (const perspective of ['geocentric', 'heliocentric']) {
      const sky = computeInstantSky({ glyphs, instant, perspective })
      assert.equal(sky.source, 'Codex Offline Multi-Epoch Keplerian (JPL Elements)')
      assert.equal(sky.glyphPlacements.size, 105)
      assert.equal(sky.majorPlacements.length, perspective === 'heliocentric' ? 9 : 10)
      for (const [, p] of sky.glyphPlacements) {
        assert.ok(Number.isFinite(p.longitude) && p.longitude >= 0 && p.longitude < 360)
        assert.ok(Number.isFinite(p.latitude) && p.latitude >= -90 && p.latitude <= 90)
      }
      for (const p of sky.majorPlacements) {
        assert.ok(Number.isFinite(p.longitude) && p.longitude >= 0 && p.longitude < 360)
      }
    }
  }
})

test('offline Keplerian solver matches NASA/JPL Horizons ground truth across verified 1800–1947 charts', () => {
  const post1800 = ALL_HISTORICAL_COHORTS.filter(
    f => HISTORICAL_SKIES[f.id] && Number(f.timestamp.slice(0, 4)) >= 1800
  )
  assert.ok(post1800.length >= 18)

  for (const perspective of ['geocentric', 'heliocentric']) {
    const frameKey = perspective === 'heliocentric' ? 'helio' : 'geo'
    const astErrors = []
    const planetErrors = []

    for (const fig of post1800) {
      const truth = HISTORICAL_SKIES[fig.id][frameKey]
      const sky = computeInstantSky({ glyphs, instant: fig.timestamp, perspective })
      const seenCommands = new Set()

      for (const [, placement] of sky.glyphPlacements) {
        if (seenCommands.has(placement.command)) continue
        seenCommands.add(placement.command)
        const expected = truth[placement.command]
        assert.ok(expected, `Missing truth for ${placement.command} on ${fig.id}`)
        astErrors.push(angularDiff(placement.longitude, expected[0]))
      }

      for (const planet of sky.majorPlacements) {
        const expected = truth[planet.command]
        assert.ok(expected, `Missing truth for planet ${planet.command} on ${fig.id}`)
        planetErrors.push(angularDiff(planet.longitude, expected[0]))
      }
    }

    const astP50 = percentile(astErrors, 50)
    const astP95 = percentile(astErrors, 95)
    const planetMax = Math.max(...planetErrors)

    assert.ok(astP50 < 0.06, `${perspective} asteroid median error ${astP50.toFixed(4)}° exceeded 0.06°`)
    assert.ok(astP95 < 0.45, `${perspective} asteroid p95 error ${astP95.toFixed(4)}° exceeded 0.45°`)
    assert.ok(planetMax < 0.25, `${perspective} major planet max error ${planetMax.toFixed(4)}° exceeded 0.25°`)
  }
})

test('extrapolates cleanly outside 1800–2050 and guards invalid commands or Julian Dates', () => {
  for (const instant of ['1756-01-27T19:07:49.000Z', '2060-01-01T00:00:00.000Z']) {
    const sky = computeInstantSky({ glyphs, instant, perspective: 'geocentric' })
    assert.equal(sky.glyphPlacements.size, 105)
    assert.equal(sky.majorPlacements.length, 10)
    for (const [, p] of sky.glyphPlacements) {
      assert.ok(Number.isFinite(p.longitude) && p.longitude >= 0 && p.longitude < 360)
    }
  }

  assert.equal(asteroidHelioXYZ('999999999;', 2451545), null)
  assert.equal(asteroidHelioXYZ('1;', Number.NaN), null)
  assert.equal(computeAsteroidPlacement('999999999;', '2020-01-01T00:00:00Z'), null)

  const helioPlanets = computeMajorPlanets('1907-07-06T14:30:00.000Z', 'heliocentric')
  assert.equal(helioPlanets.length, 9)
  assert.ok(helioPlanets.some(p => p.command === '399' && p.name === 'Earth'))
})
