// Side-by-Side Synastry & Chart Comparison Engine for the Galactic Astrology Codex.
// Compares any two charts (Personal ↔ Historical, Historical ↔ Historical, or
// Personal ↔ Custom Second Birth Chart) offline in <3ms across both Geocentric
// (Earth Vessel) and Heliocentric (Solar Root) frames.

import { GROUPS } from './codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from './chart.js'
import { conjunction, decagonalChord } from './astrology.js'
import { planetaryCourts, populatedCourts } from './reading.js'
import { resolveHistoricalSky } from './historical-skies.js'
import { computeInstantSky } from './instant-ephemeris.js'

const PERSONAL_PLANETS = new Set(['Sun', 'Moon', 'Earth', 'Mercury', 'Venus', 'Mars'])

function planetWeight(name) {
  if (PERSONAL_PLANETS.has(name)) return 3.0
  if (name === 'Jupiter' || name === 'Saturn') return 1.6
  return 0.6
}

function summarizeFrameCourts(glyphs, glyphPlacements, majorPlacements, perspective) {
  const majorBodies = perspective === 'heliocentric' ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const populated = populatedCourts(
    planetaryCourts(glyphs, glyphPlacements, majorPlacements, majorBodies),
  )
  const byKey = new Map()
  const bySeat = new Map()
  const lineageWeight = new Map()

  for (const court of populated) {
    const planetName = court.planet?.name
    if (!planetName) continue
    const pw = planetWeight(planetName)

    for (const contact of court.contacts) {
      const seatNumber = contact.glyph.number
      const key = `${planetName}|${seatNumber}`
      const lineage = GROUPS[contact.glyph.groupIndex]?.lineage || 'Galactic Core'
      const orb = Number(contact.orb)
      const entry = {
        key,
        planetName,
        planetSymbol: court.planet.symbol || '✦',
        seatNumber,
        glyphName: contact.glyph.name,
        glyphFunction: contact.glyph.function,
        lineage,
        orb: Number(orb.toFixed(3)),
        tier: contact.tier,
        isCazimi: planetName === 'Sun' && orb <= 0.2833,
        isPersonal: PERSONAL_PLANETS.has(planetName),
      }

      if (!byKey.has(key) || orb < byKey.get(key).orb) {
        byKey.set(key, entry)
      }
      if (!bySeat.has(seatNumber) || orb < bySeat.get(seatNumber).orb) {
        bySeat.set(seatNumber, entry)
      }

      const lw = pw * (1 / (0.25 + orb))
      lineageWeight.set(lineage, (lineageWeight.get(lineage) || 0) + lw)
    }
  }

  const topLineages = [...lineageWeight.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([name, weight]) => ({ name, weight: Number(weight.toFixed(2)) }))

  return { byKey, bySeat, topLineages, populatedCount: populated.length }
}

function findCrossFrameInvariants(geoMap, helioMap) {
  const map = new Map()
  for (const [key, g] of geoMap.entries()) {
    const h = helioMap.get(key)
    if (h) {
      map.set(key, {
        key,
        planetName: g.planetName,
        seatNumber: g.seatNumber,
        glyphName: g.glyphName,
        lineage: g.lineage,
        geoOrb: g.orb,
        helioOrb: h.orb,
        isPersonal: g.isPersonal,
      })
    }
  }
  return map
}

function findDirectedCourtActivations(
  sourcePlanets,
  targetGlyphPlacements,
  targetCourtBySeat,
  maxOrb = 1.0,
) {
  const hits = []
  const seen = new Set()
  const fastSource = sourcePlanets.filter((p) => PERSONAL_PLANETS.has(p.name))

  for (const planet of fastSource) {
    for (const [seatNumber, courtEntry] of targetCourtBySeat.entries()) {
      const pos = targetGlyphPlacements.get(seatNumber)
      if (!pos) continue
      const hit = conjunction(planet.longitude, pos.longitude)
      if (!hit || hit.orb > maxOrb) continue
      const key = `${planet.name}|${seatNumber}`
      if (seen.has(key)) continue
      seen.add(key)
      hits.push({
        sourcePlanet: planet.name,
        sourceSymbol: planet.symbol || '✦',
        seatNumber,
        glyphName: courtEntry.glyphName,
        glyphFunction: courtEntry.glyphFunction,
        targetCourtPlanet: courtEntry.planetName,
        targetCourtOrb: courtEntry.orb,
        lineage: courtEntry.lineage,
        orb: Number(hit.orb.toFixed(3)),
        tier: hit.tier,
      })
    }
  }

  hits.sort((a, b) => a.orb - b.orb)
  return hits.slice(0, 8)
}

/**
 * Resolves a comparison target chart (Chart B) from either the 40-figure Horizons archive
 * or a custom UTC/ISO birth timestamp using the <1ms offline Keplerian engine.
 */
