import { conjunction } from './astrology.js'
import { DECAGONAL_NODES, HELIOCENTRIC_MAJOR_BODIES, MAJOR_BODIES } from './chart.js'
import { gateOccupancy, initiatoryWalk, loudestGates, officeBraid, silentGates } from './gates.js'
import {
  angleContacts,
  crossChartActivations,
  decagonalNodeContacts,
  densestCluster,
  planetaryCourts,
  populatedCourts,
  strongestChords,
} from './reading.js'
import { placementsBySeat } from './sky.js'
import {
  chordTransmission,
  composeActivationTransmission,
  composeTransmission,
  finalSentence,
} from './synthesis.js'

const CONJUNCTION_RANK = { exact: 0, working: 1, whisper: 2 }
const CHORD_RANK = { lattice: 0, working: 1, whisper: 2 }
const HELIO_EXCLUDED_NAMES = new Set(['Sun', 'Moon'])
const HELIO_EXCLUDED_COMMANDS = new Set(['10', '301'])

function normalizeSeatedPlacements(glyphs, placements) {
  if (placements instanceof Map) {
    return new Map(placements)
  }
  if (Array.isArray(placements)) {
    return placementsBySeat(placements, glyphs)
  }
  return new Map()
}

function filterFramePlanets(planets, frame) {
  const list = Array.isArray(planets) ? planets : []
  if (frame !== 'heliocentric') return list
  return list.filter(
    body => !HELIO_EXCLUDED_NAMES.has(body.name) && !HELIO_EXCLUDED_COMMANDS.has(body.command)
  )
}

function normalizeMajorPlanets(planets, majorBodies) {
  return planets.map(planet => {
    const meta = majorBodies.find(
      candidate => (planet.command && candidate.command === planet.command) || candidate.name === planet.name
    )
    if (!meta) return { ...planet }
    return {
      ...planet,
      command: planet.command || meta.command,
      name: planet.name || meta.name,
      symbol: planet.symbol || meta.symbol,
    }
  })
}

function isSelfContact(placement, planet) {
  if (!placement || !planet) return false
  if (placement.command && planet.command && placement.command === planet.command) return true
  return Boolean(placement.name && planet.name && placement.name === planet.name)
}

function glyphTheme(glyph) {
  return glyph?.function || null
}

// A seam body holds two seats, so a list built from seats names it twice. The
// two seats are a real feature of the canon, but prose that says "Anubis,
// Anubis" reads as a fault rather than as a seam. Name it once, and say so.
function distinctBodyNames(glyphList) {
  const seen = new Set()
  return glyphList.filter(glyph => {
    if (!glyph || seen.has(glyph.name)) return false
    seen.add(glyph.name)
    return true
  }).map(glyph => glyph.name + (glyph.seam ? ' (at both its seats)' : ''))
}

function buildClusterEvidence(cluster, glyphs) {
  if (!cluster || cluster.members.length < 2) return null
  const seats = cluster.seats
  const named = seats.map(seat => glyphs.find(glyph => glyph.number === seat)).filter(Boolean)
  const names = distinctBodyNames(named)
  return {
    id: 'cluster',
    kind: 'cluster',
    count: cluster.members.length,
    orb: cluster.span,
    measurement: `${cluster.members.length} unique bodies within ${cluster.span.toFixed(2)}°, centred ${cluster.center.toFixed(2)}°`,
    canonicalSeats: seats,
    themes: named.map(glyphTheme).filter(Boolean),
    transmission: names.length
      ? `The densest gathering in this sky holds ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''} inside ${cluster.span.toFixed(2)}°. Read them as one crowded office rather than separate voices: they share a task, and they share its tension.`
      : `A gathering of ${cluster.members.length} bodies closes to ${cluster.span.toFixed(2)}° — concentration without a named seat, which is recorded and not interpreted further.`,
  }
}

function buildCourtEvidence(courts) {
  return courts.filter(court => court.contacts.length).slice(0, 3).map((court, index) => {
    const tightest = court.contacts[0]
    const names = distinctBodyNames(court.contacts.map(contact => contact.glyph))
    return {
      id: `court-${court.body.name.toLowerCase()}`,
      kind: 'court',
      tier: tightest.tier,
      orb: tightest.orb,
      count: court.contacts.length,
      measurement: `${court.body.name} holds ${court.contacts.length} seat${court.contacts.length === 1 ? '' : 's'}; tightest ${tightest.glyph.name} at ${tightest.orb.toFixed(3)}°`,
      canonicalSeats: court.contacts.map(contact => contact.glyph.number),
      themes: court.contacts.map(contact => glyphTheme(contact.glyph)).filter(Boolean),
      sourceIndex: index,
      transmission: `${court.body.name} keeps a court of ${names.length}: ${names.slice(0, 3).join(', ')}${names.length > 3 ? `, and ${names.length - 3} more` : ''}. These offices are not separate appointments — they answer to one another through the planet that holds them.`,
    }
  })
}

