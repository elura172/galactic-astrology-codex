// Pure-JS Turning-Point Transit Scrubber & Life-Year Timeline engine.
// Evaluates any transit instant (1800–2050+) in <1ms offline against a natal field
// using `computeMajorPlanets`, `crossChartActivations`, and calibrated
// `composeActivationTransmission` (prioritizing planetary lattice chords and
// outer-planet double-activations).

import { GROUPS } from './codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from './chart.js'
import { computeMajorPlanets } from './instant-ephemeris.js'
import { crossChartActivations, planetaryCourts } from './reading.js'
import { composeActivationTransmission } from './synthesis.js'
import { ALL_TURNING_POINTS, OUTER_PLANETS, SLOW_PLANETS } from './transit-backtest.js'

function deriveNatalCourtSeats(glyphs, natalPlacements, natalPlanets, perspective) {
  const majorBodies = perspective === 'heliocentric' ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const courts = planetaryCourts(glyphs, natalPlacements, natalPlanets, majorBodies)
  const seats = new Set()
  for (const court of courts) {
    for (const contact of court.contacts) {
      seats.add(contact.glyph.number)
    }
  }
  return seats
}

function scoreActivations(activations) {
  const outerGlyphHits = activations.glyphContacts.filter((c) => OUTER_PLANETS.has(c.live.name))
  const slowGlyphHits = activations.glyphContacts.filter((c) => SLOW_PLANETS.has(c.live.name))
  const latticeChords = activations.planetaryChords.filter((c) => c.tier === 'lattice')
  const outerLatticeChords = latticeChords.filter(
    (c) => OUTER_PLANETS.has(c.live.name) || OUTER_PLANETS.has(c.natal.name),
  )
  const exactOuterGlyphHits = outerGlyphHits.filter((c) => c.tier === 'exact')

  // Calibrated signal score reflecting our turning-point transit backtest findings:
  // outer-planet lattice chords + outer-planet exact glyph hits carry strongest turning-point signal.
  const intensity = Number(
    (
      outerLatticeChords.length * 3.0 +
      (latticeChords.length - outerLatticeChords.length) * 1.4 +
      exactOuterGlyphHits.length * 2.5 +
      (outerGlyphHits.length - exactOuterGlyphHits.length) * 0.9 +
      Math.min(3, slowGlyphHits.length - outerGlyphHits.length) * 0.4
    ).toFixed(2),
  )

  let headline = 'Quiet weather'
  if (outerLatticeChords.length) {
    const top = outerLatticeChords[0]
    headline = `${top.live.name} ${top.aspect} Natal ${top.natal.name} (${top.orb.toFixed(2)}°)`
  } else if (exactOuterGlyphHits.length) {
    const top = exactOuterGlyphHits[0]
    headline = `${top.live.name} ☌ #${top.natal.glyph.number} ${top.natal.glyph.name} (${top.orb.toFixed(2)}°)`
  } else if (latticeChords.length) {
    const top = latticeChords[0]
    headline = `${top.live.name} ${top.aspect} Natal ${top.natal.name} (${top.orb.toFixed(2)}°)`
  } else if (outerGlyphHits.length) {
    const top = outerGlyphHits[0]
    headline = `${top.live.name} ☌ #${top.natal.glyph.number} ${top.natal.glyph.name} (${top.orb.toFixed(2)}°)`
  }

  return {
    intensity,
    outerGlyphCount: outerGlyphHits.length,
    exactOuterGlyphCount: exactOuterGlyphHits.length,
    latticeCount: latticeChords.length,
    outerLatticeCount: outerLatticeChords.length,
    headline,
    outerGlyphHits,
    latticeChords,
  }
}

/**
 * Evaluates a single transit instant against a natal chart offline in <1ms.
 */
