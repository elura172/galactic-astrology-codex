// Namesake Historical Glyph Dogfooding Audit.
// Tests self-resonance (whether historical figures who have a namesake glyph in
// the Codex activate their own asteroid) and cross-resonance across the 20
// Horizons-verified historical charts (1749–1947).
//
// Astronomical boundary note: NASA/JPL Horizons enforces a hard small-body
// integration floor at A.D. 1599-DEC-10 23:58:09 UT, so pre-1600 figures such
// as Leonardo da Vinci (born 1452-04-24 proleptic Gregorian / April 15 Julian)
// have verified Horizons planetary positions via our barycenter fallback, but
// cannot be verified against Horizons small-body ephemerides.

import { ALL_HISTORICAL_COHORTS } from './backtest-cohort.js'
import { resolveHistoricalSky } from './historical-skies.js'
import { DECAGONAL_NODES, chartAngles } from './chart.js'
import { conjunction, decagonalChord } from './astrology.js'

export const HORIZONS_SMALL_BODY_MIN_ISO = '1599-12-11T00:00:00.000Z'

export const NAMESAKE_GLYPHS = [
  {
    command: '238;',
    name: 'Hypatia',
    seats: [2, 67],
    selfId: null,
    historicalEra: 'c. 355–415 CE',
  },
  {
    command: '6143;',
    name: 'Pythagoras',
    seats: [12],
    selfId: null,
    historicalEra: 'c. 570–495 BCE',
  },
  { command: '2244;', name: 'Tesla', seats: [13, 68], selfId: 'tesla', historicalEra: '1856–1943' },
  { command: '3047;', name: 'Goethe', seats: [14], selfId: 'goethe', historicalEra: '1749–1832' },
  { command: '3784;', name: 'Chopin', seats: [15], selfId: 'chopin', historicalEra: '1810–1849' },
  { command: '80;', name: 'Sappho', seats: [48], selfId: null, historicalEra: 'c. 630–570 BCE' },
  {
    command: '3000;',
    name: 'Leonardo',
    seats: [66],
    selfId: null,
    historicalEra: '1452–1519 (pre-1600 Horizons small-body floor)',
  },
]

function collectHitsForSeat({
  sky,
  seatNumber,
  perspective,
  maxOrb = 3.0,
  includeLatticeChords = false,
}) {
  const seatPos = sky.glyphPlacements.get(seatNumber)
  if (!seatPos) return { longitude: null, hits: [] }

  const hits = []
  for (const planet of sky.majorPlacements) {
    const conj = conjunction(seatPos.longitude, planet.longitude)
    if (conj && conj.orb <= maxOrb) {
      hits.push({
        kind: 'planet',
        aspect: 'Conjunction',
        target: planet.name,
        orb: Number(conj.orb.toFixed(3)),
        tier: conj.tier,
      })
    }
    if (includeLatticeChords) {
      const chord = decagonalChord(seatPos.longitude, planet.longitude)
      if (chord && chord.tier === 'lattice') {
        hits.push({
          kind: 'chord',
          aspect: chord.aspect,
          target: planet.name,
          orb: Number(chord.orb.toFixed(3)),
          tier: chord.tier,
        })
      }
    }
  }

  if (perspective === 'geocentric' && sky.subject) {
    const angles = chartAngles(
      new Date(sky.subject.timestamp),
      sky.subject.latitude,
      sky.subject.longitude,
    )
    for (const [label, lon] of [
      ['ASC', angles.ascendant],
      ['MC', angles.midheaven],
      ['DSC', angles.descendant],
      ['IC', angles.imumCoeli],
    ]) {
      if (lon == null) continue
      const conj = conjunction(seatPos.longitude, lon)
      if (conj && conj.orb <= maxOrb) {
        hits.push({
          kind: 'angle',
          aspect: 'Conjunction',
          target: label,
          orb: Number(conj.orb.toFixed(3)),
          tier: conj.tier,
        })
      }
    }
  }

  for (const node of DECAGONAL_NODES) {
    const conj = conjunction(seatPos.longitude, node.angle)
    if (conj && conj.orb <= maxOrb) {
      hits.push({
        kind: 'node',
        aspect: 'Conjunction',
        target: node.lineage,
        orb: Number(conj.orb.toFixed(3)),
        tier: conj.tier,
      })
    }
  }

  hits.sort((a, b) => a.orb - b.orb)
  return { longitude: seatPos.longitude, hits }
}

/**
 * Evaluates self-resonance for post-1600 namesake figures (Tesla, Goethe, Chopin)
 * and cross-resonance for all 7 historical-person glyphs across the verified cohort.
 */
export function auditNamesakeResonances(
  glyphs,
  cohort = ALL_HISTORICAL_COHORTS,
  { maxCrossOrb = 2.5 } = {},
) {
  const selfResonance = NAMESAKE_GLYPHS.filter((ng) => ng.selfId).map((ng) => {
    const frames = {}
    for (const perspective of ['geocentric', 'heliocentric']) {
      const sky = resolveHistoricalSky(ng.selfId, glyphs, perspective)
      frames[perspective] = sky
        ? collectHitsForSeat({
            sky,
            seatNumber: ng.seats[0],
            perspective,
            maxOrb: 3.0,
            includeLatticeChords: true,
          })
        : { longitude: null, hits: [] }
    }
    const totalHits = frames.geocentric.hits.length + frames.heliocentric.hits.length
    return {
      ...ng,
      frames,
      totalHits,
      activated: totalHits > 0,
    }
  })

  const crossResonance = NAMESAKE_GLYPHS.map((ng) => {
    const matches = []
    for (const subject of cohort) {
      for (const perspective of ['geocentric', 'heliocentric']) {
        const sky = resolveHistoricalSky(subject.id, glyphs, perspective)
        if (!sky) continue
        const { hits } = collectHitsForSeat({
          sky,
          seatNumber: ng.seats[0],
          perspective,
          maxOrb: maxCrossOrb,
          includeLatticeChords: false,
        })
        for (const hit of hits) {
          if (hit.kind === 'node') continue
          matches.push({
            subjectId: subject.id,
            subjectName: subject.name,
            domain: subject.domain,
            perspective,
            ...hit,
          })
        }
      }
    }
    matches.sort((a, b) => a.orb - b.orb)
    return { ...ng, matches }
  })

  return {
    horizonsSmallBodyMinIso: HORIZONS_SMALL_BODY_MIN_ISO,
    cohortSize: cohort.length,
    selfResonance,
    crossResonance,
  }
}
