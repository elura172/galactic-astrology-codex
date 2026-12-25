import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseCodex } from '../src/codex.js'
import { chartAngles } from '../src/chart.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import { buildStage1Reading } from '../src/stage1-reading.js'

const codexMarkdown = readFileSync(
  fileURLToPath(new URL('../codex_of_celestial_glyphs.md', import.meta.url)),
  'utf8'
)
const glyphs = parseCodex(codexMarkdown)
const glyphByNumber = new Map(glyphs.map(g => [g.number, g]))

test('buildStage1Reading returns null when placements are empty', () => {
  assert.equal(
    buildStage1Reading({
      glyphs,
      glyphByNumber,
      skyPlacements: new Map(),
      majorPlacements: [],
    }),
    null
  )
})

test('buildStage1Reading builds a deterministic geocentric reading with angles and deep synthesis', () => {
  const skyTimestamp = '2000-01-01T12:00:00.000Z'
  const sky = computeInstantSky({ glyphs, instant: skyTimestamp, perspective: 'geocentric' })
  const angles = chartAngles(new Date(skyTimestamp), 51.4769, -0.0005)

  const reading = buildStage1Reading({
    glyphs,
    glyphByNumber,
    skyPlacements: sky.glyphPlacements,
    majorPlacements: sky.majorPlacements,
    chartAngles: angles,
    angleConfidence: 'exact',
    perspective: 'geocentric',
    skyTimestamp,
    ephemerisSource: sky.source,
  })

  assert.ok(reading)
  assert.equal(reading.isHelio, false)
  assert.equal(reading.chartKey, `${skyTimestamp}|geocentric|${sky.source}`)
  assert.ok(reading.courts.length > 0)
  assert.equal(reading.angles.length, 4)
  assert.deepEqual(reading.nodeResults, [])
  assert.deepEqual(reading.populatedNodes, [])
  assert.equal(reading.gatesOcc.length, 10)
  assert.ok(reading.evidence.length > 0)
  assert.ok(reading.transmission && Array.isArray(reading.transmission.evidence))
  assert.ok(typeof reading.sentence === 'string' && reading.sentence.length > 0)
  assert.ok(reading.deepSynthesis)
})

test('buildStage1Reading builds a deterministic heliocentric reading with decagonal nodes', () => {
  const skyTimestamp = '2026-01-01T00:00:00.000Z'
  const sky = computeInstantSky({ glyphs, instant: skyTimestamp, perspective: 'heliocentric' })

  const reading = buildStage1Reading({
    glyphs,
    skyPlacements: sky.glyphPlacements,
    majorPlacements: sky.majorPlacements,
    perspective: 'heliocentric',
    skyTimestamp,
  })

  assert.ok(reading)
  assert.equal(reading.isHelio, true)
  assert.equal(reading.chartKey, `${skyTimestamp}|heliocentric|`)
  assert.deepEqual(reading.angles, [])
  assert.equal(reading.nodeResults.length, 10)
  assert.equal(reading.gatesOcc.length, 10)
  assert.ok(reading.evidence.length > 0)
  assert.ok(reading.deepSynthesis)
})

test('buildStage1Reading honors matching companionSkyOverride', () => {
  const skyTimestamp = '2000-01-01T12:00:00.000Z'
  const sky = computeInstantSky({ glyphs, instant: skyTimestamp, perspective: 'geocentric' })
  const helioSky = computeInstantSky({ glyphs, instant: skyTimestamp, perspective: 'heliocentric' })

  const reading = buildStage1Reading({
    glyphs,
    glyphByNumber,
    skyPlacements: sky.glyphPlacements,
    majorPlacements: sky.majorPlacements,
    perspective: 'geocentric',
    skyTimestamp,
    companionSkyOverride: {
      timestamp: skyTimestamp,
      perspective: 'heliocentric',
      glyphPlacements: helioSky.glyphPlacements,
      majorPlacements: helioSky.majorPlacements,
    },
  })

  assert.ok(reading)
  assert.equal(reading.chartKey, `${skyTimestamp}|geocentric|`)
  assert.ok(reading.companionSky)
  assert.equal(reading.companionSky.perspective, 'heliocentric')
  assert.equal(reading.companionSky.glyphPlacements, helioSky.glyphPlacements)
  assert.ok(reading.deepSynthesis)
})
