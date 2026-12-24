// Core historical backtesting and calibration engine for the Galactic Astrology Codex.
// Pure analysis functions — takes measured ephemeris payloads (from JPL Horizons or
// cached fixtures) and runs the canonical reading + synthesis pipeline with quantitative
// diagnostics across historical cohorts and matched null-control baselines.

import { GROUPS } from './codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES, DECAGONAL_NODES, chartAngles } from './chart.js'
import { placementsBySeat, zodiacLabel } from './sky.js'
import { conjunction, decagonalChord, contactsBetween } from './astrology.js'
import {
  planetaryCourts,
  populatedCourts,
  angleContacts,
  densestCluster,
  strongestChords,
  decagonalNodeContacts,
} from './reading.js'
import { gateOccupancy, silentGates, initiatoryWalk, officeBraid } from './gates.js'
import { composeTransmission, finalSentence, chordTransmission } from './synthesis.js'
import { buildDeepSynthesis } from './deep-synthesis.js'

const CHORD_FAMILIES = ['Step', 'Gift', 'Vow', 'Spiral', 'Mirror']
const TIER_SCORE = { exact: 5, lattice: 5, working: 3, whisper: 1.5 }

function mean(values) {
  if (!values.length) return 0
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

function round(value, digits = 2) {
  return Number(value.toFixed(digits))
}

function lineageOfGlyph(glyph) {
  return GROUPS[glyph?.groupIndex]?.lineage || null
}

/**
 * Multi-layer lineage weighting across courts, angles/nodes, cluster, and gates.
 * Used alongside the canonical gate-only `officeBraid` to measure calibration alignment.
 */
export function computeMultiLayerLineages({
  populatedCourtsList = [],
  angles = [],
  populatedNodes = [],
  gatesOcc = [],
  cluster = null,
  glyphByNumber,
}) {
  const scores = new Map()
  const add = (lineage, weight, source) => {
    if (!lineage || !Number.isFinite(weight) || weight <= 0) return
    const entry = scores.get(lineage) || { lineage, score: 0, breakdown: {} }
    entry.score += weight
    entry.breakdown[source] = round((entry.breakdown[source] || 0) + weight, 2)
    scores.set(lineage, entry)
  }

  // 1. Planetary courts (strongest structural anchor in a chart)
  populatedCourtsList.forEach((court) => {
    const seen = new Set()
    court.contacts.forEach((contact) => {
      if (contact.glyph.name === court.body.name) return
      const key = `${court.body.command}:${contact.glyph.number}`
      if (seen.has(key)) return
      seen.add(key)
      const weight = (TIER_SCORE[contact.tier] || 1) * (contact.orb <= 0.5 ? 1.35 : 1)
      add(lineageOfGlyph(contact.glyph), weight, 'courts')
    })
  })

  // 2. Geocentric angles (down-weighted when angle confidence is approximate)
  angles.forEach((angle) => {
    const conf = angle.confidence === 'approximate' ? 0.4 : 1
    angle.contacts.forEach((contact) => {
      const weight = (TIER_SCORE[contact.tier] || 1) * conf
      add(lineageOfGlyph(contact.glyph), weight, 'angles')
    })
  })

  // 3. Heliocentric decagonal nodes
  populatedNodes.forEach((item) => {
    item.contacts.forEach((contact) => {
      const weight = (TIER_SCORE[contact.tier] || 1) * (contact.kind === 'planet' ? 1.4 : 0.9)
      add(item.node.lineage, weight, 'nodes')
    })
  })

  // 4. Galactic-center gates (the 10 initiatory walk gates)
  gatesOcc
    .filter((g) => !g.silent)
    .forEach((gate) => {
      gate.contacts.forEach((contact) => {
        const weight = (TIER_SCORE[contact.tier] || 1) * 0.75
        add(gate.lineage, weight, 'gates')
      })
    })

  // 5. Densest cluster
  if (cluster?.seats?.length) {
    cluster.seats.forEach((seat) => {
      const glyph = glyphByNumber.get(seat)
      add(lineageOfGlyph(glyph), 1.5, 'cluster')
    })
  }

  return [...scores.values()]
    .map((entry) => ({ ...entry, score: round(entry.score, 2) }))
    .sort((a, b) => b.score - a.score || a.lineage.localeCompare(b.lineage))
}

/**
 * Audits combinatorial density of decagonal chords by separating planet/angle-anchored
 * chords from asteroid-only chords.
 */
export function auditLatticeChords(candidatePoints) {
  const allChords = contactsBetween(candidatePoints, decagonalChord)
    .filter((c) => !(c.first.kind === 'angle' && c.second.kind === 'angle'))
    .sort((a, b) => a.orb - b.orb)

  const lattice = allChords.filter((c) => c.tier === 'lattice')
  const isAnchored = (c) => c.first.kind !== 'glyph' || c.second.kind !== 'glyph'

  const planetAnchored = lattice.filter(isAnchored)
  const asteroidOnly = lattice.filter((c) => !isAnchored(c))
  const ultraTightTotal = lattice.filter((c) => c.orb <= 0.05)
  const ultraTightPlanetAnchored = planetAnchored.filter((c) => c.orb <= 0.05)

  return {
    totalChords: allChords.length,
    latticeTotal: lattice.length,
    planetAnchoredCount: planetAnchored.length,
    asteroidOnlyCount: asteroidOnly.length,
    asteroidOnlyRatio: lattice.length ? round(asteroidOnly.length / lattice.length, 3) : 0,
    ultraTightTotal: ultraTightTotal.length,
    ultraTightPlanetAnchored: ultraTightPlanetAnchored.length,
    topPlanetChords: planetAnchored.slice(0, 6).map((c) => ({
      aspect: c.aspect,
      angle: c.angle,
      first: c.first.label,
      firstKind: c.first.kind,
      second: c.second.label,
      secondKind: c.second.kind,
      orb: round(c.orb, 4),
    })),
    topOverallChord: lattice[0]
      ? {
          aspect: lattice[0].aspect,
          first: lattice[0].first.label,
          second: lattice[0].second.label,
          orb: round(lattice[0].orb, 4),
          planetAnchored: isAnchored(lattice[0]),
        }
      : null,
  }
}

function inspectSelfSeat({ subject, glyphPlacementsList, majorPlacements, anglesState }) {
  if (!subject.selfSeatCommand) return null
  const selfBody = glyphPlacementsList.find((p) => p.command === subject.selfSeatCommand)
  if (!selfBody) return null

  const targets = [
    ...majorPlacements.map((p) => ({ label: p.name, kind: 'planet', longitude: p.longitude })),
    ...(anglesState
      ? [
          { label: 'Ascendant', kind: 'angle', longitude: anglesState.ascendant },
          { label: 'Midheaven', kind: 'angle', longitude: anglesState.midheaven },
          { label: 'Descendant', kind: 'angle', longitude: anglesState.descendant },
          { label: 'Imum Coeli', kind: 'angle', longitude: anglesState.imumCoeli },
        ]
      : []),
  ]

  const conjunctions = targets
    .flatMap((t) => {
      const hit = conjunction(selfBody.longitude, t.longitude)
      return hit ? [{ target: t.label, kind: t.kind, orb: round(hit.orb, 3), tier: hit.tier }] : []
    })
    .sort((a, b) => a.orb - b.orb)

  const latticeChords = targets
    .flatMap((t) => {
      const hit = decagonalChord(selfBody.longitude, t.longitude)
      return hit && hit.tier === 'lattice'
        ? [
            {
              target: t.label,
              kind: t.kind,
              aspect: hit.aspect,
              angle: hit.angle,
              orb: round(hit.orb, 3),
            },
          ]
        : []
    })
    .sort((a, b) => a.orb - b.orb)

  return {
    name: selfBody.name,
    command: selfBody.command,
    longitude: round(selfBody.longitude, 3),
    zodiac: zodiacLabel(selfBody.longitude),
    conjunctions,
    latticeChords,
  }
}

/**
 * Evaluates a single reference frame ('geocentric' or 'heliocentric') for one subject.
 */
export function evaluateFrame({
  subject,
  frame,
  majorPlacements,
  glyphPlacementsList,
  companionMajorPlacements = [],
  companionGlyphPlacementsList = [],
  glyphs,
}) {
  const isHelio = frame === 'heliocentric'
  const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const companionMajorBodies = isHelio ? MAJOR_BODIES : HELIOCENTRIC_MAJOR_BODIES
  const glyphByNumber = new Map(glyphs.map((g) => [g.number, g]))

  const skyPlacements = placementsBySeat(glyphPlacementsList, glyphs)
  const companionSkyPlacements = placementsBySeat(companionGlyphPlacementsList, glyphs)

  const anglesState =
    !isHelio &&
    subject.angleConfidence !== 'unknown' &&
    Number.isFinite(subject.latitude) &&
    Number.isFinite(subject.longitude)
      ? chartAngles(new Date(subject.timestamp), subject.latitude, subject.longitude)
      : null

  const courts = planetaryCourts(glyphs, skyPlacements, majorPlacements, majorBodies)
  const populated = populatedCourts(courts)
  const angles =
    !isHelio && anglesState
      ? angleContacts(glyphs, skyPlacements, anglesState, subject.angleConfidence || 'exact')
      : []
  const nodeResults = isHelio
    ? decagonalNodeContacts(glyphs, skyPlacements, majorPlacements, DECAGONAL_NODES)
    : []
  const populatedNodes = nodeResults.filter((n) => n.contacts.length)
  const cluster = densestCluster(glyphs, skyPlacements, 6)

  const uniqueGlyphPoints = []
  const seenCommands = new Set()
  skyPlacements.forEach((p, seat) => {
    if (seenCommands.has(p.command)) return
    seenCommands.add(p.command)
    uniqueGlyphPoints.push({
      id: `glyph:${p.command}`,
      kind: 'glyph',
      seat,
      label: p.name,
      longitude: p.longitude,
    })
  })
  const planetPoints = majorPlacements.map((p) => ({
    id: `planet:${p.command}`,
    kind: 'planet',
    label: p.name,
    longitude: p.longitude,
  }))
  const anglePoints = anglesState
    ? [
        {
          id: 'angle:Ascendant',
          kind: 'angle',
          label: 'Ascendant',
          longitude: anglesState.ascendant,
        },
        {
          id: 'angle:Midheaven',
          kind: 'angle',
          label: 'Midheaven',
          longitude: anglesState.midheaven,
        },
        {
          id: 'angle:Descendant',
          kind: 'angle',
          label: 'Descendant',
          longitude: anglesState.descendant,
        },
        {
          id: 'angle:Imum Coeli',
          kind: 'angle',
          label: 'Imum Coeli',
          longitude: anglesState.imumCoeli,
        },
      ]
    : []

  const candidatePoints = [...uniqueGlyphPoints, ...planetPoints, ...anglePoints]
  const chordFamilies = strongestChords(candidatePoints, 10)
  const gatePoints = [...planetPoints, ...anglePoints].map((p) => ({
    name: p.label,
    kind: p.kind,
    longitude: p.longitude,
  }))
  const gatesOcc = gateOccupancy(glyphs, skyPlacements, gatePoints)
  const silent = silentGates(gatesOcc)
  const walk = initiatoryWalk(gatesOcc)
  const braid = officeBraid(gatesOcc)

  const evidence = [
    ...(cluster
      ? [
          {
            id: 'cluster:primary',
            kind: 'cluster',
            count: cluster.members.length,
            canonicalSeats: cluster.seats,
            measurement: `${cluster.members.length} unique bodies within ${cluster.span.toFixed(2)}° centered at ${zodiacLabel(cluster.center)}`,
            themes: [
              ...new Set(cluster.seats.map((s) => glyphByNumber.get(s)?.function).filter(Boolean)),
            ].slice(0, 3),
            transmission: `Cluster of ${cluster.members
              .map((m) => m.name)
              .slice(0, 4)
              .join(', ')}`,
          },
        ]
      : []),
    ...populated.flatMap((court) =>
      court.contacts.map((c) => ({
        id: `court:${court.body.command}:${c.glyph.number}`,
        kind: 'court',
        tier: c.tier,
        orb: c.orb,
        canonicalSeats: [c.glyph.number],
        measurement: `${c.glyph.name} conjunct ${court.body.name} · orb ${c.orb.toFixed(3)}°`,
        themes: [c.glyph.function],
        transmission: `${court.body.name} court: ${c.glyph.name}`,
      })),
    ),
    ...(!isHelio
      ? angles.flatMap((a) =>
          a.contacts.map((c) => ({
            id: `angle:${a.key}:${c.glyph.number}`,
            kind: 'angle',
            tier: c.tier,
            orb: c.orb,
            confidence: a.confidence,
            canonicalSeats: [c.glyph.number],
            measurement: `${c.glyph.name} conjunct ${a.label} · orb ${c.orb.toFixed(3)}°`,
            themes: [c.glyph.function],
            transmission: `${a.label}: ${c.glyph.name}`,
          })),
        )
      : []),
    ...(isHelio
      ? populatedNodes.flatMap((item) =>
          item.contacts.map((c) => ({
            id: `node:${item.node.index}:${c.kind === 'planet' ? c.placement.command : c.glyph.number}`,
            kind: 'node',
            tier: c.tier,
            orb: c.orb,
            canonicalSeats: c.kind === 'glyph' ? [c.glyph.number] : [],
            measurement: `${c.kind === 'planet' ? c.name : c.glyph.name} on Decagonal Node ${item.node.index} (${item.node.lineage}) · orb ${c.orb.toFixed(3)}°`,
            themes: [c.kind === 'planet' ? `${c.name} at ${item.node.gate}` : c.glyph.function],
            transmission: `Node ${item.node.index} (${item.node.lineage})`,
          })),
        )
      : []),
    ...gatesOcc
      .filter((g) => !g.silent)
      .flatMap((g) =>
        g.contacts
          .filter((c) => c.kind === 'glyph')
          .map((c) => ({
            id: `gate:${g.gate}:${c.glyph.number}`,
            kind: 'gate',
            tier: c.tier,
            orb: c.orb,
            canonicalSeats: [c.glyph.number],
            measurement: `${c.glyph.name} on Gate ${g.gate} ${g.name} · orb ${c.orb.toFixed(3)}°`,
            themes: [c.glyph.function],
            transmission: `Gate ${g.gate} ${g.name}: ${c.glyph.name}`,
          })),
      ),
    ...CHORD_FAMILIES.flatMap((family) =>
      (chordFamilies.get(family) || []).map((ch, idx) => ({
        id: `chord:${family}:${idx}`,
        kind: 'chord',
        tier: ch.tier,
        orb: ch.orb,
        chordFamily: family,
        canonicalSeats: [ch.first.seat, ch.second.seat].filter(Number.isInteger),
        measurement: `${ch.first.label} ${family} ${ch.second.label} · orb ${ch.orb.toFixed(3)}°`,
        themes: [ch.first.label, ch.second.label],
        transmission: chordTransmission(family, ch.first.label, ch.second.label),
      })),
    ),
  ]

  const transmission = composeTransmission(evidence)
  const baseSentence = finalSentence(transmission.evidence)
  const baseReading = {
    isHelio,
    majorBodies,
    courts,
    populatedCourts: populated,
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
    sentence: baseSentence,
    evidence,
  }

  const companionPopulatedCourts =
    companionSkyPlacements.size && companionMajorPlacements.length
      ? populatedCourts(
          planetaryCourts(
            glyphs,
            companionSkyPlacements,
            companionMajorPlacements,
            companionMajorBodies,
          ),
        )
      : []

  const deep = buildDeepSynthesis({
    readingData: baseReading,
    glyphs,
    majorPlacements,
    skyPlacements,
    chartAngles: anglesState,
    perspective: frame,
    companionPopulatedCourts,
  })

  const multiLayerLineages = computeMultiLayerLineages({
    populatedCourtsList: populated,
    angles,
    populatedNodes,
    gatesOcc,
    cluster,
    glyphByNumber,
  })
  const latticeAudit = auditLatticeChords(candidatePoints)
  const selfSeat = inspectSelfSeat({ subject, glyphPlacementsList, majorPlacements, anglesState })

  // Deduplicated exact conjunctions (< 1°) across courts (and angles for geo)
  const tightConjunctions = (deep?.tightConjunctions || []).map((c) => ({
    glyph: c.glyphName,
    host: c.hostName,
    orb: round(c.orb, 3),
    cazimi: Boolean(c.cazimi),
    coreExact: Boolean(c.coreExact),
    epithet: c.epithet,
    mirror: c.mirror,
    lineage: lineageOfGlyph(glyphs.find((g) => g.name === c.glyphName)),
  }))

  const courtsSummary = populated
    .map((court) => {
      const synth = deep?.synthesizedCourts?.find((s) => s.planetName === court.body.name)
      const seenNames = new Set()
      const members = court.contacts
        .filter((c) => {
          if (c.glyph.name === court.body.name || seenNames.has(c.glyph.name)) return false
          seenNames.add(c.glyph.name)
          return true
        })
        .map((c) => ({
          glyph: c.glyph.name,
          seat: c.glyph.number,
          orb: round(c.orb, 3),
          tier: c.tier,
          lineage: lineageOfGlyph(c.glyph),
          function: c.glyph.function,
        }))
      return {
        planet: court.body.name,
        symbol: court.body.symbol,
        longitude: round(court.planet.longitude, 2),
        zodiac: zodiacLabel(court.planet.longitude),
        focusTitle: synth?.focusTitle || '',
        prominenceScore: synth?.prominenceScore ?? 0,
        hasCazimi: Boolean(synth?.hasCazimi),
        members,
      }
    })
    .filter((c) => c.members.length > 0)
    .sort((a, b) => b.prominenceScore - a.prominenceScore)

  const totalCourtContacts = courtsSummary.reduce((sum, c) => sum + c.members.length, 0)
  const exactConjunctionKeys = new Set()
  courtsSummary.forEach((c) => {
    c.members.forEach((m) => {
      if (m.orb <= 1.0) exactConjunctionKeys.add(`${c.planet}|${m.glyph}`)
    })
  })
  angles.forEach((a) => {
    a.contacts.forEach((c) => {
      if (c.orb <= 1.0) exactConjunctionKeys.add(`${a.label}|${c.glyph.name}`)
    })
  })
  const gateOnlyTop2 = [deep?.braidLineageName, deep?.echoLineageName].filter(Boolean)
  const multiLayerTop2 = multiLayerLineages.slice(0, 2).map((l) => l.lineage)
  const expected = subject.expectedLineages || []
  const gateOnlyHit = expected.length ? gateOnlyTop2.some((l) => expected.includes(l)) : null
  const multiLayerHit = expected.length ? multiLayerTop2.some((l) => expected.includes(l)) : null

  const topVowAspect = deep?.topVow || deep?.eclipticLattice?.[0]?.aspects?.[0] || null
  const seedVowPlanetAnchored = Boolean(
    deep?.calibration?.seedVowPlanetAnchored ?? topVowAspect?.planetAnchored,
  )

  return {
    frame,
    planets: majorPlacements.map((p) => ({
      name: p.name,
      symbol: p.symbol,
      longitude: round(p.longitude, 2),
      zodiac: zodiacLabel(p.longitude),
    })),
    angles: anglesState
      ? {
          confidence: subject.angleConfidence || 'exact',
          ascendant: {
            longitude: round(anglesState.ascendant, 2),
            zodiac: zodiacLabel(anglesState.ascendant),
          },
          midheaven: {
            longitude: round(anglesState.midheaven, 2),
            zodiac: zodiacLabel(anglesState.midheaven),
          },
          contacts: angles
            .filter((a) => a.contacts.length)
            .map((a) => ({
              angle: a.label,
              members: a.contacts.map((c) => ({
                glyph: c.glyph.name,
                orb: round(c.orb, 3),
                tier: c.tier,
              })),
            })),
        }
      : null,
    decagonalNodes: isHelio
      ? populatedNodes.map((n) => ({
          index: n.node.index,
          gate: n.node.gate,
          lineage: n.node.lineage,
          contacts: n.contacts.map((c) => ({
            label: c.kind === 'planet' ? c.name : c.glyph.name,
            kind: c.kind,
            orb: round(c.orb, 3),
            tier: c.tier,
          })),
        }))
      : [],
    cluster: cluster
      ? {
          count: cluster.members.length,
          span: round(cluster.span, 2),
          center: round(cluster.center, 2),
          zodiac: zodiacLabel(cluster.center),
          members: cluster.members.map((m) => m.name),
        }
      : null,
    courts: courtsSummary,
    tightConjunctions,
    gates: {
      occupied: gatesOcc
        .filter((g) => !g.silent)
        .map((g) => ({
          gate: g.gate,
          name: g.name,
          lineage: g.lineage,
          phase: g.phase,
          contacts: g.contacts.map((c) => ({
            label: c.glyph?.name || c.point?.name,
            orb: round(c.orb, 3),
            tier: c.tier,
          })),
        })),
      silent: silent.map((g) => ({ gate: g.gate, name: g.name, lineage: g.lineage })),
    },
    synthesis: {
      gateOnlyPrimary: deep?.braidLineageName || null,
      gateOnlyEcho: deep?.echoLineageName || null,
      multiLayerTop3: multiLayerLineages.slice(0, 3),
      richFinalSentence: deep?.richFinalSentence || baseSentence,
      starlineSeedVow: deep?.starlineSeedVow || '',
      dualMirrorBridge: deep?.dualMirrorBridge || '',
      topCourtName: deep?.calibration?.topCourtName || courtsSummary[0]?.planet || null,
      topCourtTightestOrb: deep?.calibration?.topCourtTightestOrb ?? null,
      topVowPair: topVowAspect?.pairTitle || null,
      topVowFamily: topVowAspect?.family || null,
      topVowOrb: topVowAspect?.orbLabel || null,
      seedVowPlanetAnchored,
      selectedLatticePlanetRatio: deep?.calibration?.latticePlanetAnchoredRatio ?? 0,
    },
    selfSeat,
    latticeAudit,
    metrics: {
      populatedCourts: courtsSummary.length,
      totalCourtContacts,
      exactConjunctions: exactConjunctionKeys.size,
      clusterSize: cluster?.members.length || 0,
      clusterSpan: cluster ? round(cluster.span, 2) : null,
      occupiedGates: 10 - silent.length,
      silentGates: silent.length,
      latticeTotal: latticeAudit.latticeTotal,
      planetLattice: latticeAudit.planetAnchoredCount,
      asteroidOnlyLatticeRatio: latticeAudit.asteroidOnlyRatio,
      selectedLatticePlanetRatio: deep?.calibration?.latticePlanetAnchoredRatio ?? 0,
      topCourtTightestOrb: deep?.calibration?.topCourtTightestOrb ?? null,
      cazimiCount: deep?.calibration?.cazimiCount ?? 0,
      ultraTightTotal: latticeAudit.ultraTightTotal,
      ultraTightPlanetAnchored: latticeAudit.ultraTightPlanetAnchored,
      gateVsMultiLayerAgree: Boolean(
        deep?.braidLineageName && multiLayerTop2.includes(deep.braidLineageName),
      ),
      gateOnlyHit,
      multiLayerHit,
      seedVowPlanetAnchored,
    },
  }
}

/**
 * Runs both geocentric and heliocentric evaluations for a subject and identifies
 * cross-frame invariant conjunctions (same glyph conjunct same planet in both frames).
 */
export function evaluateSubject({ subject, geo, helio, glyphs }) {
  const geoFailures = (geo.failures || []).map((f) => ({
    command: f.command,
    name: f.name,
    error: f.error,
  }))
  const helioFailures = (helio.failures || []).map((f) => ({
    command: f.command,
    name: f.name,
    error: f.error,
  }))
  const failureCount = geoFailures.length + helioFailures.length

  const geocentric = evaluateFrame({
    subject,
    frame: 'geocentric',
    majorPlacements: geo.majorPlacements,
    glyphPlacementsList: geo.glyphPlacementsList,
    companionMajorPlacements: helio.majorPlacements,
    companionGlyphPlacementsList: helio.glyphPlacementsList,
    glyphs,
  })
  const heliocentric = evaluateFrame({
    subject,
    frame: 'heliocentric',
    majorPlacements: helio.majorPlacements,
    glyphPlacementsList: helio.glyphPlacementsList,
    companionMajorPlacements: geo.majorPlacements,
    companionGlyphPlacementsList: geo.glyphPlacementsList,
    glyphs,
  })

  const helioPairs = new Map()
  heliocentric.courts.forEach((c) => {
    c.members.forEach((m) =>
      helioPairs.set(`${c.planet}|${m.glyph}`, {
        planet: c.planet,
        glyph: m.glyph,
        helioOrb: m.orb,
        lineage: m.lineage,
        function: m.function,
      }),
    )
  })
  const crossFrameInvariants = []
  geocentric.courts.forEach((c) => {
    c.members.forEach((m) => {
      const match = helioPairs.get(`${c.planet}|${m.glyph}`)
      if (match) {
        crossFrameInvariants.push({
          ...match,
          geoOrb: m.orb,
          avgOrb: round((match.helioOrb + m.orb) / 2, 3),
        })
      }
    })
  })
  crossFrameInvariants.sort((a, b) => a.avgOrb - b.avgOrb)

  return {
    subject,
    ephemeris: {
      complete: failureCount === 0,
      failureCount,
      geoFailures,
      helioFailures,
    },
    geocentric,
    heliocentric,
    crossFrameInvariants,
  }
}

function aggregateFrameMetrics(records, frameKey) {
  const frames = records.map((r) => r[frameKey])
  const m = (key) => frames.map((f) => f.metrics[key]).filter(Number.isFinite)
  const boolRate = (key) => {
    const vals = frames.map((f) => f.metrics[key]).filter((v) => typeof v === 'boolean')
    return vals.length ? round(vals.filter(Boolean).length / vals.length, 3) : null
  }
  const lineageCounts = {}
  const multiLineageCounts = {}
  frames.forEach((f) => {
    if (f.synthesis.gateOnlyPrimary) {
      lineageCounts[f.synthesis.gateOnlyPrimary] =
        (lineageCounts[f.synthesis.gateOnlyPrimary] || 0) + 1
    }
    const topMulti = f.synthesis.multiLayerTop3[0]?.lineage
    if (topMulti) multiLineageCounts[topMulti] = (multiLineageCounts[topMulti] || 0) + 1
  })
  return {
    count: frames.length,
    avgPopulatedCourts: round(mean(m('populatedCourts')), 2),
    avgCourtContacts: round(mean(m('totalCourtContacts')), 2),
    avgExactConjunctions: round(mean(m('exactConjunctions')), 2),
    avgClusterSize: round(mean(m('clusterSize')), 2),
    avgOccupiedGates: round(mean(m('occupiedGates')), 2),
    avgSilentGates: round(mean(m('silentGates')), 2),
    avgLatticeTotal: round(mean(m('latticeTotal')), 1),
    avgPlanetLattice: round(mean(m('planetLattice')), 1),
    avgAsteroidOnlyLatticeRatio: round(mean(m('asteroidOnlyLatticeRatio')), 3),
    avgSelectedLatticePlanetRatio: round(mean(m('selectedLatticePlanetRatio')), 3),
    avgTopCourtTightestOrb: round(mean(m('topCourtTightestOrb')), 3),
    avgUltraTightTotal: round(mean(m('ultraTightTotal')), 1),
    avgUltraTightPlanetAnchored: round(mean(m('ultraTightPlanetAnchored')), 1),
    gateVsMultiLayerAgreeRate: boolRate('gateVsMultiLayerAgree'),
    seedVowPlanetAnchoredRate: boolRate('seedVowPlanetAnchored'),
    gateOnlyDomainHitRate: boolRate('gateOnlyHit'),
    multiLayerDomainHitRate: boolRate('multiLayerHit'),
    gateOnlyLineageDistribution: lineageCounts,
    multiLayerLineageDistribution: multiLineageCounts,
  }
}

/**
 * Generates strictly redacted blind cards (no subject ID, name, or domain) so
 * evaluators can score chart resonance without knowing who each reading belongs to.
 */
export function buildBlindCards(records) {
  return records
    .filter((r) => !r.subject.isControl)
    .map((r, index) => ({
      code: `SUBJECT-${String(index + 1).padStart(2, '0')}`,
      geocentric: {
        gateOnlyLineage: `${r.geocentric.synthesis.gateOnlyPrimary} / ${r.geocentric.synthesis.gateOnlyEcho}`,
        multiLayerTop3: r.geocentric.synthesis.multiLayerTop3.map(
          (l) => `${l.lineage} (${l.score})`,
        ),
        cluster: r.geocentric.cluster,
        tightConjunctions: r.geocentric.tightConjunctions.slice(0, 5),
        topPlanetChords: r.geocentric.latticeAudit.topPlanetChords.slice(0, 4),
        sentence: r.geocentric.synthesis.richFinalSentence,
      },
      heliocentric: {
        gateOnlyLineage: `${r.heliocentric.synthesis.gateOnlyPrimary} / ${r.heliocentric.synthesis.gateOnlyEcho}`,
        multiLayerTop3: r.heliocentric.synthesis.multiLayerTop3.map(
          (l) => `${l.lineage} (${l.score})`,
        ),
        cluster: r.heliocentric.cluster,
        tightConjunctions: r.heliocentric.tightConjunctions.slice(0, 5),
        topPlanetChords: r.heliocentric.latticeAudit.topPlanetChords.slice(0, 4),
        sentence: r.heliocentric.synthesis.richFinalSentence,
      },
      crossFrameInvariants: r.crossFrameInvariants.slice(0, 5),
    }))
}

/**
 * Separate answer key mapping blind evaluation codes back to historical identities.
 */
export function buildBlindAnswerKey(records) {
  return records
    .filter((r) => !r.subject.isControl)
    .map((r, index) => ({
      code: `SUBJECT-${String(index + 1).padStart(2, '0')}`,
      id: r.subject.id,
      name: r.subject.name,
      domain: r.subject.domain,
      lifespan: r.subject.lifespan || null,
    }))
}

/**
 * Summarizes an entire backtest run across historical subjects and null controls.
 * Subjects with incomplete ephemeris fetches are retained in `records` and listed
 * in `incompleteSubjects` but excluded from cohort aggregate metrics.
 */
export function summarizeBacktest(records) {
  const isComplete = (r) => r.ephemeris?.complete !== false
  const incompleteRecords = records.filter((r) => !isComplete(r))
  const completeRecords = records.filter(isComplete)

  const historicalAll = records.filter((r) => !r.subject.isControl)
  const controlsAll = records.filter((r) => r.subject.isControl)
  const historical = completeRecords.filter((r) => !r.subject.isControl)
  const controls = completeRecords.filter((r) => r.subject.isControl)

  const summary = {
    generatedAt: new Date().toISOString(),
    counts: {
      total: records.length,
      complete: completeRecords.length,
      incomplete: incompleteRecords.length,
      historical: historical.length,
      controls: controls.length,
      historicalExcluded: historicalAll.length - historical.length,
      controlsExcluded: controlsAll.length - controls.length,
    },
    incompleteSubjects: incompleteRecords.map((r) => ({
      id: r.subject.id,
      name: r.subject.name,
      isControl: Boolean(r.subject.isControl),
      failureCount: r.ephemeris.failureCount,
      geoFailures: r.ephemeris.geoFailures,
      helioFailures: r.ephemeris.helioFailures,
    })),
    historical: {
      geocentric: aggregateFrameMetrics(historical, 'geocentric'),
      heliocentric: aggregateFrameMetrics(historical, 'heliocentric'),
      avgCrossFrameInvariants: round(mean(historical.map((r) => r.crossFrameInvariants.length)), 2),
    },
    controls: {
      geocentric: aggregateFrameMetrics(controls, 'geocentric'),
      heliocentric: aggregateFrameMetrics(controls, 'heliocentric'),
      avgCrossFrameInvariants: round(mean(controls.map((r) => r.crossFrameInvariants.length)), 2),
    },
    blindCards: buildBlindCards(completeRecords),
    blindAnswerKey: buildBlindAnswerKey(completeRecords),
    records,
  }
  return summary
}

export function formatMarkdownReport(summary) {
  const hGeo = summary.historical.geocentric
  const cGeo = summary.controls.geocentric
  const hHel = summary.historical.heliocentric
  const cHel = summary.controls.heliocentric
  const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)}%`)

  const incompleteNote = summary.counts.incomplete
    ? ` (${summary.counts.incomplete} incomplete chart${summary.counts.incomplete === 1 ? '' : 's'} excluded from aggregates)`
    : ''

  const lines = [
    '# Galactic Astrology Codex — Historical Backtest & Calibration Report',
    '',
    `Generated: ${summary.generatedAt} · **${summary.counts.historical} historical figures** vs. **${summary.counts.controls} matched 19th-century null controls**${incompleteNote} (NASA/JPL Horizons, 96 catalogue bodies + major planets, both frames).`,
    '',
    '## 1. Cohort vs. Null-Control Calibration Summary',
    '',
    '| Metric | Historical (Geo) | Control (Geo) | Historical (Helio) | Control (Helio) |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| Populated Courts (avg) | ${hGeo.avgPopulatedCourts} | ${cGeo.avgPopulatedCourts} | ${hHel.avgPopulatedCourts} | ${cHel.avgPopulatedCourts} |`,
    `| Total Court Contacts (avg) | ${hGeo.avgCourtContacts} | ${cGeo.avgCourtContacts} | ${hHel.avgCourtContacts} | ${cHel.avgCourtContacts} |`,
    `| Exact Conjunctions ≤1° (avg) | ${hGeo.avgExactConjunctions} | ${cGeo.avgExactConjunctions} | ${hHel.avgExactConjunctions} | ${cHel.avgExactConjunctions} |`,
    `| Top Court Tightest Orb (avg) | ${hGeo.avgTopCourtTightestOrb}° | ${cGeo.avgTopCourtTightestOrb}° | ${hHel.avgTopCourtTightestOrb}° | ${cHel.avgTopCourtTightestOrb}° |`,
    `| Densest Cluster Size (avg) | ${hGeo.avgClusterSize} | ${cGeo.avgClusterSize} | ${hHel.avgClusterSize} | ${cHel.avgClusterSize} |`,
    `| Silent Gates / 10 (avg) | ${hGeo.avgSilentGates} | ${cGeo.avgSilentGates} | ${hHel.avgSilentGates} | ${cHel.avgSilentGates} |`,
    `| Lattice Chords ≤0.25° (avg total) | ${hGeo.avgLatticeTotal} | ${cGeo.avgLatticeTotal} | ${hHel.avgLatticeTotal} | ${cHel.avgLatticeTotal} |`,
    `| Planet-Anchored Lattice ≤0.25° | ${hGeo.avgPlanetLattice} | ${cGeo.avgPlanetLattice} | ${hHel.avgPlanetLattice} | ${cHel.avgPlanetLattice} |`,
    `| Raw Asteroid-Only Lattice Ratio | ${pct(hGeo.avgAsteroidOnlyLatticeRatio)} | ${pct(cGeo.avgAsteroidOnlyLatticeRatio)} | ${pct(hHel.avgAsteroidOnlyLatticeRatio)} | ${pct(cHel.avgAsteroidOnlyLatticeRatio)} |`,
    `| Selected Synthesis Lattice Planet-Anchored | ${pct(hGeo.avgSelectedLatticePlanetRatio)} | ${pct(cGeo.avgSelectedLatticePlanetRatio)} | ${pct(hHel.avgSelectedLatticePlanetRatio)} | ${pct(cHel.avgSelectedLatticePlanetRatio)} |`,
    `| Ultra-Tight ≤0.05° (All / Planet) | ${hGeo.avgUltraTightTotal} / ${hGeo.avgUltraTightPlanetAnchored} | ${cGeo.avgUltraTightTotal} / ${cGeo.avgUltraTightPlanetAnchored} | ${hHel.avgUltraTightTotal} / ${hHel.avgUltraTightPlanetAnchored} | ${cHel.avgUltraTightTotal} / ${cHel.avgUltraTightPlanetAnchored} |`,
    `| Seed Vow Anchored on Planet/Angle | ${pct(hGeo.seedVowPlanetAnchoredRate)} | ${pct(cGeo.seedVowPlanetAnchoredRate)} | ${pct(hHel.seedVowPlanetAnchoredRate)} | ${pct(cHel.seedVowPlanetAnchoredRate)} |`,
    `| Gate-Only vs. Multi-Layer Agree | ${pct(hGeo.gateVsMultiLayerAgreeRate)} | ${pct(cGeo.gateVsMultiLayerAgreeRate)} | ${pct(hHel.gateVsMultiLayerAgreeRate)} | ${pct(cHel.gateVsMultiLayerAgreeRate)} |`,
    `| Expected Domain Lineage Hit (Gate-Only Top-2) | ${pct(hGeo.gateOnlyDomainHitRate)} | — | ${pct(hHel.gateOnlyDomainHitRate)} | — |`,
    `| Expected Domain Lineage Hit (Multi-Layer Top-2) | ${pct(hGeo.multiLayerDomainHitRate)} | — | ${pct(hHel.multiLayerDomainHitRate)} | — |`,
    '',
    '## 2. Historical Cohort Readings',
    '',
  ]

  summary.records
    .filter((r) => !r.subject.isControl)
    .forEach((r) => {
      const s = r.subject
      const geo = r.geocentric
      const hel = r.heliocentric
      lines.push(`### ${s.name} (${s.lifespan}) — ${s.domain}`)
      lines.push(
        `- **Birth:** ${s.birthLocal} · ${s.birthPlace} (\`${s.timestamp}\`, Rodden ${s.roddenRating})`,
      )
      lines.push(`- **Expected Resonances:** ${s.expectedLineages.join(', ')}`)
      lines.push(
        `- **Geocentric Lineage:** Gate-only \`${geo.synthesis.gateOnlyPrimary} / ${geo.synthesis.gateOnlyEcho}\` · Multi-layer \`${geo.synthesis.multiLayerTop3.map((l) => `${l.lineage} (${l.score})`).join(', ')}\``,
      )
      lines.push(
        `- **Heliocentric Lineage:** Gate-only \`${hel.synthesis.gateOnlyPrimary} / ${hel.synthesis.gateOnlyEcho}\` · Multi-layer \`${hel.synthesis.multiLayerTop3.map((l) => `${l.lineage} (${l.score})`).join(', ')}\``,
      )
      if (r.crossFrameInvariants.length) {
        lines.push(
          `- **Cross-Frame Invariants (both Geo & Helio courts):** ${r.crossFrameInvariants
            .slice(0, 4)
            .map((i) => `${i.glyph} ☌ ${i.planet} (${i.geoOrb}° / ${i.helioOrb}°)`)
            .join(' · ')}`,
        )
      }
      if (geo.tightConjunctions.length) {
        lines.push(
          `- **Geo Exact (<1°):** ${geo.tightConjunctions
            .slice(0, 4)
            .map((c) => `${c.glyph} ☌ ${c.host} (${c.orb}°)`)
            .join(' · ')}`,
        )
      }
      if (hel.tightConjunctions.length) {
        lines.push(
          `- **Helio Exact (<1°):** ${hel.tightConjunctions
            .slice(0, 4)
            .map((c) => `${c.glyph} ☌ ${c.host} (${c.orb}°)`)
            .join(' · ')}`,
        )
      }
      if (geo.selfSeat) {
        const hits = [
          ...geo.selfSeat.conjunctions.map((c) => `☌ ${c.target} (${c.orb}°)`),
          ...geo.selfSeat.latticeChords.map((c) => `${c.aspect} ${c.target} (${c.orb}°)`),
        ]
        lines.push(
          `- **Self-Seat (${geo.selfSeat.name}):** Geo ${geo.selfSeat.zodiac}${hits.length ? ` — ${hits.join(', ')}` : ' (no tight planet/angle contacts)'}`,
        )
      }
      lines.push('')
    })

  return lines.join('\n')
}
