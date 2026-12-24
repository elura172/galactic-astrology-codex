import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { REQUIRED_EXPORTS, extractCanvasModExports } from '../scripts/build-phone-engine.js'
import * as renderModule from '../src-phone/render.js'
import { parseLineages as parseLineagesStandalone } from '../src-phone/lineages.js'
import { computeSampleReading as computeSampleReadingStandalone } from '../src-phone/sample.js'
import {
  parseHorizonsPlacement as parseHorizonsPlacementStandalone,
  fetchGlyphLongitudesDirect as fetchGlyphLongitudesDirectStandalone,
} from '../src-phone/ephemeris.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const engine = await import('../dist-phone/codex-data.js')

const glyphs = engine.parseCodex(readFileSync(join(root, 'codex_of_celestial_glyphs.md'), 'utf8'))
const INSTANT = '1988-03-12T04:32:00Z'

function pass(options = {}) {
  const frame = options.frame === 'geocentric' ? 'geocentric' : 'heliocentric'
  const longitudes = engine.fixtureLongitudes(glyphs)
  const natal = frame === 'geocentric'
    ? [...engine.planetLongitudes(INSTANT, 'geocentric'), { name: 'Moon', longitude: engine.moonLongitude(INSTANT) }]
    : engine.planetLongitudes(INSTANT)
  const live = engine.planetLongitudes(INSTANT, frame).filter(planet => ['Venus', 'Mars'].includes(planet.name))
  return engine.computeReading(glyphs, longitudes, natal, live, { instant: INSTANT, frame, ...options })
}

// The interface calls these by name. Losing one breaks the phone build at
// runtime, in a canvas artifact that cannot be rebuilt from source.
const INTERFACE_EXPORTS = [
  'GROUPS', 'chordDestinations', 'chordSigilDataUri', 'computeReading',
  'dodecaFaceDataUri', 'dodecaFaces', 'fetchGlyphLongitudes',
  'fetchGlyphLongitudesDirect', 'fixtureLongitudes', 'keplerianGlyphLongitudes',
  'latticeDataUri', 'lineageSigilDataUri', 'moonLongitude', 'parseCodex',
  'parseLineages', 'planetLongitudes', 'resolveBirthplace',
  'resolveBirthplaceAsync', 'seamCounterpart', 'sigilDataUri',
]

test('the generated module keeps every export the interface calls', () => {
  for (const name of INTERFACE_EXPORTS) {
    assert.ok(name in engine, `the phone interface calls mod.${name}, which the build no longer exports`)
  }
})

test('every mod property referenced by dist-phone/canvas-component.patched.html is enforced and exported', () => {
  const html = readFileSync(join(root, 'dist-phone', 'canvas-component.patched.html'), 'utf8')
  const canvasRefs = extractCanvasModExports(html)

  assert.ok(canvasRefs.length > 0, 'canvas component should reference mod exports')
  assert.ok(canvasRefs.includes('resolveBirthplace'), 'canvas component invokes mod.resolveBirthplace')
  assert.ok(canvasRefs.includes('resolveBirthplaceAsync'), 'canvas component invokes mod.resolveBirthplaceAsync')

  for (const name of canvasRefs) {
    assert.ok(name in engine, `canvas references mod.${name}, which is missing from dist-phone/codex-data.js`)
    assert.ok(INTERFACE_EXPORTS.includes(name), `canvas references mod.${name}, which is missing from INTERFACE_EXPORTS`)
    assert.ok(REQUIRED_EXPORTS.includes(name), `canvas references mod.${name}, which is missing from REQUIRED_EXPORTS`)
  }
})

test('every src-phone/ module imports its dependencies explicitly and dist-phone/codex-data.js is self-contained', async () => {
  const phoneFiles = [
    'display.js',
    'ephemeris.js',
    'keplerian.js',
    'lineages.js',
    'places.js',
    'reading-pass.js',
    'render.js',
    'sample.js',
  ]
  for (const file of phoneFiles) {
    const mod = await import(`../src-phone/${file}`)
    assert.ok(Object.keys(mod).length > 0, `src-phone/${file} should export symbols when imported directly`)
  }

  const bundleSource = readFileSync(join(root, 'dist-phone', 'codex-data.js'), 'utf8')
  assert.equal(/^\s*import\s+/m.test(bundleSource), false, 'dist-phone/codex-data.js must have no external runtime imports')
})

test('the committed build matches its sources', () => {
  // Guards the failure this whole script exists to prevent: src/ moving on
  // while the phone keeps running a stale hand-copied engine.
  execFileSync('node', [join(root, 'scripts/build-phone-engine.js'), '--check'], { cwd: root })
})