function buildGateEvidence(loudest) {
  return loudest.slice(0, 3).map(gate => {
    const tightest = gate.contacts[0]
    const label = tightest.glyph?.name ?? tightest.point?.name ?? 'a measured point'
    return {
      id: `gate-${gate.gate}`,
      kind: 'gate',
      tier: tightest.tier,
      orb: tightest.orb,
      count: gate.contacts.length,
      measurement: `Gate ${gate.gate} ${gate.name} occupied by ${label} at ${tightest.orb.toFixed(3)}°`,
      canonicalSeats: gate.contacts.filter(contact => contact.glyph).map(contact => contact.glyph.number),
      themes: [gate.phase].filter(Boolean),
      transmission: `The ${gate.name} is occupied — ${label} stands at ${tightest.orb.toFixed(2)}° from its degree. This is the phase of the walk named "${gate.phase}", and this sky speaks from it rather than passing through.`,
    }
  })
}

function buildAngleEvidence(angles, confidence) {
  if (!angles) return []
  return angles.filter(angle => angle.contacts.length).slice(0, 2).map(angle => {
    const tightest = angle.contacts[0]
    return {
      id: `angle-${angle.key}`,
      kind: 'angle',
      tier: tightest.tier,
      orb: tightest.orb,
      count: angle.contacts.length,
      confidence,
      measurement: `${angle.label} conjunct ${tightest.glyph.name} at ${tightest.orb.toFixed(3)}°${confidence === 'approximate' ? ' (approximate angle)' : ''}`,
      canonicalSeats: angle.contacts.map(contact => contact.glyph.number),
      themes: angle.contacts.map(contact => glyphTheme(contact.glyph)).filter(Boolean),
      transmission: `${tightest.glyph.name} sits on the ${angle.label}${confidence === 'approximate' ? ', at an angle computed from an approximate instant' : ''}. An angle is where a seat becomes visible to others rather than held privately.`,
    }
  })
}

function buildNodeEvidence(nodeResults) {
  if (!Array.isArray(nodeResults)) return []
  return nodeResults
    .filter(item => item.contacts && item.contacts.length)
    .slice(0, 3)
    .flatMap(item => {
      const tightest = item.contacts[0]
      const contactLabel = tightest.kind === 'planet'
        ? `${tightest.symbol || ''} ${tightest.name}`.trim()
        : (tightest.glyph?.name || 'A glyph')
      const theme = tightest.kind === 'planet'
        ? `${tightest.name} at Gate ${item.node.gate}`
        : glyphTheme(tightest.glyph)
      return [{
        id: `node-${item.node.index}`,
        kind: 'node',
        tier: tightest.tier,
        orb: tightest.orb,
        canonicalSeats: tightest.kind === 'glyph' && tightest.glyph ? [tightest.glyph.number] : [],
        measurement: `${contactLabel} conjunct Decagonal Node ${item.node.index} (${item.node.gate} · ${item.node.lineage}) at ${tightest.orb.toFixed(3)}°`,
        themes: [theme].filter(Boolean),
        transmission: `At Decagonal Gate ${item.node.index} (${item.node.gate}, Face ${item.node.face} of ${item.node.lineage}), ${contactLabel} aligns with the solar decagonal axis. Receive this alignment as a lineage root on the solar wheel.`,
      }]
    })
}

function buildChordEvidence(chords) {
  return chords.slice(0, 3).map(chord => ({
    id: `chord-${chord.name}-${chord.first}-${chord.second}`.replace(/\s+/g, '-').toLowerCase(),
    kind: 'chord',
    tier: chord.tier,
    orb: chord.orb,
    chordFamily: chord.name,
    measurement: `${chord.first} ${chord.name} ${chord.second} · ${chord.angle}° · orb ${chord.orb.toFixed(3)}°`,
    canonicalSeats: [chord.firstSeat, chord.secondSeat].filter(Number.isInteger),
    themes: [],
    transmission: chordTransmission(chord.name, chord.first, chord.second),
  }))
}

/**
 * Pure canonical seven-layer reading orchestrator shared by web and phone.
 *
 * @param {object} params
 * @param {Array}  params.glyphs            Parsed 108 codex seats.
 * @param {Map|Array} params.placements     Seat-keyed Map<seatNumber, placement> or array of placements.
 * @param {Array}  params.majorPlanets      Natal/chart major planets [{ name, longitude, command?, symbol? }].
 * @param {Array}  [params.livePlanets=[]]  Optional present-sky planets for cross-chart activations.
 * @param {object|null} [params.chartAngles=null] Precomputed geocentric chart angles geometry.
 * @param {string|null} [params.angleConfidence=null] 'exact' | 'approximate' | null.
 * @param {string} [params.frame='heliocentric'] 'heliocentric' | 'geocentric'.
 * @param {number} [params.chordsPerFamily=10] Maximum chords retained per chord family.
 */
