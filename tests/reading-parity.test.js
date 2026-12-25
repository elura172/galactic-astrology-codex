import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { parseCodex } from '../src/codex.js'
import { chartAngles, HELIOCENTRIC_MAJOR_BODIES, MAJOR_BODIES } from '../src/chart.js'
import { placementsBySeat } from '../src/sky.js'
import { computeReadingPass } from '../src/reading-pass.js'
import { computeWebReading } from '../src/web-reading.js'
import { buildDeepSynthesis } from '../src/deep-synthesis.js'
import { deriveSoundFieldPrescription } from '../src/sound-field.js'
import { buildReceiptData } from '../src/receipt-formatter.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const phoneEngine = await import('../dist-phone/codex-data.js')

const glyphs = parseCodex(readFileSync(join(root, 'codex_of_celestial_glyphs.md'), 'utf8'))
const INSTANT = '1988-03-12T04:32:00Z'

function buildSharedInputs(frame, birthplace = null) {
  const fixture = phoneEngine.fixtureLongitudes(glyphs)
  const skyPlacements = placementsBySeat(fixture.placements, glyphs)
  const majorBodies = frame === 'heliocentric' ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES

  const rawPlanets = frame === 'geocentric'
    ? [...phoneEngine.planetLongitudes(INSTANT, 'geocentric'), { name: 'Moon', longitude: phoneEngine.moonLongitude(INSTANT) }]
    : phoneEngine.planetLongitudes(INSTANT, 'heliocentric')

  const majorPlacements = rawPlanets.map(planet => {
    const meta = majorBodies.find(body => body.name === planet.name)
    return meta ? { ...planet, command: meta.command, symbol: meta.symbol } : { ...planet }
  })

  const place = frame === 'geocentric' && birthplace ? phoneEngine.resolveBirthplace(birthplace) : null
  const anglesGeometry = place && !place.ambiguous
    ? chartAngles(new Date(INSTANT), place.latitude, place.longitude)
    : null
  const angleConfidence = place && !place.ambiguous
    ? (place.timeZone ? 'exact' : 'approximate')
    : null

  return { fixture, skyPlacements, rawPlanets, majorPlacements, anglesGeometry, angleConfidence }
}

function summarizeCourtContacts(contacts) {
  return contacts.map(c => ({
    seat: c.glyph.number,
    name: c.glyph.name,
    tier: c.tier,
    orb: Number(c.orb.toFixed(6)),
  }))
}

function summarizeNodes(nodes) {
  return nodes.map(item => ({
    index: item.node.index,
    gate: item.node.gate,
    contacts: item.contacts.map(c => ({
      kind: c.kind,
      label: c.kind === 'planet' ? c.name : c.glyph.name,
      seat: c.kind === 'glyph' ? c.glyph.number : null,
      tier: c.tier,
      orb: Number(c.orb.toFixed(6)),
    })),
  }))
}

function summarizeGates(occupancy) {
  return occupancy.map(gate => ({
    gate: gate.gate,
    name: gate.name,
    silent: gate.silent,
    contacts: gate.contacts.map(c => ({
      kind: c.kind,
      label: c.glyph?.name ?? c.point?.name,
      tier: c.tier,
      orb: Number(c.orb.toFixed(6)),
    })),
  }))
}

function summarizeBraid(braid) {
  return braid.map(({ lineage, homeGate, seats, gates, functions, tightestOrb, atHomeGate }) => ({
    lineage,
    homeGate,
    seats,
    gates,
    functions,
    tightestOrb: Number(tightestOrb.toFixed(6)),
    atHomeGate,
  }))
}

