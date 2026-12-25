// "Who Shares Your Sky?" — Offline Historical Resonance Matcher (<5ms across all 40 figures).
// Compares any natal or live sky against the 40 NASA/JPL Horizons historical charts in
// `src/historical-skies.js` using four transparent, anti-noise astronomical channels:
//   1. Shared Planetary Courts (same planet hosting the exact same Codex glyph seat,
//      weighted by planet speed so personal planets outrank slow generational pairings).
//   2. Shared Cross-Frame Invariants (same planet-glyph lock holding in BOTH Earth & Solar frames).
//   3. Exact Personal-Planet Synastry Locks (≤1.0° conjunctions between fast personal planets
//      and a historical figure's planets or exact court glyphs).
//   4. Shared Dominant Starline Lineages (top-2 court-weighted lineage overlap).

import { GROUPS } from './codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from './chart.js'
import { conjunction } from './astrology.js'
import { planetaryCourts, populatedCourts } from './reading.js'
import { ALL_HISTORICAL_COHORTS } from './backtest-cohort.js'
import { resolveHistoricalSky } from './historical-skies.js'

const PERSONAL_PLANETS = new Set(['Sun', 'Moon', 'Earth', 'Mercury', 'Venus', 'Mars'])
const SOCIAL_PLANETS = new Set(['Jupiter', 'Saturn'])

function planetSpeedWeight(name) {
  if (PERSONAL_PLANETS.has(name)) return 3.0
  if (SOCIAL_PLANETS.has(name)) return 1.6
  return 0.55 // Uranus, Neptune, Pluto move slowly — down-weight generational echoes
}

function buildCourtMap(glyphs, glyphPlacements, majorPlacements, perspective) {
  const majorBodies = perspective === 'heliocentric' ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const populated = populatedCourts(
    planetaryCourts(glyphs, glyphPlacements, majorPlacements, majorBodies),
  )
  const byKey = new Map()
  const lineageWeight = new Map()

  for (const court of populated) {
    const planetName = court.planet?.name
    if (!planetName) continue
    const pWeight = planetSpeedWeight(planetName)

    for (const contact of court.contacts) {
      const seatNumber = contact.glyph.number
      const key = `${planetName}|${seatNumber}`
      const lineage = GROUPS[contact.glyph.groupIndex]?.lineage || 'Galactic Core'
      const orb = Number(contact.orb)
      const isCazimi = planetName === 'Sun' && orb <= 0.2833

      if (!byKey.has(key) || orb < byKey.get(key).orb) {
        byKey.set(key, {
          key,
          planetName,
          seatNumber,
          glyphName: contact.glyph.name,
          glyphFunction: contact.glyph.function,
          lineage,
          orb: Number(orb.toFixed(3)),
          tier: contact.tier,
          isCazimi,
          isPersonal: PERSONAL_PLANETS.has(planetName),
        })
      }

      const lw = pWeight * (1 / (0.25 + orb))
      lineageWeight.set(lineage, (lineageWeight.get(lineage) || 0) + lw)
    }
  }

  const topLineages = [...lineageWeight.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 2)
    .map(([name]) => name)

  return { byKey, topLineages }
}

function extractChartProfile({
  glyphs,
  geoGlyphPlacements,
  geoMajorPlacements,
  helioGlyphPlacements,
  helioMajorPlacements,
}) {
  const geo =
    geoGlyphPlacements?.size && geoMajorPlacements?.length
      ? buildCourtMap(glyphs, geoGlyphPlacements, geoMajorPlacements, 'geocentric')
      : { byKey: new Map(), topLineages: [] }
  const helio =
    helioGlyphPlacements?.size && helioMajorPlacements?.length
      ? buildCourtMap(glyphs, helioGlyphPlacements, helioMajorPlacements, 'heliocentric')
      : { byKey: new Map(), topLineages: [] }

  const invariants = new Map()
  for (const [key, gEntry] of geo.byKey.entries()) {
    const hEntry = helio.byKey.get(key)
    if (hEntry) {
      invariants.set(key, {
        key,
        planetName: gEntry.planetName,
        seatNumber: gEntry.seatNumber,
        glyphName: gEntry.glyphName,
        lineage: gEntry.lineage,
        geoOrb: gEntry.orb,
        helioOrb: hEntry.orb,
        isPersonal: gEntry.isPersonal,
      })
    }
  }

  return {
    geo,
    helio,
    invariants,
    geoPlanets: geoMajorPlacements || [],
    helioPlanets: helioMajorPlacements || [],
  }
}

const historicalProfileCache = new WeakMap()

