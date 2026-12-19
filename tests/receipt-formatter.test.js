import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCodex } from '../src/codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from '../src/chart.js'
import {
  planetaryCourts,
  populatedCourts,
  angleContacts,
  densestCluster,
  strongestChords,
  decagonalNodeContacts,
} from '../src/reading.js'
import { gateOccupancy, initiatoryWalk, officeBraid } from '../src/gates.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import { buildDeepSynthesis } from '../src/deep-synthesis.js'
import {
  formatDegreeShort,
  generateQrMatrix,
  buildReceiptData,
  formatPlainTextReceipt,
} from '../src/receipt-formatter.js'

const codexMarkdown = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMarkdown)

test('regression: formatDegreeShort carries 30°00\' into next zodiac sign and wraps Pisces to Aries', () => {
  assert.equal(formatDegreeShort(29.999), "00°00' TAU")
  assert.equal(formatDegreeShort(359.999), "00°00' ARI")
  assert.equal(formatDegreeShort(59.999), "00°00' GEM")
  assert.equal(formatDegreeShort(-0.001), "00°00' ARI")
  assert.equal(formatDegreeShort(29.99), "29°59' ARI")
  assert.equal(formatDegreeShort(0), "00°00' ARI")
  assert.equal(formatDegreeShort(15.5), "15°30' ARI")
  assert.equal(formatDegreeShort(Number.NaN), '---')
  assert.equal(formatDegreeShort(Number.POSITIVE_INFINITY), '---')
})

test('generateQrMatrix produces a deterministic 21x21 boolean grid with finder and timing patterns', () => {
  const m1 = generateQrMatrix('http://localhost:5173/?souvenir=1&id=GAC-1234-ABCD')
  const m2 = generateQrMatrix('http://localhost:5173/?souvenir=1&id=GAC-1234-ABCD')
  const m3 = generateQrMatrix('http://localhost:5173/?souvenir=1&id=GAC-9999-FFFF')

  assert.equal(m1.length, 21)
  for (const row of m1) {
    assert.equal(row.length, 21)
    assert.ok(row.every(cell => typeof cell === 'boolean'))
  }

  // Deterministic for same payload, distinct for different payload
  assert.deepEqual(m1, m2)
  assert.notDeepEqual(m1, m3)

  // Top-left 7x7 finder border & 3x3 core
  assert.equal(m1[0][0], true)
  assert.equal(m1[1][1], false)
  assert.equal(m1[3][3], true)
  // Timing pattern along row 6
  assert.equal(m1[6][8], true)
  assert.equal(m1[6][9], false)
})