export function resolveComparisonTarget({
  glyphs,
  mode = 'historical',
  historicalId = null,
  customTimestamp = null,
  customLabel = 'Custom Sky',
  perspective = 'geocentric',
}) {
  if (!glyphs?.length) return null

  if (mode === 'historical' && historicalId) {
    const sky = resolveHistoricalSky(historicalId, glyphs, perspective)
    if (!sky) return null
    return {
      mode: 'historical',
      id: sky.subject.id,
      label: sky.subject.name,
      subtitle: `${sky.subject.lifespan} · ${sky.subject.domain} · Rodden ${sky.subject.roddenRating}`,
      subject: sky.subject,
      source: sky.source,
      glyphPlacements: sky.glyphPlacements,
      majorPlacements: sky.majorPlacements,
      companionGlyphPlacements: sky.companionGlyphPlacements,
      companionMajorPlacements: sky.companionMajorPlacements,
    }
  }

  if (mode === 'custom' && customTimestamp) {
    const parsed = new Date(customTimestamp)
    if (!Number.isFinite(parsed.getTime())) return null
    const iso = parsed.toISOString()
    const companionPersp = perspective === 'heliocentric' ? 'geocentric' : 'heliocentric'
    const primary = computeInstantSky({ glyphs, instant: iso, perspective })
    const companion = computeInstantSky({ glyphs, instant: iso, perspective: companionPersp })
    return {
      mode: 'custom',
      id: `custom:${iso}`,
      label: customLabel || 'Custom Sky',
      subtitle: `${iso.slice(0, 16).replace('T', ' ')} UTC · Offline Multi-Epoch Keplerian`,
      subject: null,
      source: primary.source,
      glyphPlacements: primary.glyphPlacements,
      majorPlacements: primary.majorPlacements,
      companionGlyphPlacements: companion.glyphPlacements,
      companionMajorPlacements: companion.majorPlacements,
    }
  }

  return null
}

/**
 * Computes full side-by-side synastry between Chart A and Chart B in the active reference frame
 * (plus dual-frame Earth + Solar invariant overlap when companion frames are supplied).
 */
