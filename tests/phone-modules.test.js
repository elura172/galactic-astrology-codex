import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

import { parseCodex, GROUPS as CANON_GROUPS, CHORDS as CANON_CHORDS } from '../src/codex.js'
import { applyPhoneDisplay } from '../src-phone/display.js'
import {
  HORIZONS_ENDPOINT,
  fixtureLongitudes,
  horizonsUrl,
  keplerianGlyphLongitudes,
  parseHorizonsPlacement,
  uniqueBodies,
} from '../src-phone/ephemeris.js'
import {
  keplerianAsteroidPosition,
  moonLongitude,
  planetLongitudes,
} from '../src-phone/keplerian.js'
import { parseLineages } from '../src-phone/lineages.js'
import {
  knownPlaceCount,
  placeLabels,
  resolveBirthplace,
  resolveBirthplaceAsync,
} from '../src-phone/places.js'
import { computeReading } from '../src-phone/reading-pass.js'
import {
  chordSigilDataUri,
  dodecaFaceDataUri,
  dodecaFaces,
  latticeDataUri,
  lineageSigilDataUri,
  sigilDataUri,
  wheelDataUri,
  wheelSeatPosition,
} from '../src-phone/render.js'
import { computeSampleReading } from '../src-phone/sample.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const codexMarkdown = readFileSync(join(root, 'codex_of_celestial_glyphs.md'), 'utf8')
const lineagesMarkdown = readFileSync(join(root, 'star_lineage_companion_codex.md'), 'utf8')
const glyphs = parseCodex(codexMarkdown)
const INSTANT = '1988-03-12T04:32:00Z'

test('every module in src-phone/ imports cleanly in Node without ReferenceError', async () => {
  const dir = join(root, 'src-phone')
  const files = readdirSync(dir)
    .filter(name => name.endsWith('.js') && name !== 'index.js')
    .sort()

  assert.equal(files.length, 8, 'expected all 8 phone modules in src-phone/')

  for (const file of files) {
    const mod = await import(pathToFileURL(join(dir, file)).href)
    assert.ok(Object.keys(mod).length > 0, `src-phone/${file} should export at least one symbol`)
  }
})

test('src-phone/lineages.js parses lineages directly using imported clean()', () => {
  const lineages = parseLineages(lineagesMarkdown)
  assert.equal(lineages.length, 12)
  for (const lineage of lineages) {
    assert.ok(lineage.name.length > 0)
    assert.ok(!lineage.subtitle.includes('*'), 'clean() should strip markdown asterisks')
  }
})

test('src-phone/places.js resolves offline and async cities directly', async () => {
  assert.ok(knownPlaceCount() > 150)
  assert.equal(placeLabels().length, knownPlaceCount())
  assert.equal(resolveBirthplace('Kyoto, Japan')?.timeZone, 'Asia/Tokyo')
  assert.ok(resolveBirthplace('Portland')?.ambiguous)

  const asyncMatch = await resolveBirthplaceAsync('Toronto, Canada')
  assert.equal(asyncMatch?.country, 'Canada')
})

test('src-phone/keplerian.js computes heliocentric, geocentric, lunar, and asteroid longitudes directly', () => {
  const helio = planetLongitudes(INSTANT)
  const geo = planetLongitudes(INSTANT, 'geocentric')
  const moon = moonLongitude(INSTANT)
  const ceres = keplerianAsteroidPosition('1;', 2451545)

  assert.equal(helio.length, 8)
  assert.equal(geo.length, 9)
  assert.ok(helio.every(p => Number.isFinite(p.longitude)))
  assert.ok(geo.every(p => Number.isFinite(p.longitude)))
  assert.ok(Number.isFinite(moon) && moon >= 0 && moon < 360)
  assert.ok(ceres && Number.isFinite(ceres.longitude) && Number.isFinite(ceres.latitude))
})

