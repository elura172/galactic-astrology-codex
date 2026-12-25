import {
  DECAGONAL_NODES,
  HELIOCENTRIC_MAJOR_BODIES,
  MAJOR_BODIES,
} from './chart.js'
import {
  angleContacts,
  decagonalNodeContacts,
  densestCluster,
  planetaryCourts,
  populatedCourts,
  strongestChords,
} from './reading.js'
import { gateOccupancy, initiatoryWalk, officeBraid, silentGates } from './gates.js'
import { chordTransmission, composeTransmission, finalSentence } from './synthesis.js'
import { zodiacLabel } from './sky.js'
import { computeInstantSky } from './instant-ephemeris.js'
import { buildDeepSynthesis, mergeStage2Synthesis } from './deep-synthesis.js'
import { matchHistoricalResonances } from './historical-resonance.js'

export { mergeStage2Synthesis, matchHistoricalResonances }

export function computeStage1Reading({
  glyphs,
  glyphByNumber,
  skyPlacements,
  majorPlacements,
  chartAnglesState,
  angleConfidence,
  perspective,
  skyTimestamp,
  companionSkyOverride = null,
  ephemerisSource = '',
}) {
  if (!skyPlacements?.size || !majorPlacements?.length) return null

  const isHelio = perspective === 'heliocentric'
  const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const courts = planetaryCourts(glyphs, skyPlacements, majorPlacements, majorBodies)
  const populated = populatedCourts(courts)
  const silentCourtsList = courts.filter(court => !court.contacts.length && court.planet)
  const angles = !isHelio ? angleContacts(glyphs, skyPlacements, chartAnglesState, angleConfidence) : []
  const nodeResults = isHelio ? decagonalNodeContacts(glyphs, skyPlacements, majorPlacements, DECAGONAL_NODES) : []
  const populatedNodes = nodeResults.filter(item => item.contacts.length > 0)
  const cluster = densestCluster(glyphs, skyPlacements)

  const uniqueGlyphPoints = [...new Map(
    [...skyPlacements.values()].map(placement => [
      placement.command,
      { ...placement, id: placement.command, kind: 'glyph', label: placement.name },
    ])
  ).values()]

  const planetPoints = majorPlacements.map(placement => ({
    ...placement,
    id: `planet:${placement.command}`,
    kind: 'planet',
    label: majorBodies.find(body => body.command === placement.command)?.name || placement.name,
  }))

  const anglePoints = (!isHelio && chartAnglesState)
    ? [
        { id: 'angle:Ascendant', kind: 'angle', label: 'Ascendant', longitude: chartAnglesState.ascendant },
        { id: 'angle:Midheaven', kind: 'angle', label: 'Midheaven', longitude: chartAnglesState.midheaven },
        { id: 'angle:Descendant', kind: 'angle', label: 'Descendant', longitude: chartAnglesState.descendant },
        { id: 'angle:Imum Coeli', kind: 'angle', label: 'Imum Coeli', longitude: chartAnglesState.imumCoeli },
      ]
    : []

  const candidatePoints = [...uniqueGlyphPoints, ...planetPoints, ...anglePoints]
  const chordFamilies = strongestChords(candidatePoints, 10)
  const chordFamilyNames = ['Step', 'Gift', 'Vow', 'Spiral', 'Mirror']

  const gatePoints = [...planetPoints, ...anglePoints].map(point => ({
    name: point.label,
    kind: point.kind,
    longitude: point.longitude,
  }))
  const gatesOcc = gateOccupancy(glyphs, skyPlacements, gatePoints)
  const silent = silentGates(gatesOcc)
  const walk = initiatoryWalk(gatesOcc)
  const braid = officeBraid(gatesOcc)

  // Assemble canonical evidence array for synthesis.js
  const evidence = [
    ...(cluster ? [{
      id: 'cluster:primary',
      kind: 'cluster',
      count: cluster.members.length,
      canonicalSeats: cluster.seats,
      measurement: `${cluster.members.length} unique bodies within ${cluster.span.toFixed(2)}° centered at ${zodiacLabel(cluster.center)}`,
      themes: [...new Set(cluster.seats.map(seat => glyphByNumber.get(seat)?.function).filter(Boolean))].slice(0, 3),
      transmission: `The field gathers ${cluster.members.map(member => member.name).slice(0, 4).join(', ')}${cluster.members.length > 4 ? ', and their companions' : ''} into one council. Their offices ask to be received together before any one voice is interpreted alone.`,
    }] : []),
    ...populated.flatMap(court => court.contacts.map(contact => ({
      id: `court:${court.body.command}:${contact.glyph.number}`,
      kind: 'court',
      tier: contact.tier,
      orb: contact.orb,
      canonicalSeats: [contact.glyph.number],
      measurement: `${contact.glyph.name} conjunct ${court.body.name} · orb ${contact.orb.toFixed(3)}°`,
      themes: [contact.glyph.function],
      transmission: `Within ${court.body.name}'s court, ${contact.glyph.name} carries the office of ${contact.glyph.function.toLowerCase()}. Notice where this function is already moving through the life, and where it is still asking for form.`,
    }))),
    ...(!isHelio ? angles.flatMap(angle => angle.contacts.map(contact => ({
      id: `angle:${angle.key}:${contact.glyph.number}`,
      kind: 'angle',
      tier: contact.tier,
      orb: contact.orb,
      confidence: angle.confidence,
      canonicalSeats: [contact.glyph.number],
      measurement: `${contact.glyph.name} conjunct ${angle.label} · orb ${contact.orb.toFixed(3)}° · ${angle.confidence}`,
      themes: [contact.glyph.function],
      transmission: `At the ${angle.label}, ${contact.glyph.name} approaches the threshold with its office of ${contact.glyph.function.toLowerCase()}. Receive this as an orientation, not an instruction.`,
    }))) : []),
    ...(isHelio ? populatedNodes.flatMap(item => item.contacts.map(contact => {
      const contactLabel = contact.kind === 'planet' ? `${contact.symbol || ''} ${contact.name}` : contact.glyph.name
      const theme = contact.kind === 'planet' ? `${contact.name} at Gate ${item.node.gate}` : contact.glyph.function
      return {
        id: `node:${item.node.index}:${contact.kind === 'planet' ? contact.placement.command : contact.glyph.number}`,
        kind: 'node',
        tier: contact.tier,
        orb: contact.orb,
        canonicalSeats: contact.kind === 'glyph' ? [contact.glyph.number] : [],
        measurement: `${contactLabel} conjunct Decagonal Node ${item.node.index} (${item.node.gate} · ${item.node.lineage}) · orb ${contact.orb.toFixed(3)}°`,
        themes: [theme],
        transmission: `At Decagonal Gate ${item.node.index} (${item.node.gate}, Face ${item.node.face} of ${item.node.lineage}), ${contactLabel} aligns with the solar decagonal axis. Receive this alignment as a lineage root on the solar wheel.`,
      }
    })) : []),
    ...gatesOcc.filter(gate => !gate.silent).flatMap(gate => gate.contacts.filter(contact => contact.kind === 'glyph').map(contact => ({
      id: `gate:${gate.gate}:${contact.glyph.number}`,
      kind: 'gate',
      tier: contact.tier,
      orb: contact.orb,
      canonicalSeats: [contact.glyph.number],
      measurement: `${contact.glyph.name} on the ${gate.name} · gate ${gate.gate} · orb ${contact.orb.toFixed(3)}°`,
      themes: [contact.glyph.function],
      transmission: `At the ${gate.name} — ${gate.phase.toLowerCase()} — the walk is met by ${contact.glyph.name}, carrying the office of ${contact.glyph.function.toLowerCase()}. This is the phase the sky speaks from, not a stage already completed.`,
    }))),
    ...chordFamilyNames.flatMap(family => (chordFamilies.get(family) || []).map((chord, index) => ({
      id: `chord:${family}:${index}`,
      kind: 'chord',
      tier: chord.tier,
      orb: chord.orb,
      chordFamily: family,
      canonicalSeats: [chord.first.seat, chord.second.seat].filter(Number.isInteger),
      measurement: `${chord.first.label} ${family} ${chord.second.label} · orb ${chord.orb.toFixed(3)}°`,
      themes: [chord.first.label, chord.second.label],
      transmission: chordTransmission(family, chord.first.label, chord.second.label),
    }))),
  ]

  const transmission = composeTransmission(evidence)
  const sentence = finalSentence(transmission.evidence)

  const baseReading = {
    isHelio,
    majorBodies,
    courts,
    populatedCourts: populated,
    silentCourts: silentCourtsList,
    angles,
    nodeResults,
    populatedNodes,
    cluster,
    chordFamilies,
    gatesOcc,
    silentGates: silent,
    walk,
    braid,
    transmission,
    sentence,
    evidence,
  }

  // Compute Companion Frame (Dual-Mirror: Earth Vessel <-> Solar Soul Root) in one pass
  const companionPersp = isHelio ? 'geocentric' : 'heliocentric'
  const companionMajorBodies = isHelio ? MAJOR_BODIES : HELIOCENTRIC_MAJOR_BODIES
  const companionSky = (
    companionSkyOverride &&
    companionSkyOverride.perspective === companionPersp &&
    companionSkyOverride.timestamp === skyTimestamp
  )
    ? companionSkyOverride
    : computeInstantSky({
        glyphs,
        instant: skyTimestamp || new Date().toISOString(),
        perspective: companionPersp,
      })
  const companionCourtsAll = planetaryCourts(
    glyphs,
    companionSky.glyphPlacements,
    companionSky.majorPlacements,
    companionMajorBodies
  )
  const companionPopulatedCourts = populatedCourts(companionCourtsAll)

  const deepSynthesis = buildDeepSynthesis({
    readingData: baseReading,
    glyphs,
    majorPlacements,
    skyPlacements,
    chartAngles: chartAnglesState,
    angleConfidence,
    perspective,
    companionPopulatedCourts,
  })

  return {
    ...baseReading,
    companionSky,
    chartKey: `${skyTimestamp || ''}|${perspective}|${ephemerisSource || ''}`,
    sentence: deepSynthesis?.richFinalSentence || sentence,
    deepSynthesis,
  }
}
