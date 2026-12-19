import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import anchors from '../src/ephemeris-anchors.js'
import { parseCodex } from '../src/codex.js'
import { angularSeparation } from '../src/astrology.js'
import { computeInstantSky, computeMajorPlanets, moonLongitude } from '../src/instant-ephemeris.js'

const codexMarkdown = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMarkdown)

test('moonLongitude computes normalized ecliptic longitude and bounded latitude', () => {
  const posJ2000 = moonLongitude(new Date('2000-01-01T12:00:00.000Z'))
  assert.ok(posJ2000.longitude >= 0 && posJ2000.longitude < 360)
  assert.ok(Math.abs(posJ2000.latitude) <= 6)
  // Should be within ~0.5° of the JPL J2000 Moon anchor
  const sep = angularSeparation(posJ2000.longitude, anchors['301'].j2000[0])
  assert.ok(sep < 0.5, `expected Moon J2000 within 0.5°, got ${sep}°`)
})

test('computeMajorPlanets returns exact cached JPL anchor coordinates at all five anchor epochs', () => {
  const cases = [
    ['2000-01-01T12:00:00.000Z', 'geocentric', 'j2000', 10],
    ['1990-05-20T04:56:00.000Z', 'geocentric', 'y1990', 10],
    ['2026-09-28T04:31:00.000Z', 'geocentric', 'y2026', 10],
    ['1990-06-27T01:32:00.000Z', 'heliocentric', 'h1990', 9],
    ['2026-09-29T07:24:00.000Z', 'heliocentric', 'h2026', 9],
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

test('regression: computeMajorPlanets has no heliocentric precession discontinuity for Pluto 30 minutes past h2026', () => {
  const atAnchor = computeMajorPlanets('2026-09-29T07:24:00.000Z', 'heliocentric')
  const pastAnchor = computeMajorPlanets('2026-09-29T07:54:00.000Z', 'heliocentric')

  const plutoAt = atAnchor.find(p => p.name === 'Pluto')
  const plutoPast = pastAnchor.find(p => p.name === 'Pluto')
  assert.ok(plutoAt && plutoPast)

  const plutoDelta = angularSeparation(plutoAt.longitude, plutoPast.longitude)
  // Previously jumped by ~0.4386° due to geocentric precession (1.39775 * T) being added to heliocentric J2000
  assert.ok(
    plutoDelta < 0.1,
    `expected Pluto heliocentric longitude 30m past h2026 to stay continuous (< 0.1°), got ${plutoDelta.toFixed(4)}° (${plutoAt.longitude} -> ${plutoPast.longitude})`
  )

  const earthAt = atAnchor.find(p => p.name === 'Earth')
  const earthPast = pastAnchor.find(p => p.name === 'Earth')
  const earthDelta = angularSeparation(earthAt.longitude, earthPast.longitude)
  assert.ok(earthDelta < 0.1, `expected Earth heliocentric longitude to stay continuous, got ${earthDelta.toFixed(4)}°`)
})

test('computeInstantSky returns anchored glyph placements at cached epochs and empty glyphs off-anchor', () => {
  const anchorEpochs = [
    ['2000-01-01T12:00:00.000Z', 'geocentric'],
    ['1990-05-20T04:56:00.000Z', 'geocentric'],
    ['2026-09-28T04:31:00.000Z', 'geocentric'],
    ['1990-06-27T01:32:00.000Z', 'heliocentric'],
    ['2026-09-29T07:24:00.000Z', 'heliocentric'],
  ]

  for (const [instant, perspective] of anchorEpochs) {
    const sky = computeInstantSky({ glyphs, instant, perspective })
    assert.ok(sky.glyphPlacements instanceof Map)
    assert.ok(sky.glyphPlacements.size > 0, `expected anchored glyphs at ${instant} (${perspective})`)
    assert.ok(sky.majorPlacements.length >= 9)
    assert.match(sky.source, /JPL Horizons anchor epochs only/)
  }

  const offAnchor = computeInstantSky({
    glyphs,
    instant: '2025-03-21T00:00:00.000Z',
    perspective: 'geocentric',
  })
  assert.equal(offAnchor.glyphPlacements.size, 0)
  assert.equal(offAnchor.majorPlacements.length, 10)
})