test('seam seats survive placement, where a name-keyed map loses one of each pair', () => {
  const longitudes = engine.fixtureLongitudes(glyphs)
  const seated = engine.placementsBySeat(longitudes.placements, glyphs)
  const seamPairs = new Map()
  glyphs.filter(glyph => glyph.seam).forEach(glyph => {
    seamPairs.set(glyph.name, [...(seamPairs.get(glyph.name) || []), glyph.number])
  })

  assert.ok(seamPairs.size > 0, 'the codex should contain seam names')
  for (const [name, seats] of seamPairs) {
    for (const seat of seats) {
      assert.ok(seated.has(seat), `seam seat ${seat} (${name}) was dropped from the placement map`)
    }
  }

  const distinctNames = new Set([...seated.values()].map(placement => placement.name)).size
  assert.ok(seated.size > distinctNames, 'keying by seat must recover seats that name-keying collapses')
})

test('every named reading layer computes rather than being described', () => {
  const reading = pass()

  assert.ok(reading.conjunctions.length > 0, 'i · exact conjunctions')
  assert.ok(reading.courts.length > 0, 'ii · planetary courts')
  assert.ok(reading.cluster && reading.cluster.members.length > 1, 'iii · densest cluster')
  assert.equal(reading.gates.occupancy.length, 10, 'v · all ten gates reported')
  assert.equal(
    reading.gates.loudest.length + reading.gates.silent.length, 10,
    'v · every gate is either occupied or recorded as silent',
  )
  assert.ok(reading.lattice.chords.length > 0, 'vi · chord lattice')
  assert.ok(reading.synthesis.passages.length > 0, 'vii · synthesis')
  assert.equal(typeof reading.synthesis.sentence, 'string')
  assert.ok(reading.synthesis.sentence.length > 0, 'vii · a final sentence')
})

test('silence in the gates is reported, never omitted', () => {
  const reading = pass()
  for (const gate of reading.gates.occupancy) {
    assert.equal(typeof gate.silent, 'boolean')
    assert.equal(gate.silent, gate.contacts.length === 0)
  }
  assert.equal(reading.gates.walk.steps.length, 10, 'the initiatory walk covers all ten gates')
})

test('the four angles stay silent without a birthplace, and are flagged with one', () => {
  assert.equal(pass({ frame: 'geocentric' }).angles, null, 'no place means no angles — never inferred')
  assert.equal(pass({ frame: 'geocentric' }).angleConfidence, null)

  const located = pass({ frame: 'geocentric', birthplace: 'Kyoto, Japan' })
  assert.ok(Array.isArray(located.angles), 'a known city yields angles')
  assert.equal(located.angles.length, 4)
  assert.deepEqual(located.angles.map(angle => angle.label), ['Ascendant', 'Midheaven', 'Descendant', 'Imum Coeli'])
  assert.equal(located.angleConfidence, 'exact', 'a city carries an IANA zone')

  const coordinates = pass({ frame: 'geocentric', birthplace: '35.0116, 135.7681' })
  assert.equal(coordinates.angleConfidence, 'approximate', 'bare coordinates cannot fix the instant to a zone')

  assert.equal(pass({ frame: 'geocentric', birthplace: 'Rivendell' }).angles, null, 'an unresolved place stays silent')
})

test('chords keep the field names the lattice renderer joins on', () => {
  const reading = pass()
  for (const chord of reading.chords) {
    assert.equal(typeof chord.name, 'string', 'the interface prints chord.name')
    assert.equal(typeof chord.first, 'string', 'latticeDataUri matches chord.first against point names')
    assert.equal(typeof chord.second, 'string')
    assert.ok(Number.isFinite(chord.angle))
    assert.ok(Number.isFinite(chord.orb))
  }
  // The renderer joins chord ends to `points` by name; an end with no matching
  // point silently draws nothing, so the two sides must agree.
  const names = new Set(reading.lattice.chords.flatMap(chord => [chord.first, chord.second]))
  assert.ok(names.size > 0, 'chord ends are named')
})

test('the synthesis packet carries traceable evidence under the generation contract', () => {
  const packet = pass({ frame: 'geocentric', birthplace: 'Kyoto, Japan' }).packet
  assert.ok(packet, 'a packet is produced')
  assert.equal(packet.schema, 'celestial-glyphs/synthesis-packet/v1')
  assert.equal(packet.generationContract.evidenceOnly, true)
  assert.equal(packet.generationContract.preserveMeasuredSilence, true)
  assert.ok(packet.evidence.length > 0)
  for (const item of packet.evidence) {
    assert.equal(typeof item.measurement, 'string')
    assert.ok(item.measurement.length > 0, 'every evidence row states its measurement')
  }
})

test('the phone display overlay covers the canon exactly', () => {
  assert.equal(engine.GROUPS.length, 12)
  for (const group of engine.GROUPS) {
    assert.ok(group.name.startsWith('The '), `phone display name expected for ${group.gate}`)
    assert.ok(['upper', 'lower', 'axial'].includes(group.course))
    assert.ok(group.lineage, 'the canonical lineage survives the overlay')
  }
  for (const chord of engine.CHORDS) {
    assert.ok(chord.className, 'chord class names survive for the interface')
  }
})