test('src-phone/ephemeris.js builds Horizons URLs, fixtures, and Keplerian glyph longitudes directly', () => {
  const url = horizonsUrl('1;', INSTANT)
  assert.ok(url.startsWith(HORIZONS_ENDPOINT))
  assert.ok(url.includes('TLIST='))

  const bodies = uniqueBodies(glyphs)
  assert.ok(bodies.length > 0)

  const fixtures = fixtureLongitudes(glyphs)
  assert.ok(fixtures instanceof Map)
  assert.equal(fixtures.placements.length, bodies.length)

  const keplerian = keplerianGlyphLongitudes(glyphs, INSTANT)
  assert.ok(keplerian instanceof Map)
  assert.equal(keplerian.placements.length, bodies.length)

  const parsed = parseHorizonsPlacement({
    result: '$$SOE\n2026-Jan-01 00:00, , , 123.45, -1.25\n$$EOE',
  })
  assert.deepEqual(parsed, { longitude: 123.45, latitude: -1.25 })
})

test('src-phone/sample.js computes deterministic sample reading directly', () => {
  const sample = computeSampleReading(glyphs)
  assert.ok(sample.conjunctions.length > 0)
  assert.ok(sample.courts.length > 0)
  assert.ok(sample.chords.length > 0)
  assert.ok(sample.activations.length > 0)
})

test('src-phone/reading-pass.js computes full reading directly from source modules', () => {
  const longitudes = fixtureLongitudes(glyphs)
  const natal = [
    ...planetLongitudes(INSTANT, 'geocentric'),
    { name: 'Moon', longitude: moonLongitude(INSTANT) },
  ]
  const live = planetLongitudes(INSTANT, 'geocentric').filter(p => p.name === 'Venus' || p.name === 'Mars')
  const reading = computeReading(glyphs, longitudes, natal, live, {
    instant: INSTANT,
    frame: 'geocentric',
    birthplace: 'Kyoto, Japan',
  })

  assert.equal(reading.frame, 'geocentric')
  assert.equal(reading.angles?.length, 4)
  assert.equal(reading.gates.occupancy.length, 10)
  assert.equal(reading.nodes.length, 10)
  assert.ok(reading.synthesis.passages.length > 0)
  assert.ok(reading.packet)
})

test('src-phone/render.js and src-phone/display.js run directly in Node', () => {
  const clonedGroups = CANON_GROUPS.map(g => ({ ...g }))
  const clonedChords = CANON_CHORDS.map(c => ({ ...c }))
  applyPhoneDisplay(clonedGroups, clonedChords)

  assert.ok(clonedGroups.every(g => g.name.startsWith('The ')))
  assert.throws(() => applyPhoneDisplay([{ gate: 'Unknown Gate' }], []), RangeError)

  const firstGlyph = glyphs[0]
  assert.ok(sigilDataUri(firstGlyph).startsWith('data:image/svg+xml,'))
  assert.ok(lineageSigilDataUri(0, { name: 'Vega' }).startsWith('data:image/svg+xml,'))
  assert.ok(wheelDataUri().startsWith('data:image/svg+xml,'))
  assert.ok(Number.isFinite(wheelSeatPosition(firstGlyph).left))
  assert.ok(dodecaFaceDataUri(glyphs.slice(0, 9)).startsWith('data:image/svg+xml,'))
  assert.equal(dodecaFaces(clonedGroups).length, 12)
  assert.ok(chordSigilDataUri(3).startsWith('data:image/svg+xml,'))
  assert.ok(latticeDataUri([], []).startsWith('data:image/svg+xml,'))
})

test('src-phone/index.js applies display overlay on init and re-exports engine surface', async () => {
  const entry = await import('../src-phone/index.js')
  assert.equal(entry.GROUPS.length, 12)
  assert.ok(entry.GROUPS.every(g => g.name.startsWith('The ')))
  assert.equal(typeof entry.computeReading, 'function')
  assert.equal(typeof entry.parseLineages, 'function')
  assert.equal(typeof entry.resolveBirthplace, 'function')
})