function getHistoricalProfiles(glyphs) {
  if (historicalProfileCache.has(glyphs)) return historicalProfileCache.get(glyphs)
  const profiles = ALL_HISTORICAL_COHORTS.map((subject) => {
    const geoSky = resolveHistoricalSky(subject.id, glyphs, 'geocentric')
    if (!geoSky) return null
    const profile = extractChartProfile({
      glyphs,
      geoGlyphPlacements: geoSky.glyphPlacements,
      geoMajorPlacements: geoSky.majorPlacements,
      helioGlyphPlacements: geoSky.companionGlyphPlacements,
      helioMajorPlacements: geoSky.companionMajorPlacements,
    })
    return { subject, profile, geoSky }
  }).filter(Boolean)

  historicalProfileCache.set(glyphs, profiles)
  return profiles
}

function computeSynastryLocks(userPlanets, histPlanets, histGlyphPlacements, histCourtByKey) {
  const locks = []
  const userPersonal = userPlanets.filter((p) => PERSONAL_PLANETS.has(p.name))
  const seen = new Set()

  // 1. Personal planet conjunct historical planet (exact ≤1.0°)
  for (const uPlanet of userPersonal) {
    for (const hPlanet of histPlanets) {
      const hit = conjunction(uPlanet.longitude, hPlanet.longitude)
      if (!hit || hit.orb > 1.0) continue
      const key = `planet|${uPlanet.name}|${hPlanet.name}`
      if (seen.has(key)) continue
      seen.add(key)
      const bothPersonal = PERSONAL_PLANETS.has(hPlanet.name)
      locks.push({
        kind: 'planet',
        userPlanet: uPlanet.name,
        historicalBody: hPlanet.name,
        orb: Number(hit.orb.toFixed(3)),
        bothPersonal,
        detail: `${uPlanet.name} ☌ ${hPlanet.name} (${hit.orb.toFixed(2)}°)`,
      })
    }
  }

  // 2. Personal planet directly activating an exact historical court glyph (≤0.5°)
  if (histGlyphPlacements?.size && histCourtByKey?.size) {
    const exactHistSeats = new Map()
    for (const entry of histCourtByKey.values()) {
      if (entry.orb <= 1.0 && !exactHistSeats.has(entry.seatNumber)) {
        exactHistSeats.set(entry.seatNumber, entry)
      }
    }
    for (const uPlanet of userPersonal) {
      for (const [seatNumber, entry] of exactHistSeats.entries()) {
        const pos = histGlyphPlacements.get(seatNumber)
        if (!pos) continue
        const hit = conjunction(uPlanet.longitude, pos.longitude)
        if (!hit || hit.orb > 0.5) continue
        const key = `glyph|${uPlanet.name}|${seatNumber}`
        if (seen.has(key)) continue
        seen.add(key)
        locks.push({
          kind: 'court-glyph',
          userPlanet: uPlanet.name,
          historicalBody: entry.glyphName,
          seatNumber,
          historicalHost: entry.planetName,
          orb: Number(hit.orb.toFixed(3)),
          bothPersonal: entry.isPersonal,
          detail: `${uPlanet.name} ☌ ${entry.glyphName}–${entry.planetName} seat (${hit.orb.toFixed(2)}°)`,
        })
      }
    }
  }

  locks.sort((a, b) => a.orb - b.orb)
  return locks.slice(0, 4)
}

function buildSummaryLine({ sharedCourts, sharedInvariants, synastryLocks, sharedLineages }) {
  const parts = []
  if (sharedInvariants.length) {
    const top = sharedInvariants[0]
    parts.push(`Dual-frame invariant ${top.glyphName} ☌ ${top.planetName}`)
  } else if (sharedCourts.length) {
    const top = sharedCourts[0]
    parts.push(
      `Shared ${top.planetName} ☌ ${top.glyphName} court (${top.userOrb.toFixed(2)}° / ${top.historicalOrb.toFixed(2)}°)`,
    )
  }
  if (synastryLocks.length) {
    parts.push(synastryLocks[0].detail)
  }
  if (sharedLineages.length) {
    parts.push(`${sharedLineages.join(' & ')} lineage alignment`)
  }
  return parts.join(' · ') || 'Subtle harmonic lineage resonance'
}

/**
 * Matches a chart (primary + optional companion frame) against all 40 verified
 * NASA/JPL Horizons historical charts and returns the Top N closest resonances.
 */