test('seam seats do not duplicate the chords they form', () => {
  // A seam body occupies two seats at one longitude, so both seats form the
  // same geometric chord to any third point. The seats are real; the second row
  // is not \u2014 it renders as the same chord written backwards.
  const reading = pass({ frame: 'geocentric', birthplace: 'Kyoto, Japan' })
  const keys = reading.lattice.chords.map(chord => [chord.first, chord.second].sort().join(' ') + chord.name)
  assert.equal(new Set(keys).size, keys.length, 'the lattice lists each chord once')

  for (const chord of reading.lattice.chords) {
    assert.notEqual(chord.first, chord.second, 'a seam body cannot chord with itself')
  }
})

test('synthesis prose names a seam body once, not twice', () => {
  // Seat counts keep both seats (the measurement is about seats); the prose is
  // about bodies, and "Anubis, Anubis" reads as a fault rather than as a seam.
  const reading = pass({ frame: 'geocentric', birthplace: 'Kyoto, Japan' })
  for (const passage of reading.synthesis.passages) {
    const listed = passage.match(/court of \\d+: ([^.]+)\\./)
    if (!listed) continue
    const names = listed[1].split(',').map(part => part.replace(/\\(at both its seats\\)/, '').trim())
    assert.equal(new Set(names).size, names.length, `a name repeats in: ${passage}`)
  }
})

test('functions handed an ISO timestamp survive the canonical julianDate signature', () => {
  // The canon's julianDate takes a Date; several phone functions hold an ISO
  // string. The export-surface guard cannot see this — the export still exists,
  // only its signature moved — and the failure is silent: horizonsUrl threw,
  // the direct-Horizons fetch was caught, and the app fell through to fixtures
  // while reporting a sandbox problem it did not have.
  const instant = '1988-03-12T04:32:00Z'

  const url = engine.horizonsUrl('1;', instant)
  const julian = Number(decodeURIComponent(url.match(/TLIST=([^&]+)/)[1]).replace(/'/g, ''))
  assert.ok(Number.isFinite(julian), 'TLIST must carry a finite Julian date')
  assert.equal(julian.toFixed(5), engine.julianDate(new Date(instant)).toFixed(5))
  assert.ok(julian > 2447000 && julian < 2447500, `Julian date ${julian} is not near 1988`)

  // The same trap, in the two Keplerian entry points.
  assert.ok(engine.planetLongitudes(instant).every(p => Number.isFinite(p.longitude)))
  assert.ok(Number.isFinite(engine.moonLongitude(instant)))
})

test('a flaky batch is retried rather than costing the whole reading', async () => {
  // The failure this guards: one batch of twelve failing threw out every real
  // placement and fell back to fixtures, so the app rendered a complete-looking
  // reading of illustrative numbers with only a sentence in the note to say so.
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async (url, options) => {
    calls += 1
    const { bodies, timestamp } = JSON.parse(options.body)
    if (calls === 2) return { ok: false, status: 503, json: async () => ({ error: 'busy' }) }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        timestamp,
        placements: bodies.map((b, i) => ({ command: b.command, name: b.name, longitude: (i * 7) % 360, latitude: 0 })),
      }),
    }
  }
  try {
    const longitudes = await engine.fetchGlyphLongitudes(glyphs, INSTANT, '/api/ephemeris')
    const expected = engine.uniqueBodies(glyphs).length
    assert.equal(longitudes.placements.length, expected, 'every body survives a transient failure')
    assert.ok(calls > Math.ceil(expected / 8), 'the failed batch was retried')
  } finally {
    globalThis.fetch = realFetch
  }
})

test('a refused request is not retried forever', async () => {
  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return { ok: false, status: 400, json: async () => ({ error: 'Every body requires a numeric Horizons command.' }) }
  }
  try {
    await assert.rejects(
      engine.fetchGlyphLongitudes(glyphs, INSTANT, '/api/ephemeris'),
      /numeric Horizons command/,
    )
    assert.equal(calls, 1, 'a 400 is final — retrying it only delays the fallback')
  } finally {
    globalThis.fetch = realFetch
  }
})