test('buildReceiptData and formatPlainTextReceipt render geocentric reading with deep synthesis', () => {
  const sky = computeInstantSky({
    glyphs,
    instant: '2026-09-28T04:31:00.000Z',
    perspective: 'geocentric',
  })
  const chartAngles = {
    ascendant: 12.5,
    midheaven: 282.25,
    descendant: 192.5,
    imumCoeli: 102.25,
  }
  const courts = planetaryCourts(glyphs, sky.glyphPlacements, sky.majorPlacements, MAJOR_BODIES)
  const angles = angleContacts(glyphs, sky.glyphPlacements, chartAngles)
  const gatesOcc = gateOccupancy(glyphs, sky.glyphPlacements, sky.majorPlacements)
  const chordPoints = [
    ...sky.majorPlacements.map(p => ({ id: p.command, label: p.name, kind: 'planet', longitude: p.longitude })),
    ...[...sky.glyphPlacements.values()].slice(0, 30).map(p => ({ id: `g:${p.seat}`, label: p.name, kind: 'glyph', longitude: p.longitude })),
  ]
  const readingData = {
    courts,
    populatedCourts: populatedCourts(courts),
    angles,
    gatesOcc,
    walk: initiatoryWalk(gatesOcc),
    braid: officeBraid(gatesOcc),
    cluster: densestCluster(glyphs, sky.glyphPlacements),
    chordFamilies: strongestChords(chordPoints, 5),
    sentence: 'The measured field speaks clearly.',
    transmission: { passages: ['First passage.'] },
  }
  readingData.deepSynthesis = buildDeepSynthesis({
    readingData,
    glyphs,
    majorPlacements: sky.majorPlacements,
    skyPlacements: sky.glyphPlacements,
    perspective: 'geocentric',
  })
  readingData.deepSynthesis.alchemicalCrucible = 'Crucible synthesis summary for thermal slip.'

  const receipt = buildReceiptData({
    readingData,
    majorPlacements: sky.majorPlacements,
    skyPlacements: sky.glyphPlacements,
    chartAngles,
    angleConfidence: 'exact',
    birthParams: {
      name: 'Elura',
      moment: '2026-09-28T00:31',
      city: 'São Paulo, Brazil',
      latitude: -23.5505,
      longitude: -46.6333,
      timezone: 'America/Sao_Paulo',
    },
    skyTimestamp: '2026-09-28T04:31:00.000Z',
    skyMode: 'natal',
    perspective: 'geocentric',
    ephemerisSource: sky.source,
  })

  assert.match(receipt.serialNumber, /^GAC-\d{4}-[0-9A-F]{1,4}$/)
  assert.equal(receipt.recipientName, 'ELURA')
  assert.equal(receipt.coordsDisplay, '23.55°S, 46.63°W')
  assert.equal(receipt.planetaryRows.length, 10)
  assert.equal(receipt.angleRows.length, 4)
  assert.equal(receipt.gateWalkRows.length, 10)
  assert.equal(receipt.qrMatrix.length, 21)
  assert.ok(receipt.qrPayload.includes('souvenir=1'))

  const plain = formatPlainTextReceipt(receipt)
  assert.ok(plain.includes('GALACTIC ASTROLOGY CODEX'))
  assert.ok(plain.includes('[ I. THE POPULATED PLANETARY COURTS ]'))
  assert.ok(plain.includes('[ II. THE ECLIPTIC LATTICE (STRUCTURAL IRON) ]'))
  assert.ok(plain.includes('[ IV. 10-GATE WALK'))
  assert.ok(plain.includes('[ V. ACOUSTIC SOUND FIELD PRESCRIPTION ]'))
  assert.ok(plain.includes('STARLINE SEED VOW'))
  assert.ok(plain.includes('Crucible synthesis summary'))
  assert.ok(plain.includes('[ VII. DEEPEN THIS THREAD (ADDENDUMS) ]'))
})

test('buildReceiptData and formatPlainTextReceipt handle heliocentric mode and fallback without deepSynthesis', () => {
  const sky = computeInstantSky({
    glyphs,
    instant: '2026-09-29T07:24:00.000Z',
    perspective: 'heliocentric',
  })
  const courts = planetaryCourts(glyphs, sky.glyphPlacements, sky.majorPlacements, HELIOCENTRIC_MAJOR_BODIES)
  const gatesOcc = gateOccupancy(glyphs, sky.glyphPlacements, sky.majorPlacements)
  const populatedNodes = decagonalNodeContacts(glyphs, sky.glyphPlacements, sky.majorPlacements)
    .filter(n => n.contacts.length > 0)
  const readingData = {
    courts,
    populatedCourts: populatedCourts(courts),
    populatedNodes,
    angles: [],
    gatesOcc,
    walk: initiatoryWalk(gatesOcc),
    braid: officeBraid(gatesOcc),
    cluster: null,
    chordFamilies: strongestChords(
      sky.majorPlacements.map(p => ({ id: p.command, label: p.name, kind: 'planet', longitude: p.longitude })),
      5
    ),
  }

  const receipt = buildReceiptData({
    readingData,
    majorPlacements: sky.majorPlacements,
    skyPlacements: sky.glyphPlacements,
    chartAngles: null,
    angleConfidence: 'unknown',
    birthParams: {
      name: '',
      city: '',
      latitude: '',
      longitude: '',
      timezone: '',
    },
    skyTimestamp: '2026-09-29T07:24:00.000Z',
    skyMode: 'now',
    perspective: 'heliocentric',
    ephemerisSource: sky.source,
  })

  assert.equal(receipt.recipientName, 'WANDERER #0172')
  assert.equal(receipt.coordsDisplay, 'SOLAR ECLIPTIC FRAME')
  assert.equal(receipt.angleRows.length, 0)
  assert.equal(receipt.planetaryRows.length, 9)
  assert.equal(receipt.deepSynthesis, null)

  const plain = formatPlainTextReceipt(receipt)
  assert.ok(plain.includes('STAGE 1 CODEX SEED'))
  assert.ok(plain.includes('EARTH'))
  assert.ok(plain.includes('SCAN QR OR PLUG IN HEADPHONES FOR SOUND FIELD'))
})