export function evaluateTransitMoment({
  glyphs,
  natalPlacements,
  natalPlanets,
  transitInstant,
  perspective = 'geocentric',
}) {
  const date = new Date(transitInstant)
  const iso = Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString()
  const transitPlanets = computeMajorPlanets(iso, perspective)
  const activations = crossChartActivations(glyphs, natalPlacements, natalPlanets, transitPlanets)
  const natalCourtSeats = deriveNatalCourtSeats(glyphs, natalPlacements, natalPlanets, perspective)
  const transmission = composeActivationTransmission(activations, 5, { natalCourtSeats })
  const summary = scoreActivations(activations)

  const decoratedGlyphHits = activations.glyphContacts.slice(0, 14).map((hit) => {
    const grp = GROUPS[hit.natal.glyph.groupIndex]
    return {
      ...hit,
      isOuter: OUTER_PLANETS.has(hit.live.name),
      lineage: grp?.lineage || 'Galactic Core',
      gate: grp?.gate || '',
    }
  })

  return {
    instant: iso,
    perspective,
    transitPlanets,
    activations,
    transmission,
    summary,
    topGlyphHits: decoratedGlyphHits,
    topChords: activations.planetaryChords.slice(0, 10).map((chord) => ({
      ...chord,
      isOuter: OUTER_PLANETS.has(chord.live.name) || OUTER_PLANETS.has(chord.natal.name),
    })),
  }
}

/**
 * Scans an 85-year life timeline (birthday-to-birthday) in ~4ms offline,
 * returning yearly activation intensities and the top turning-point peak years.
 */
export function scanLifeYearTimeline({
  glyphs,
  natalPlacements,
  natalPlanets,
  birthIso,
  perspective = 'geocentric',
  startAge = 0,
  endAge = 84,
}) {
  const birth = new Date(birthIso)
  if (!Number.isFinite(birth.getTime()) || !natalPlacements?.size || !natalPlanets?.length) {
    return { years: [], peakYears: [], maxIntensity: 0 }
  }

  const birthYear = birth.getUTCFullYear()
  const birthMonth = birth.getUTCMonth()
  const birthDay = birth.getUTCDate()
  const years = []
  let maxIntensity = 0

  for (let age = startAge; age <= endAge; age += 1) {
    const sampleDate = new Date(Date.UTC(birthYear + age, birthMonth, birthDay, 12, 0, 0))
    const iso = sampleDate.toISOString()
    const transitPlanets = computeMajorPlanets(iso, perspective)
    const activations = crossChartActivations(glyphs, natalPlacements, natalPlanets, transitPlanets)
    const summary = scoreActivations(activations)
    if (summary.intensity > maxIntensity) maxIntensity = summary.intensity

    years.push({
      age,
      year: birthYear + age,
      date: iso.slice(0, 10),
      iso,
      intensity: summary.intensity,
      outerGlyphCount: summary.outerGlyphCount,
      exactOuterGlyphCount: summary.exactOuterGlyphCount,
      latticeCount: summary.latticeCount,
      outerLatticeCount: summary.outerLatticeCount,
      headline: summary.headline,
    })
  }

  // Pick top 6 non-adjacent adult peak years (age >= 12) for one-click jumping
  const sortedPeaks = [...years]
    .filter((y) => y.age >= 12 && y.intensity > 0)
    .sort((a, b) => b.intensity - a.intensity || a.age - b.age)

  const peakYears = []
  for (const candidate of sortedPeaks) {
    if (peakYears.every((p) => Math.abs(p.age - candidate.age) >= 3)) {
      peakYears.push(candidate)
    }
    if (peakYears.length >= 6) break
  }
  peakYears.sort((a, b) => a.age - b.age)

  return { years, peakYears, maxIntensity }
}

/**
 * Returns documented historical turning points for a showcase figure (if available).
 */
export function turningPointsForSubject(subjectId) {
  if (!subjectId) return []
  return ALL_TURNING_POINTS.filter((tp) => tp.subjectId === subjectId)
}