test('the service path reports progress while it works', async () => {
  // A reading is 96 bodies in twelve round trips — 10-20s on a cold service.
  // The direct-Horizons path reported progress; the path actually used did not,
  // so the interface sat silent and re-pressable for the whole fetch.
  const realFetch = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    const { bodies, timestamp } = JSON.parse(options.body)
    return {
      ok: true,
      status: 200,
      json: async () => ({ timestamp, placements: bodies.map((b, i) => ({ command: b.command, name: b.name, longitude: i, latitude: 0 })) }),
    }
  }
  try {
    const seen = []
    const longitudes = await engine.fetchGlyphLongitudes(glyphs, INSTANT, '/api/ephemeris', p => seen.push(p))
    const total = engine.uniqueBodies(glyphs).length

    assert.ok(seen.length > 2, 'progress is reported per batch, not only at the end')
    assert.deepEqual(seen[0], { completed: 0, total }, 'the first report lands before any waiting')
    assert.deepEqual(seen.at(-1), { completed: total, total }, 'the last report accounts for every body')
    assert.ok(seen.every(p => p.total === total), 'the total never moves')
    for (let i = 1; i < seen.length; i += 1) {
      assert.ok(seen[i].completed >= seen[i - 1].completed, 'progress never goes backwards')
    }
    assert.equal(longitudes.placements.length, total)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('a city name shared by two countries is a question, not a guess', () => {
  // "Portland, Maine" used to resolve to Oregon: the table keyed on the bare
  // city name and took the first match, so the reading carried an ascendant
  // computed 4,000 km and three hours from the actual birth, with nothing said.
  const bare = engine.resolveBirthplace('Portland')
  assert.ok(bare.ambiguous, 'a shared name resolves to nothing on its own')
  assert.equal(bare.ambiguous.length, 2)
  assert.ok(bare.ambiguous.every(place => place.country && place.label.includes(place.country)))

  const maine = engine.resolveBirthplace('Portland, Maine')
  assert.equal(maine.admin, 'Maine')
  assert.equal(maine.timeZone, 'America/New_York')

  const oregon = engine.resolveBirthplace('Portland, Oregon')
  assert.equal(oregon.timeZone, 'America/Los_Angeles')
  assert.notEqual(maine.longitude, oregon.longitude)

  for (const name of ['Athens', 'Tripoli', 'Santiago', 'Cambridge']) {
    assert.ok(engine.resolveBirthplace(name).ambiguous, `${name} names more than one place`)
  }
})

test('a birthplace resolves across spelling, accents and country order', () => {
  assert.equal(engine.resolveBirthplace('Bogotá').label, 'Bogota, Colombia')
  assert.equal(engine.resolveBirthplace('bogota, colombia').label, 'Bogota, Colombia')
  assert.equal(engine.resolveBirthplace('  KYOTO  ').label, 'Kyoto, Japan')
  assert.equal(engine.resolveBirthplace('Athens, Georgia, United States').country, 'United States')
  assert.equal(engine.resolveBirthplace('Rivendell'), null)

  const coords = engine.resolveBirthplace('35.01, 135.77')
  assert.equal(coords.source, 'coordinates')
  assert.equal(coords.timeZone, null, 'coordinates carry no zone, so angles stay approximate')
  assert.equal(engine.resolveBirthplace('91, 0'), null, 'an impossible latitude is not a place')
})

test('an ambiguous birthplace leaves the angles silent and says why', () => {
  const reading = pass({ frame: 'geocentric', birthplace: 'Portland' })
  assert.equal(reading.angles, null, 'no angles are computed from a question')
  assert.equal(reading.birthplace, null)
  assert.ok(Array.isArray(reading.ambiguousPlaces), 'the candidates are carried for the interface to ask with')
  assert.equal(reading.ambiguousPlaces.length, 2)

  const settled = pass({ frame: 'geocentric', birthplace: 'Portland, Oregon' })
  assert.ok(settled.angles, 'naming the state settles it')
  assert.equal(settled.angleConfidence, 'exact')
})

test('every place in the table is well formed', () => {
  const labels = engine.placeLabels()
  assert.equal(labels.length, engine.knownPlaceCount())
  assert.equal(new Set(labels).size, labels.length, 'no two places share a label')
  for (const label of labels) {
    const place = engine.resolveBirthplace(label)
    assert.ok(place && !place.ambiguous, `a full label must resolve on its own: ${label}`)
    assert.ok(Math.abs(place.latitude) <= 90 && Math.abs(place.longitude) <= 180, `coordinates out of range: ${label}`)
    assert.doesNotThrow(() => new Intl.DateTimeFormat('en', { timeZone: place.timeZone }), `invalid zone: ${label}`)
  }
})

test('the reading is drawn from the Sun by default', () => {
  const reading = pass()
  assert.equal(reading.frame, 'heliocentric')
  assert.equal(reading.angles, null, 'the angles do not exist in this frame')
  assert.ok(reading.anglesUnavailable, 'and the reading says why rather than going quiet')
  // Naming a birthplace must not conjure them back: there is no horizon at the Sun.
  assert.equal(pass({ birthplace: 'Kyoto, Japan' }).angles, null)
})

test('the two frames hold different bodies, not the same bodies at other angles', () => {
  const helio = engine.planetLongitudes(INSTANT)
  const geo = engine.planetLongitudes(INSTANT, 'geocentric')

  assert.ok(!helio.some(p => p.name === 'Sun'), 'from the Sun there is no Sun to plot')
  assert.ok(geo.some(p => p.name === 'Sun'), 'seen from Earth the Sun is a body')
  assert.ok(!helio.some(p => p.name === 'Earth'), 'Earth is where the reader stands, not a body in the field')
  assert.equal(helio.length, geo.length - 1)

  // An inner planet swings hugely between frames; a distant one barely moves,
  // because the Earth-Sun baseline is negligible at that range. If Mercury came
  // back unchanged the centre never took effect.
  const at = (list, name) => list.find(p => p.name === name).longitude
  const swing = (name) => Math.abs(((at(helio, name) - at(geo, name)) % 360 + 540) % 360 - 180)
  assert.ok(swing('Mercury') > 30, `Mercury should move sharply between frames, moved ${swing('Mercury')}`)
  assert.ok(swing('Pluto') < 5, `Pluto should barely move between frames, moved ${swing('Pluto')}`)
})

test('the reading changes when the centre does', () => {
  // Fixture glyph longitudes are synthetic and identical in both frames, so the
  // glyph-to-glyph lattice cannot differ here — only what touches a planet can.
  // Real placements are checked against the live service, not in a unit test.
  const helio = pass()
  const geo = pass({ frame: 'geocentric' })

  const contacts = reading => reading.conjunctions.map(c => `${c.glyph.number}~${c.planet}~${c.orb.toFixed(4)}`).join('|')
  assert.notEqual(contacts(helio), contacts(geo), 'moving the centre must move the contacts')

  const courts = reading => reading.courts.map(c => c.planet).join()
  assert.notEqual(courts(helio), courts(geo))

  for (const contact of helio.conjunctions) {
    assert.ok(contact.planet !== 'Sun' && contact.planet !== 'Moon', `${contact.planet} has no place in a Sun-centred chart`)
  }
  assert.ok(geo.conjunctions.some(c => c.planet === 'Sun' || c.planet === 'Moon')
    || geo.courts.some(c => c.planet === 'Sun' || c.planet === 'Moon'),
    'the Earth frame still knows the Sun and Moon')
})

test('the two seats naming planets are finally placed, and the presence is not', () => {
  // Seats 39 and 64 name Venus and Uranus. The catalogue join only accepts
  // numbered bodies, so both sat unplaced while the planets were measured
  // elsewhere in the same reading — the seat and the body were unrelated.
  const reading = pass()
  const seats = new Set(reading.points.filter(p => p.seat).map(p => p.seat))
  assert.ok(seats.has(39), 'Venus takes her seat')
  assert.ok(seats.has(64), 'Uranus takes his')
  assert.ok(!seats.has(108), 'Mirai is an invoked presence and has no body in any frame')

  const venus = reading.points.find(p => p.seat === 39)
  const measured = engine.planetLongitudes(INSTANT).find(p => p.name === 'Venus')
  assert.equal(venus.longitude, measured.longitude, 'the seat carries the measured planet, not a second opinion')
})

test('a planet is not conjunct itself, and does not attend its own court', () => {
  // Seating Venus and Uranus made seats 39 and 64 hold the very bodies they
  // name, which then paired with themselves at 0.00° — a tautology reported as
  // the tightest contact in the chart, twice displacing a real finding.
  const reading = pass()
  for (const contact of reading.conjunctions) {
    assert.notEqual(contact.glyph.name, contact.planet, `${contact.glyph.name} cannot be conjunct itself`)
    assert.ok(contact.orb > 0, 'a zero orb here means a body met its own seat')
  }
  for (const court of reading.courts) {
    assert.ok(!court.contacts.some(c => c.glyph.name === court.planet), `${court.planet} attends its own court`)
    assert.ok(court.contacts.length, 'an emptied court is dropped rather than shown bare')
  }
})

test('a seam body meets a planet once, not twice', () => {
  const reading = pass()
  const seen = reading.conjunctions.map(c => `${c.glyph.name}|${c.planet}`)
  assert.equal(new Set(seen).size, seen.length, 'the same body and planet are reported once')
  for (const court of reading.courts) {
    const names = court.contacts.map(c => c.glyph.name)
    assert.equal(new Set(names).size, names.length, `${court.planet}'s court lists a body twice`)
  }
})

test('the reading computes 10 decagonal lineage nodes and ranks node evidence', () => {
  const reading = pass()
  assert.ok(Array.isArray(reading.nodes), 'reading.nodes must be an array')
  assert.equal(reading.nodes.length, 10, 'must declare all 10 decagonal lineage nodes')
  assert.ok(Array.isArray(reading.populatedNodes), 'reading.populatedNodes must be an array')

  for (const item of reading.nodes) {
    assert.ok(item.node.gate, 'each node has a gate label')
    assert.ok(item.node.lineage, 'each node has a lineage name')
    assert.ok(Number.isFinite(item.node.angle), 'each node has an angle degree')
  }

  // Check that node evidence can participate in synthesis evidence
  const nodeEvidenceItems = reading.synthesis.evidence.filter(e => e.kind === 'node')
  for (const item of nodeEvidenceItems) {
    assert.ok(item.measurement.includes('Decagonal Node'), 'measurement mentions decagonal node')
    assert.ok(item.themes.length > 0, 'node evidence carries themes')
  }
})

test('resolveBirthplaceAsync resolves both known offline cities and async fallback', async () => {
  const offlineMatch = await engine.resolveBirthplaceAsync('Kyoto, Japan')
  assert.ok(offlineMatch, 'Kyoto should resolve')
  assert.equal(offlineMatch.city, 'Kyoto')
  assert.equal(offlineMatch.country, 'Japan')

  const torontoMatch = await engine.resolveBirthplaceAsync('Toronto, Canada')
  assert.ok(torontoMatch, 'Toronto should resolve from expanded register')
  assert.equal(torontoMatch.country, 'Canada')
})

function decodeSvgDataUri(uri) {
  assert.ok(uri.startsWith('data:image/svg+xml,'), 'expected SVG data URI prefix')
  const svg = decodeURIComponent(uri.slice('data:image/svg+xml,'.length))
  assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'), 'decoded URI should be a complete SVG document')
  return svg
}

test('src-phone/render.js exports valid SVG renderers and geometry helpers', () => {
  const ringGlyph = glyphs.find(g => g.groupIndex <= 9 && !g.seam && !g.invoked)
  const seamGlyph = glyphs.find(g => g.seam)
  const invokedGlyph = glyphs.find(g => g.invoked)
  const nadirGlyph = glyphs.find(g => g.groupIndex === 10)
  const zenithGlyph = glyphs.find(g => g.groupIndex === 11)

  // 1. sigilDataUri
  const ringSvg = decodeSvgDataUri(renderModule.sigilDataUri(ringGlyph))
  assert.ok(ringSvg.includes('<line '), 'ring glyph sigil draws chord spokes')
  const seamSvg = decodeSvgDataUri(renderModule.sigilDataUri(seamGlyph, { ink: '#111', gold: '#daa520' }))
  assert.ok(seamSvg.includes('#daa520'), 'custom gold option is applied')
  assert.ok((seamSvg.match(/<path /g) || []).length >= 2, 'seam glyph adds a second broken ring')
  const invokedSvg = decodeSvgDataUri(renderModule.sigilDataUri(invokedGlyph))
  assert.ok(invokedSvg.includes('cx="50" cy="50" r="2"'), 'invoked glyph renders center dot')
  const nadirSvg = decodeSvgDataUri(renderModule.sigilDataUri(nadirGlyph))
  assert.ok(nadirSvg.includes('cy="90"'), 'nadir axial glyph places gold node at bottom')
  const zenithSvg = decodeSvgDataUri(renderModule.sigilDataUri(zenithGlyph))
  assert.ok(zenithSvg.includes('cy="10"'), 'zenith axial glyph places gold node at top')

  // 2. lineageSigilDataUri
  const lineageNames = [
    'Vega', 'Lyra', 'Arcturus', 'Orion', 'Aldebaran', 'Sirius',
    'Antares', 'Andromeda', 'Alpha Centauri', 'Pleiades', 'Galactic Core', 'Polaris',
  ]
  lineageNames.forEach((name, idx) => {
    const svg = decodeSvgDataUri(renderModule.lineageSigilDataUri(idx, { name }))
    assert.ok(svg.includes('<g transform='), `${name} lineage sigil wraps motif in scaled group`)
    assert.ok(svg.length > 140, `${name} lineage sigil draws motif geometry`)
  })
  const fallbackLineageSvg = decodeSvgDataUri(renderModule.lineageSigilDataUri(0, { name: 'Unknown' }))
  assert.ok(fallbackLineageSvg.includes('<g transform='), 'unknown lineage name still returns valid SVG')

  // 3. wheelDataUri
  const wheelSvg = decodeSvgDataUri(renderModule.wheelDataUri({ ink: '#222', gold: '#c90' }))
  assert.ok(wheelSvg.includes('#222') && wheelSvg.includes('#c90'))
  assert.equal((wheelSvg.match(/<line /g) || []).length, 11, 'wheel draws 10 gate spokes plus central axis')

  // 4. wheelSeatPosition
  for (const glyph of [ringGlyph, nadirGlyph, zenithGlyph]) {
    const pos = renderModule.wheelSeatPosition(glyph)
    assert.ok(Number.isFinite(pos.left) && pos.left >= 0 && pos.left <= 100)
    assert.ok(Number.isFinite(pos.top) && pos.top >= 0 && pos.top <= 100)
  }
  assert.ok(renderModule.wheelSeatPosition(zenithGlyph).top < 50, 'zenith sits in upper half of wheel')
  assert.ok(renderModule.wheelSeatPosition(nadirGlyph).top > 50, 'nadir sits in lower half of wheel')

  // 5. dodecaFaceDataUri
  const faceSeats = glyphs.slice(0, 9)
  const faceUpSvg = decodeSvgDataUri(renderModule.dodecaFaceDataUri(faceSeats))
  const faceDownSvg = decodeSvgDataUri(renderModule.dodecaFaceDataUri(faceSeats, { pointDown: true }))
  assert.ok(faceUpSvg.includes('<polygon '), 'face renders pentagon polygon')
  assert.notEqual(faceUpSvg, faceDownSvg, 'pointDown rotates the pentagon vertices')

  // 6. dodecaFaces
  const faces = renderModule.dodecaFaces(engine.GROUPS, 60)
  assert.equal(faces.length, 12, 'dodecahedron has 12 faces')
  assert.equal(faces[0].index, 11, 'Zenith crowns first')
  assert.equal(faces[1].index, 10, 'Nadir grounds second')
  assert.ok(faces.every(f => typeof f.transform === 'string' && f.transform.includes('translateZ(')))
  assert.ok(faces.every(f => typeof f.pointDown === 'boolean'))

  // 7. chordSigilDataUri
  for (const offset of [1, 2, 3, 4, 5]) {
    const svg = decodeSvgDataUri(renderModule.chordSigilDataUri(offset))
    assert.ok(svg.includes('<circle '), `chord offset ${offset} draws anchor nodes`)
  }

  // 8. latticeDataUri
  const reading = pass()
  const latticeSvg = decodeSvgDataUri(renderModule.latticeDataUri(
    [...reading.chords, { first: 'MissingA', second: 'MissingB', tier: 'whisper' }],
    reading.points,
  ))
  assert.ok(latticeSvg.includes('<circle cx="50" cy="50" r="46"'), 'lattice draws outer ecliptic ring')
  assert.ok(latticeSvg.includes('stroke="#B98438"'), 'lattice draws gold chord lines')
})

test('src-phone/lineages.js parses all twelve canonical Star Lineages cleanly', () => {
  const markdown = readFileSync(join(root, 'star_lineage_companion_codex.md'), 'utf8')
  const lineages = parseLineagesStandalone(markdown)

  assert.equal(lineages.length, 12, 'must parse all 12 ratified Star Lineages')
  for (const lineage of lineages) {
    assert.ok(lineage.name.length > 0, 'lineage has a name')
    assert.ok(lineage.essence.length > 0, `${lineage.name} has an essence from overview table`)
    assert.ok(lineage.starOrigin.length > 0, `${lineage.name} has starOrigin`)
    assert.ok(lineage.functions.length > 0, `${lineage.name} has functions`)
    assert.ok(!lineage.subtitle.includes('*'), `${lineage.name} subtitle is stripped of markdown asterisks`)
    assert.ok(Array.isArray(lineage.echoes) && lineage.echoes.length > 0, `${lineage.name} has glyph echoes`)
    for (const echo of lineage.echoes) {
      assert.ok(echo.body && echo.cat && echo.station && echo.office)
      assert.ok(echo.seat === null || Number.isInteger(echo.seat))
    }
  }
})

test('src-phone/sample.js computes a deterministic illustrative sample reading', () => {
  const first = computeSampleReadingStandalone(glyphs)
  const second = computeSampleReadingStandalone(glyphs)

  assert.deepEqual(first, second, 'sample reading must be deterministic')
  assert.ok(first.conjunctions.length > 0 && first.conjunctions.length <= 6)
  assert.ok(first.courts.length > 0 && first.courts.length <= 3)
  assert.ok(first.chords.length > 0 && first.chords.length <= 5)
  assert.ok(first.activations.length > 0 && first.activations.length <= 3)

  for (let i = 1; i < first.conjunctions.length; i += 1) {
    assert.ok(first.conjunctions[i].orb >= first.conjunctions[i - 1].orb, 'conjunctions sorted by orb')
  }
  for (const chord of first.chords) {
    assert.equal(chord.name, chord.aspect, 'chord exposes name matching aspect for interface bindings')
    assert.equal(typeof chord.first, 'string')
    assert.equal(typeof chord.second, 'string')
  }
})

test('src-phone/ephemeris.js parses Horizons placements and validates malformed payloads', () => {
  const valid = parseHorizonsPlacementStandalone({
    result: 'Header\n$$SOE\n 1988-Mar-12 04:32:00.000, , , 123.456789, -1.234567\n$$EOE\nFooter',
  })
  assert.deepEqual(valid, { longitude: 123.456789, latitude: -1.234567 })

  assert.throws(
    () => parseHorizonsPlacementStandalone({ error: 'Unknown target' }),
    /Horizons: Unknown target/,
  )
  assert.throws(
    () => parseHorizonsPlacementStandalone({ result: 'No ephemeris block here' }),
    /no ephemeris row/,
  )
  assert.throws(
    () => parseHorizonsPlacementStandalone({ result: '$$SOE\n1988-Mar-12, n.a., n.a.\n$$EOE' }),
    /Invalid ecliptic position/,
  )
})

test('src-phone/ephemeris.js fetchGlyphLongitudesDirect fetches, caches in localStorage, and reports progress', async () => {
  const subset = glyphs.filter(g => g.catalogueId).slice(0, 5)
  const realFetch = globalThis.fetch
  const realLocalStorage = globalThis.localStorage
  const store = new Map()
  let fetchCalls = 0

  globalThis.localStorage = {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)) },
  }
  globalThis.fetch = async (url) => {
    fetchCalls += 1
    const lon = (fetchCalls * 37.5) % 360
    return {
      ok: true,
      status: 200,
      json: async () => ({
        result: `$$SOE\n 1988-Mar-12 04:32:00.000, , , ${lon.toFixed(4)}, 0.5000\n$$EOE`,
      }),
    }
  }

  try {
    const progress = []
    const first = await fetchGlyphLongitudesDirectStandalone(subset, INSTANT, p => progress.push(p), 'heliocentric')
    assert.equal(fetchCalls, subset.length, 'each uncached body triggers one Horizons request')
    assert.equal(first.placements.length, subset.length)
    assert.equal(progress.length, subset.length)
    assert.deepEqual(progress.at(-1), { completed: subset.length, total: subset.length })
    assert.equal(store.size, subset.length, 'placements are cached in localStorage')

    // Second call with same timestamp and frame should hit localStorage without network fetches.
    const second = await fetchGlyphLongitudesDirectStandalone(subset, INSTANT, () => {}, 'heliocentric')
    assert.equal(fetchCalls, subset.length, 'cached bodies are not re-fetched')
    assert.equal(second.placements.length, subset.length)

    // Non-OK HTTP status rejects cleanly.
    store.clear()
    globalThis.fetch = async () => ({ ok: false, status: 503 })
    await assert.rejects(
      fetchGlyphLongitudesDirectStandalone(subset.slice(0, 1), INSTANT),
      /Horizons HTTP 503/,
    )
  } finally {
    globalThis.fetch = realFetch
    globalThis.localStorage = realLocalStorage
  }
})