export function compareCharts({ glyphs, chartA, chartB, perspective = 'geocentric' }) {
  if (
    !glyphs?.length ||
    !chartA?.glyphPlacements?.size ||
    !chartA?.majorPlacements?.length ||
    !chartB?.glyphPlacements?.size ||
    !chartB?.majorPlacements?.length
  ) {
    return null
  }

  const isHelio = perspective === 'heliocentric'
  const companionPersp = isHelio ? 'geocentric' : 'heliocentric'

  const courtsA = summarizeFrameCourts(
    glyphs,
    chartA.glyphPlacements,
    chartA.majorPlacements,
    perspective,
  )
  const courtsB = summarizeFrameCourts(
    glyphs,
    chartB.glyphPlacements,
    chartB.majorPlacements,
    perspective,
  )

  const compCourtsA =
    chartA.companionGlyphPlacements?.size && chartA.companionMajorPlacements?.length
      ? summarizeFrameCourts(
          glyphs,
          chartA.companionGlyphPlacements,
          chartA.companionMajorPlacements,
          companionPersp,
        )
      : null
  const compCourtsB =
    chartB.companionGlyphPlacements?.size && chartB.companionMajorPlacements?.length
      ? summarizeFrameCourts(
          glyphs,
          chartB.companionGlyphPlacements,
          chartB.companionMajorPlacements,
          companionPersp,
        )
      : null

  // 1. Shared Planetary Courts (same planet + same Codex glyph seat)
  const sharedCourts = []
  for (const [key, entryA] of courtsA.byKey.entries()) {
    const entryB = courtsB.byKey.get(key)
    if (!entryB) continue
    sharedCourts.push({
      planetName: entryA.planetName,
      planetSymbol: entryA.planetSymbol,
      seatNumber: entryA.seatNumber,
      glyphName: entryA.glyphName,
      glyphFunction: entryA.glyphFunction,
      lineage: entryA.lineage,
      orbA: entryA.orb,
      orbB: entryB.orb,
      avgOrb: Number(((entryA.orb + entryB.orb) / 2).toFixed(3)),
      isPersonal: entryA.isPersonal,
      bothExact: entryA.orb <= 1.0 && entryB.orb <= 1.0,
      anyCazimi: entryA.isCazimi || entryB.isCazimi,
    })
  }
  sharedCourts.sort((a, b) => Number(b.isPersonal) - Number(a.isPersonal) || a.avgOrb - b.avgOrb)

  // 2. Shared Cross-Frame Invariants (hold in BOTH Earth & Solar frames for BOTH charts)
  const sharedInvariants = []
  if (compCourtsA && compCourtsB) {
    const geoA = isHelio ? compCourtsA.byKey : courtsA.byKey
    const helA = isHelio ? courtsA.byKey : compCourtsA.byKey
    const geoB = isHelio ? compCourtsB.byKey : courtsB.byKey
    const helB = isHelio ? courtsB.byKey : compCourtsB.byKey
    const invA = findCrossFrameInvariants(geoA, helA)
    const invB = findCrossFrameInvariants(geoB, helB)

    for (const [key, a] of invA.entries()) {
      const b = invB.get(key)
      if (!b) continue
      sharedInvariants.push({
        planetName: a.planetName,
        seatNumber: a.seatNumber,
        glyphName: a.glyphName,
        lineage: a.lineage,
        aGeoOrb: a.geoOrb,
        aHelioOrb: a.helioOrb,
        bGeoOrb: b.geoOrb,
        bHelioOrb: b.helioOrb,
        isPersonal: a.isPersonal,
      })
    }
    sharedInvariants.sort(
      (a, b) =>
        Number(b.isPersonal) - Number(a.isPersonal) ||
        a.aGeoOrb + b.bGeoOrb - (b.aGeoOrb + a.bGeoOrb),
    )
  }

  // 3. Planet-to-Planet Conjunctions (≤3°) and Exact Decagonal Lattice Chords (≤0.25°)
  const planetConjunctions = []
  const planetaryLatticeChords = []
  for (const pA of chartA.majorPlacements) {
    for (const pB of chartB.majorPlacements) {
      const conj = conjunction(pA.longitude, pB.longitude)
      if (conj) {
        planetConjunctions.push({
          planetA: pA.name,
          symbolA: pA.symbol || '✦',
          planetB: pB.name,
          symbolB: pB.symbol || '✦',
          orb: Number(conj.orb.toFixed(3)),
          tier: conj.tier,
          isPersonalPair: PERSONAL_PLANETS.has(pA.name) && PERSONAL_PLANETS.has(pB.name),
          hasPersonal: PERSONAL_PLANETS.has(pA.name) || PERSONAL_PLANETS.has(pB.name),
        })
      }
      const chord = decagonalChord(pA.longitude, pB.longitude)
      if (chord && chord.tier === 'lattice') {
        planetaryLatticeChords.push({
          planetA: pA.name,
          symbolA: pA.symbol || '✦',
          planetB: pB.name,
          symbolB: pB.symbol || '✦',
          aspect: chord.aspect,
          angle: chord.angle,
          orb: Number(chord.orb.toFixed(3)),
          hasPersonal: PERSONAL_PLANETS.has(pA.name) || PERSONAL_PLANETS.has(pB.name),
        })
      }
    }
  }
  planetConjunctions.sort(
    (a, b) => Number(b.isPersonalPair) - Number(a.isPersonalPair) || a.orb - b.orb,
  )
  planetaryLatticeChords.sort(
    (a, b) => Number(b.hasPersonal) - Number(a.hasPersonal) || a.orb - b.orb,
  )

  // 4. Directed Mutual Court Activations (fast planets activating the other chart's active court seats ≤1.0°)
  const aIntoB = findDirectedCourtActivations(
    chartA.majorPlacements,
    chartB.glyphPlacements,
    courtsB.bySeat,
    1.0,
  )
  const bIntoA = findDirectedCourtActivations(
    chartB.majorPlacements,
    chartA.glyphPlacements,
    courtsA.bySeat,
    1.0,
  )

  // 5. Starline Lineage Bridge
  const lineagesA = courtsA.topLineages.map((l) => l.name)
  const lineagesB = courtsB.topLineages.map((l) => l.name)
  const sharedLineages = lineagesA.filter((name) => lineagesB.includes(name))

  const summaryParts = []
  if (sharedInvariants.length)
    summaryParts.push(
      `${sharedInvariants.length} dual-frame invariant${sharedInvariants.length === 1 ? '' : 's'}`,
    )
  if (sharedCourts.length)
    summaryParts.push(`${sharedCourts.length} shared court${sharedCourts.length === 1 ? '' : 's'}`)
  if (planetaryLatticeChords.length)
    summaryParts.push(
      `${planetaryLatticeChords.length} lattice chord${planetaryLatticeChords.length === 1 ? '' : 's'} ≤0.25°`,
    )
  if (planetConjunctions.filter((c) => c.orb <= 1.0).length) {
    const n = planetConjunctions.filter((c) => c.orb <= 1.0).length
    summaryParts.push(`${n} exact planet lock${n === 1 ? '' : 's'} ≤1°`)
  }
  if (sharedLineages.length) summaryParts.push(`${sharedLineages.join(' & ')} bridge`)

  return {
    perspective,
    chartA: { label: chartA.label || 'Chart A', subtitle: chartA.subtitle || '' },
    chartB: { label: chartB.label || 'Chart B', subtitle: chartB.subtitle || '' },
    sharedCourts,
    sharedInvariants,
    planetConjunctions: planetConjunctions.slice(0, 10),
    planetaryLatticeChords: planetaryLatticeChords.slice(0, 10),
    mutualCourtActivations: { aIntoB, bIntoA },
    lineageComparison: {
      lineagesA,
      lineagesB,
      sharedLineages,
    },
    summaryLine: summaryParts.join(' · ') || 'Distinct harmonic architectures',
  }
}