export function matchHistoricalResonances({
  glyphs,
  glyphPlacements,
  majorPlacements,
  companionGlyphPlacements = null,
  companionMajorPlacements = null,
  perspective = 'geocentric',
  excludeSubjectId = null,
  topN = 3,
}) {
  if (!glyphs?.length || !glyphPlacements?.size || !majorPlacements?.length) {
    return { perspective, evaluatedCount: 0, matches: [] }
  }

  const isHelio = perspective === 'heliocentric'
  const userProfile = extractChartProfile({
    glyphs,
    geoGlyphPlacements: isHelio ? companionGlyphPlacements : glyphPlacements,
    geoMajorPlacements: isHelio ? companionMajorPlacements : majorPlacements,
    helioGlyphPlacements: isHelio ? glyphPlacements : companionGlyphPlacements,
    helioMajorPlacements: isHelio ? majorPlacements : companionMajorPlacements,
  })

  const activeFrameKey = isHelio ? 'helio' : 'geo'
  const userCourts = userProfile[activeFrameKey].byKey
  const userTopLineages = userProfile[activeFrameKey].topLineages
  const userPlanets = isHelio ? userProfile.helioPlanets : userProfile.geoPlanets

  const candidates = getHistoricalProfiles(glyphs)
  const scored = []

  for (const item of candidates) {
    if (excludeSubjectId && item.subject.id === excludeSubjectId) continue

    const histCourts = item.profile[activeFrameKey].byKey
    const histTopLineages = item.profile[activeFrameKey].topLineages
    const histPlanets = isHelio ? item.profile.helioPlanets : item.profile.geoPlanets
    const histGlyphPlacements = isHelio
      ? item.geoSky.companionGlyphPlacements
      : item.geoSky.glyphPlacements

    // 1. Shared Planetary Courts (active frame)
    const sharedCourts = []
    let courtScore = 0
    for (const [key, uEntry] of userCourts.entries()) {
      const hEntry = histCourts.get(key)
      if (!hEntry) continue
      const avgOrb = (uEntry.orb + hEntry.orb) / 2
      const pWeight = planetSpeedWeight(uEntry.planetName)
      const bothExact = uEntry.orb <= 1.0 && hEntry.orb <= 1.0
      const anyCazimi = uEntry.isCazimi || hEntry.isCazimi
      const contrib =
        pWeight *
        (1.2 + Math.max(0, 3.0 - avgOrb) * 0.65) *
        (bothExact ? 1.45 : 1.0) *
        (anyCazimi ? 1.3 : 1.0)
      courtScore += contrib
      sharedCourts.push({
        planetName: uEntry.planetName,
        seatNumber: uEntry.seatNumber,
        glyphName: uEntry.glyphName,
        lineage: uEntry.lineage,
        userOrb: uEntry.orb,
        historicalOrb: hEntry.orb,
        avgOrb: Number(avgOrb.toFixed(3)),
        isPersonal: uEntry.isPersonal,
        bothExact,
        frame: perspective,
      })
    }
    sharedCourts.sort((a, b) => Number(b.isPersonal) - Number(a.isPersonal) || a.avgOrb - b.avgOrb)

    // 2. Shared Cross-Frame Invariants (hold in BOTH Geo & Helio for both charts)
    const sharedInvariants = []
    let invariantScore = 0
    for (const [key, uInv] of userProfile.invariants.entries()) {
      const hInv = item.profile.invariants.get(key)
      if (!hInv) continue
      invariantScore += planetSpeedWeight(uInv.planetName) * 2.2
      sharedInvariants.push({
        planetName: uInv.planetName,
        seatNumber: uInv.seatNumber,
        glyphName: uInv.glyphName,
        lineage: uInv.lineage,
        isPersonal: uInv.isPersonal,
      })
    }

    // 3. Exact Personal-Planet Synastry Locks (≤1.0° planet or ≤0.5° court glyph)
    const synastryLocks = computeSynastryLocks(
      userPlanets,
      histPlanets,
      histGlyphPlacements,
      histCourts,
    )
    let synastryScore = 0
    for (const lock of synastryLocks.slice(0, 3)) {
      const base = lock.kind === 'planet' ? (lock.bothPersonal ? 2.4 : 1.5) : 1.9
      synastryScore += base * Math.max(0.25, 1.05 - lock.orb)
    }

    // 4. Shared Dominant Starline Architecture (top-2 court-weighted lineages)
    const sharedLineages = userTopLineages.filter((l) => histTopLineages.includes(l))
    let lineageScore = 0
    if (sharedLineages.length) {
      const samePrimary = userTopLineages[0] && userTopLineages[0] === histTopLineages[0]
      lineageScore = samePrimary ? 1.8 : sharedLineages.length * 0.85
    }

    const totalScore = Number(
      (courtScore + invariantScore + synastryScore + lineageScore).toFixed(2),
    )
    if (totalScore <= 0) continue

    scored.push({
      subject: item.subject,
      score: totalScore,
      breakdown: {
        courts: Number(courtScore.toFixed(2)),
        invariants: Number(invariantScore.toFixed(2)),
        synastry: Number(synastryScore.toFixed(2)),
        lineage: Number(lineageScore.toFixed(2)),
      },
      sharedCourts: sharedCourts.slice(0, 5),
      sharedInvariants: sharedInvariants.slice(0, 4),
      synastryLocks,
      sharedLineages,
      summaryLine: buildSummaryLine({
        sharedCourts,
        sharedInvariants,
        synastryLocks,
        sharedLineages,
      }),
    })
  }

  scored.sort((a, b) => b.score - a.score || a.subject.name.localeCompare(b.subject.name))

  return {
    perspective,
    evaluatedCount: candidates.length - (excludeSubjectId ? 1 : 0),
    matches: scored.slice(0, Math.max(1, topN)),
  }
}