test('geocentric web adapter and phone computeReading produce identical results', () => {
  const { fixture, skyPlacements, rawPlanets, majorPlacements, anglesGeometry, angleConfidence } =
    buildSharedInputs('geocentric', 'Kyoto, Japan')

  const web = computeWebReading({
    glyphs,
    skyPlacements,
    majorPlacements,
    chartAngles: anglesGeometry,
    angleConfidence,
    perspective: 'geocentric',
  })

  const phone = phoneEngine.computeReading(glyphs, fixture, rawPlanets, [], {
    instant: INSTANT,
    birthplace: 'Kyoto, Japan',
    frame: 'geocentric',
  })

  // Venus (39) and Uranus (64) seated; Mirai (108) unplaced on both platforms
  assert.ok(web.seatedPlacements.has(39), 'web seats Venus at seat 39')
  assert.ok(web.seatedPlacements.has(64), 'web seats Uranus at seat 64')
  assert.ok(!web.seatedPlacements.has(108), 'web leaves Mirai unplaced at seat 108')
  const phoneSeats = new Set(phone.points.filter(p => p.seat).map(p => p.seat))
  assert.ok(phoneSeats.has(39) && phoneSeats.has(64) && !phoneSeats.has(108))

  // Courts parity (phone slices to top 3 populated courts)
  assert.deepEqual(
    web.populatedCourts.slice(0, 3).map(c => ({
      planet: c.body.name,
      contacts: summarizeCourtContacts(c.contacts),
    })),
    phone.courts.map(c => ({
      planet: c.planet,
      contacts: summarizeCourtContacts(c.contacts),
    })),
  )

  // Decagonal nodes parity in geocentric frame (both evaluate all 10 nodes)
  assert.equal(web.nodeResults.length, 10)
  assert.deepEqual(summarizeNodes(web.nodeResults), summarizeNodes(phone.nodes))
  assert.deepEqual(summarizeNodes(web.populatedNodes), summarizeNodes(phone.populatedNodes))

  // Cluster parity
  assert.deepEqual(web.cluster, phone.cluster)

  // Angles parity
  assert.equal(web.angles.length, 4)
  assert.equal(phone.angles.length, 4)
  assert.deepEqual(
    web.angles.map(a => ({ key: a.key, label: a.label, contacts: summarizeCourtContacts(a.contacts) })),
    phone.angles.map(a => ({ key: a.key, label: a.label, contacts: summarizeCourtContacts(a.contacts) })),
  )

  // Gates parity
  assert.deepEqual(summarizeGates(web.gatesOcc), summarizeGates(phone.gates.occupancy))
  assert.deepEqual(web.silentGates.map(g => g.gate), phone.gates.silent.map(g => g.gate))
  assert.deepEqual(web.walk.ringOrder, phone.gates.walk.ringOrder)
  assert.deepEqual(summarizeBraid(web.braid), summarizeBraid(phone.gates.braid))

  // Chords parity
  assert.deepEqual(web.chords, phone.lattice.chords)
  assert.deepEqual(web.chords.slice(0, 5), phone.chords)

  // Synthesis evidence, passages, and final sentence parity
  assert.deepEqual(web.transmission.passages, phone.synthesis.passages)
  assert.deepEqual(web.sentence, phone.synthesis.sentence)
  assert.deepEqual(
    web.transmission.evidence.map(e => ({ id: e.id, kind: e.kind, measurement: e.measurement })),
    phone.synthesis.evidence.map(e => ({ id: e.id, kind: e.kind, measurement: e.measurement })),
  )
})

test('heliocentric web adapter and phone computeReading produce identical results', () => {
  const { fixture, skyPlacements, rawPlanets, majorPlacements } = buildSharedInputs('heliocentric')

  const web = computeWebReading({
    glyphs,
    skyPlacements,
    majorPlacements,
    chartAngles: null,
    angleConfidence: null,
    perspective: 'heliocentric',
  })

  const phone = phoneEngine.computeReading(glyphs, fixture, rawPlanets, [], {
    instant: INSTANT,
    frame: 'heliocentric',
  })

  assert.equal(web.frame, 'heliocentric')
  assert.equal(phone.frame, 'heliocentric')
  assert.deepEqual(web.angles, [])
  assert.equal(phone.angles, null)

  // Courts parity
  assert.deepEqual(
    web.populatedCourts.slice(0, 3).map(c => ({
      planet: c.body.name,
      contacts: summarizeCourtContacts(c.contacts),
    })),
    phone.courts.map(c => ({
      planet: c.planet,
      contacts: summarizeCourtContacts(c.contacts),
    })),
  )

  // Decagonal nodes parity
  assert.equal(web.nodeResults.length, 10)
  assert.deepEqual(summarizeNodes(web.nodeResults), summarizeNodes(phone.nodes))
  assert.deepEqual(summarizeNodes(web.populatedNodes), summarizeNodes(phone.populatedNodes))

  // Cluster, gates, chords, and synthesis parity
  assert.deepEqual(web.cluster, phone.cluster)
  assert.deepEqual(summarizeGates(web.gatesOcc), summarizeGates(phone.gates.occupancy))
  assert.deepEqual(summarizeBraid(web.braid), summarizeBraid(phone.gates.braid))
  assert.deepEqual(web.chords, phone.lattice.chords)
  assert.deepEqual(web.transmission.passages, phone.synthesis.passages)
  assert.deepEqual(web.sentence, phone.synthesis.sentence)
})