export function computeReadingPass({
  glyphs,
  placements,
  majorPlanets = [],
  livePlanets = [],
  chartAngles: angleGeometry = null,
  angleConfidence = null,
  frame: requestedFrame = 'heliocentric',
  chordsPerFamily = 10,
} = {}) {
  const frame = requestedFrame === 'geocentric' ? 'geocentric' : 'heliocentric'
  const isHelio = frame === 'heliocentric'
  const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const seated = normalizeSeatedPlacements(glyphs, placements)
  const glyphBySeat = new Map(glyphs.map(glyph => [glyph.number, glyph]))

  const normalizedMajors = normalizeMajorPlanets(filterFramePlanets(majorPlanets, frame), majorBodies)
  const normalizedLive = normalizeMajorPlanets(filterFramePlanets(livePlanets, frame), majorBodies)

  // Three seats name a presence rather than a catalogue body. Two of them —
  // Venus and Uranus — are real planets that the catalogue join skips, because
  // it only accepts numbered bodies, so those seats never received a position
  // at all. Seat them from the measured planet. The third, Mirai, has no body in
  // any frame and stays unplaced, which is what an invoked presence is.
  glyphs.filter(glyph => !glyph.catalogueId).forEach(glyph => {
    const body = normalizedMajors.find(candidate => candidate.name === glyph.name)
    if (!body) return
    seated.set(glyph.number, {
      command: body.command,
      seat: glyph.number,
      name: glyph.name,
      longitude: body.longitude,
    })
  })

  // i. Exact conjunctions — every seat against every planet, excluding self-conjunctions
  //    and deduplicating seam bodies that share one longitude across two seats.
  const rawConjunctions = []
  normalizedMajors.forEach(planet => {
    seated.forEach((placement, seat) => {
      const glyph = glyphBySeat.get(seat)
      if (!glyph || isSelfContact(placement, planet)) return
      const contact = conjunction(placement.longitude, planet.longitude)
      if (contact) rawConjunctions.push({ glyph, placement, planet: planet.name, ...contact })
    })
  })
  rawConjunctions.sort((first, second) =>
    CONJUNCTION_RANK[first.tier] - CONJUNCTION_RANK[second.tier]
    || first.orb - second.orb
    || first.glyph.number - second.glyph.number
  )

  const seenContact = new Set()
  const conjunctions = rawConjunctions.filter(contact => {
    const key = `${contact.glyph.name}|${contact.planet}`
    if (seenContact.has(key)) return false
    seenContact.add(key)
    return true
  })

  // ii. Planetary Courts — exclude self-conjunctions and deduplicate seam bodies per court.
  const courts = planetaryCourts(glyphs, seated, normalizedMajors, majorBodies).map(court => ({
    ...court,
    contacts: court.contacts.filter((contact, index, all) =>
      !(court.planet && isSelfContact(contact.placement, court.planet))
      && all.findIndex(other => other.glyph.name === contact.glyph.name) === index
    ),
  }))
  const populated = populatedCourts(courts)
  const silentCourts = courts.filter(court => !court.contacts.length && court.planet)

  // iii. Densest Cluster — counted over unique bodies.
  const cluster = densestCluster(glyphs, seated)

  // iv. Four Angles — geocentric only, when chart angles geometry is provided.
  const effectiveAngleGeometry = !isHelio && angleGeometry ? angleGeometry : null
  const effectiveAngleConfidence = effectiveAngleGeometry ? (angleConfidence || 'exact') : null
  const angles = effectiveAngleGeometry
    ? angleContacts(glyphs, seated, effectiveAngleGeometry, effectiveAngleConfidence)
    : null

  const anglePoints = effectiveAngleGeometry ? [
    { id: 'angle:Ascendant', name: 'Ascendant', label: 'Ascendant', longitude: effectiveAngleGeometry.ascendant, kind: 'angle' },
    { id: 'angle:Midheaven', name: 'Midheaven', label: 'Midheaven', longitude: effectiveAngleGeometry.midheaven, kind: 'angle' },
    { id: 'angle:Descendant', name: 'Descendant', label: 'Descendant', longitude: effectiveAngleGeometry.descendant, kind: 'angle' },
    { id: 'angle:Imum Coeli', name: 'Imum Coeli', label: 'Imum Coeli', longitude: effectiveAngleGeometry.imumCoeli, kind: 'angle' },
  ] : []

  // v. The Ten Gates — occupancy, and silence recorded as a finding.
  const gatePoints = [
    ...normalizedMajors.map(planet => ({ name: planet.name, longitude: planet.longitude, kind: 'planet' })),
    ...anglePoints.map(point => ({ name: point.name, longitude: point.longitude, kind: 'angle' })),
  ]
  const occupancy = gateOccupancy(glyphs, seated, gatePoints)
  const loudest = loudestGates(occupancy)
  const silent = silentGates(occupancy)
  const walk = initiatoryWalk(occupancy)
  const braid = officeBraid(occupancy)

  // vi. The Chord Lattice — deduplicate seam bodies and planet-seated bodies in candidate points
  //     while keeping full seat points for rendering.
  const seatPoints = [...seated.entries()].map(([seat, placement]) => ({
    id: placement.command || `seat:${seat}`,
    command: placement.command,
    name: placement.name,
    label: placement.name,
    longitude: placement.longitude,
    seat,
    kind: 'seat',
  }))

  const uniqueBodyPoints = new Map()
  seatPoints.forEach(point => {
    const key = point.command || point.name
    if (!uniqueBodyPoints.has(key)) uniqueBodyPoints.set(key, point)
  })
  normalizedMajors.forEach(planet => {
    const key = planet.command || planet.name
    if (!uniqueBodyPoints.has(key)) {
      uniqueBodyPoints.set(key, {
        id: `planet:${key}`,
        command: planet.command,
        name: planet.name,
        label: planet.name,
        longitude: planet.longitude,
        kind: 'planet',
      })
    }
  })

  const latticePoints = [
    ...uniqueBodyPoints.values(),
    ...anglePoints,
  ]
  const chordFamilies = strongestChords(latticePoints, chordsPerFamily)

  const seenChords = new Map()
  const chords = [...chordFamilies.entries()]
    .flatMap(([, contacts]) => contacts)
    .filter(contact => {
      if (contact.first.name === contact.second.name) return false
      const key = [contact.first.name, contact.second.name].sort().join('\u0000') + '\u0000' + contact.aspect
      const previous = seenChords.get(key)
      if (previous !== undefined && previous <= contact.orb) return false
      seenChords.set(key, contact.orb)
      return true
    })
    .map(contact => ({
      name: contact.aspect,
      aspect: contact.aspect,
      angle: contact.angle,
      first: contact.first.name,
      second: contact.second.name,
      firstSeat: contact.first.seat,
      secondSeat: contact.second.seat,
      orb: contact.orb,
      tier: contact.tier,
      separation: contact.separation,
    }))
    .sort((first, second) => CHORD_RANK[first.tier] - CHORD_RANK[second.tier] || first.orb - second.orb)

  // Cross-chart activations — live sky against the natal field.
  const activationSet = crossChartActivations(glyphs, seated, normalizedMajors, normalizedLive)
  const activations = activationSet.glyphContacts.map(contact => ({
    glyph: contact.natal.glyph,
    planet: contact.live.name,
    orb: contact.orb,
    tier: contact.tier,
  }))
  const natalCourtSeats = new Set(courts.flatMap(court => court.contacts.map(contact => contact.glyph.number)))
  const activationTransmission = composeActivationTransmission(activationSet, 3, { natalCourtSeats })

  // Decagonal Lineage Nodes — evaluated consistently in both geocentric and heliocentric frames.
  const nodeResults = decagonalNodeContacts(glyphs, seated, normalizedMajors, DECAGONAL_NODES)
  const populatedNodes = nodeResults.filter(item => item.contacts && item.contacts.length > 0)

  // vii. Synthesis — canonical ranked evidence, transmission, and final sentence.
  const evidence = [
    buildClusterEvidence(cluster, glyphs),
    ...buildAngleEvidence(angles, effectiveAngleConfidence),
    ...buildNodeEvidence(nodeResults),
    ...buildCourtEvidence(populated),
    ...buildGateEvidence(loudest),
    ...buildChordEvidence(chords),
  ].filter(Boolean)

  const transmission = composeTransmission(evidence)
  const sentence = finalSentence(evidence)

  return {
    frame,
    isHelio,
    majorBodies,
    majorPlanets: normalizedMajors,
    seatedPlacements: seated,
    seatPoints,
    anglePoints,
    conjunctions,
    courts,
    populatedCourts: populated,
    silentCourts,
    cluster,
    angles,
    angleGeometry: effectiveAngleGeometry,
    angleConfidence: effectiveAngleConfidence,
    anglesUnavailable: isHelio
      ? 'The four angles are Earth\u2019s. Read from the Sun, there is no horizon for them to stand on.'
      : null,
    gates: { occupancy, loudest, silent, walk, braid },
    chordFamilies,
    chords,
    activations,
    activationSet,
    activationTransmission,
    nodeResults,
    populatedNodes,
    evidence,
    transmission,
    sentence,
  }
}