test('keplerianGlyphLongitudes and planetLongitudes match NASA/JPL Horizons ground truth offline', async () => {
  const { HISTORICAL_SKIES } = await import('../src/historical-skies.js')
  const { ALL_HISTORICAL_COHORTS } = await import('../src/backtest-cohort.js')
  const angDiff = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180)
  const sampleIds = ['kahlo', 'sagan', 'bowie']
  const planetCmds = { Mercury: '199', Venus: '299', Mars: '499', Jupiter: '599', Saturn: '699', Uranus: '799', Neptune: '899', Pluto: '999', Sun: '10' }

  for (const frame of ['heliocentric', 'geocentric']) {
    const key = frame === 'heliocentric' ? 'helio' : 'geo'
    const astErrs = []
    const planetErrs = []

    for (const id of sampleIds) {
      const fig = ALL_HISTORICAL_COHORTS.find(f => f.id === id)
      const truth = HISTORICAL_SKIES[id][key]
      const glyphsMap = engine.keplerianGlyphLongitudes(glyphs, fig.timestamp, frame)
      assert.equal(glyphsMap.placements.length, 96)

      for (const p of glyphsMap.placements) {
        astErrs.push(angDiff(p.longitude, truth[p.command][0]))
      }
      for (const p of engine.planetLongitudes(fig.timestamp, frame)) {
        const cmd = planetCmds[p.name]
        if (cmd && truth[cmd]) planetErrs.push(angDiff(p.longitude, truth[cmd][0]))
      }
    }

    astErrs.sort((a, b) => a - b)
    const p50 = astErrs[Math.floor(astErrs.length * 0.5)]
    const p95 = astErrs[Math.floor(astErrs.length * 0.95)]
    const maxPlanet = Math.max(...planetErrs)
    assert.ok(p50 < 0.06, `phone ${frame} asteroid median ${p50.toFixed(4)}° exceeded 0.06°`)
    assert.ok(p95 < 0.45, `phone ${frame} asteroid p95 ${p95.toFixed(4)}° exceeded 0.45°`)
    assert.ok(maxPlanet < 0.25, `phone ${frame} planet max ${maxPlanet.toFixed(4)}° exceeded 0.25°`)
  }
})