test('shared reading pass excludes self-conjunctions and deduplicates seam bodies across courts and conjunctions', () => {
  const seamGlyphs = glyphs.filter(g => g.seam)
  assert.ok(seamGlyphs.length >= 2, 'codex has seam glyphs')
  const seamName = seamGlyphs[0].name
  const seamCommand = seamGlyphs[0].catalogueId.horizonsCommand

  const placements = [
    { command: seamCommand, name: seamName, longitude: 120.2 },
    { command: '1;', name: 'Ceres', longitude: 120.4 },
  ]
  const majorPlanets = [
    { command: '299', name: 'Venus', symbol: '♀', longitude: 120.0 },
    { command: '799', name: 'Uranus', symbol: '♅', longitude: 210.0 },
  ]

  const result = computeReadingPass({
    glyphs,
    placements,
    majorPlanets,
    frame: 'geocentric',
  })

  // Venus and Uranus are seated at 39 and 64
  assert.equal(result.seatedPlacements.get(39)?.longitude, 120.0)
  assert.equal(result.seatedPlacements.get(64)?.longitude, 210.0)
  assert.equal(result.seatedPlacements.has(108), false)

  // No self-conjunctions in conjunctions or courts
  assert.ok(!result.conjunctions.some(c => c.glyph.name === c.planet))
  for (const court of result.courts) {
    assert.ok(!court.contacts.some(c => c.glyph.name === court.body.name))
    const names = court.contacts.map(c => c.glyph.name)
    assert.equal(new Set(names).size, names.length, `seam body duplicated in ${court.body.name}'s court`)
  }

  // Seam body appears exactly once in Venus's court and conjunctions
  const venusCourt = result.populatedCourts.find(c => c.body.name === 'Venus')
  assert.ok(venusCourt)
  assert.equal(venusCourt.contacts.filter(c => c.glyph.name === seamName).length, 1)
  assert.equal(result.conjunctions.filter(c => c.glyph.name === seamName && c.planet === 'Venus').length, 1)
})

test('web downstream consumers (deep-synthesis, sound-field, receipt-formatter) work without contract regressions', () => {
  for (const frame of ['geocentric', 'heliocentric']) {
    const { skyPlacements, majorPlacements, anglesGeometry, angleConfidence } =
      buildSharedInputs(frame, frame === 'geocentric' ? 'Kyoto, Japan' : null)

    const web = computeWebReading({
      glyphs,
      skyPlacements,
      majorPlacements,
      chartAngles: anglesGeometry,
      angleConfidence,
      perspective: frame,
    })

    const deep = buildDeepSynthesis({
      readingData: web,
      glyphs,
      majorPlacements,
      skyPlacements: web.seatedPlacements,
      chartAngles: anglesGeometry,
      angleConfidence,
      perspective: frame,
      companionPopulatedCourts: [],
    })
    assert.ok(deep, `${frame}: buildDeepSynthesis returns an object`)
    assert.ok(typeof deep.richFinalSentence === 'string' && deep.richFinalSentence.length > 0)

    const sound = deriveSoundFieldPrescription(web, majorPlacements)
    assert.ok(sound.chamber && Number.isFinite(sound.rootHz))

    const receipt = buildReceiptData({
      readingData: { ...web, deepSynthesis: deep },
      majorPlacements,
      skyPlacements: web.seatedPlacements,
      chartAngles: anglesGeometry,
      angleConfidence,
      birthParams: {
        name: 'TEST SEEKER',
        moment: '1988-03-12T04:32',
        city: 'Kyoto, Japan',
        latitude: 35.0116,
        longitude: 135.7681,
        timezone: 'Asia/Tokyo',
      },
      skyTimestamp: INSTANT,
      skyMode: 'birth',
      perspective: frame,
      ephemerisSource: 'Test Fixture',
    })
    assert.ok(receipt.serialNumber.startsWith('GAC-'))
    assert.equal(receipt.gateWalkRows.length, 10)
  }
})
