// Unmanifested Gifts & Dual-Frame Tension Analyzer for the Galactic Astrology Codex.
// Contrasts the Geocentric (Earth Vessel) and Heliocentric (Solar Root) skies to reveal:
//   1. Manifested Cross-Frame Anchors (unique planet+body locks present in both frames)
//   2. Solar-Only Root Gifts (exact <=1° Solar court voices absent from the Earth wheel)
//   3. Earth-Only Vessel Gifts (exact <=1° Earth court voices dissolving in the Solar wheel)
//   4. Unscripted Spaciousness (silent planetary courts & quiet decagonal gates)
//
// All <=1.0° exact thresholds are evaluated on unrounded raw orbs before display rounding,
// and Seam Voices (bodies holding 2 Codex seats) are deduplicated by physical body.

import { GROUPS } from './codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from './chart.js'
import { planetaryCourts, populatedCourts } from './reading.js'

function glyphBodyKey(glyph) {
  return glyph?.catalogueId?.horizonsCommand || `name:${glyph?.name || glyph?.number}`
}

function glyphLineage(glyph) {
  const g = GROUPS[glyph?.groupIndex]
  return g?.lineage || g?.name || ''
}

function flattenUniqueFrameContacts(populated) {
  const byPlanetBody = new Map()
  for (const court of populated) {
    const planetName = court.body?.name || court.planet?.name
    if (!planetName) continue
    const symbol = court.body?.symbol || court.planet?.symbol || '✦'

    for (const contact of court.contacts || []) {
      const glyph = contact.glyph
      if (!glyph) continue
      const bodyKey = glyphBodyKey(glyph)
      const key = `${planetName}|${bodyKey}`
      const seatNum = glyph.number
      const lineage = glyphLineage(glyph)
      const existing = byPlanetBody.get(key)

      if (!existing) {
        byPlanetBody.set(key, {
          key,
          bodyKey,
          planet: planetName,
          symbol,
          glyph: glyph.name,
          seat: seatNum,
          seats: [seatNum],
          isSeam: Boolean(glyph.seam),
          lineage,
          office: glyph.function || '',
          mirror: glyph.mirror || '',
          rawOrb: contact.orb,
          orb: Number(contact.orb.toFixed(3)),
          tier: contact.tier,
        })
      } else {
        if (!existing.seats.includes(seatNum)) existing.seats.push(seatNum)
        if (contact.orb < existing.rawOrb) {
          existing.rawOrb = contact.orb
          existing.orb = Number(contact.orb.toFixed(3))
          existing.tier = contact.tier
        }
        existing.isSeam = existing.isSeam || existing.seats.length > 1
      }
    }
  }

  const list = [...byPlanetBody.values()]
  for (const item of list) {
    item.seats.sort((a, b) => a - b)
    item.seat = item.seats[0]
  }
  list.sort((a, b) => a.rawOrb - b.rawOrb)
  return list
}

function selectFrameOnlyGifts(frameContacts, invariantKeys, oppositeBodyKeys, oppositePlanetByBody, limit = 6) {
  const divergent = frameContacts.filter(c => !invariantKeys.has(c.key))
  const exactOnly = divergent.filter(c => c.rawOrb <= 1.0 && c.tier === 'exact')
  const isWorkingFallback = exactOnly.length === 0
  const pool = isWorkingFallback
    ? divergent.filter(c => c.rawOrb <= 2.0)
    : exactOnly

  const mapped = pool.map(c => {
    const absentFromOppositeFrame = !oppositeBodyKeys.has(c.bodyKey)
    const oppositePlanets = oppositePlanetByBody.get(c.bodyKey) || []
    return {
      ...c,
      absentFromOppositeFrame,
      oppositePlanets,
      isWorkingFallback,
    }
  })

  // Prioritize gifts completely silent in the opposite frame, then tightest unrounded orb
  mapped.sort((a, b) => {
    if (a.absentFromOppositeFrame !== b.absentFromOppositeFrame) {
      return Number(b.absentFromOppositeFrame) - Number(a.absentFromOppositeFrame)
    }
    return a.rawOrb - b.rawOrb
  })

  return {
    items: mapped.slice(0, limit),
    totalExactCount: exactOnly.length,
    completelyAbsentCount: exactOnly.filter(c => !oppositeBodyKeys.has(c.bodyKey)).length,
    isWorkingFallback,
  }
}

/**
 * Analyzes frame-divergent / unmanifested gifts and unscripted quiet spaces across
 * a chart's Geocentric (Earth Vessel) and Heliocentric (Solar Root) frames.
 *
 * @param {{
 *   glyphs?: any[],
 *   earthPlacements?: Map<any, any>,
 *   earthMajors?: any[],
 *   solarPlacements?: Map<any, any>,
 *   solarMajors?: any[],
 *   silentCourts?: any[],
 *   silentGates?: any[],
 *   activePerspective?: string,
 * }} [options]
 */
export function analyzeUnmanifestedGifts({
  glyphs,
  earthPlacements,
  earthMajors,
  solarPlacements,
  solarMajors,
  silentCourts = [],
  silentGates = [],
  activePerspective = 'geocentric',
} = {}) {
  if (!glyphs?.length || !earthPlacements?.size || !earthMajors?.length || !solarPlacements?.size || !solarMajors?.length) {
    return null
  }

  const earthPopulated = populatedCourts(planetaryCourts(glyphs, earthPlacements, earthMajors, MAJOR_BODIES))
  const solarPopulated = populatedCourts(planetaryCourts(glyphs, solarPlacements, solarMajors, HELIOCENTRIC_MAJOR_BODIES))

  const earthContacts = flattenUniqueFrameContacts(earthPopulated)
  const solarContacts = flattenUniqueFrameContacts(solarPopulated)

  const earthByKey = new Map()
  const earthActiveBodies = new Set()
  const earthPlanetsByBody = new Map()
  for (const c of earthContacts) {
    earthByKey.set(c.key, c)
    earthActiveBodies.add(c.bodyKey)
    if (!earthPlanetsByBody.has(c.bodyKey)) earthPlanetsByBody.set(c.bodyKey, [])
    if (!earthPlanetsByBody.get(c.bodyKey).includes(c.planet)) {
      earthPlanetsByBody.get(c.bodyKey).push(c.planet)
    }
  }

  const solarActiveBodies = new Set()
  const solarPlanetsByBody = new Map()
  for (const c of solarContacts) {
    solarActiveBodies.add(c.bodyKey)
    if (!solarPlanetsByBody.has(c.bodyKey)) solarPlanetsByBody.set(c.bodyKey, [])
    if (!solarPlanetsByBody.get(c.bodyKey).includes(c.planet)) {
      solarPlanetsByBody.get(c.bodyKey).push(c.planet)
    }
  }

  const crossFrameAnchors = []
  const invariantKeys = new Set()
  for (const s of solarContacts) {
    const e = earthByKey.get(s.key)
    if (e && !invariantKeys.has(s.key)) {
      invariantKeys.add(s.key)
      const rawAvgOrb = (e.rawOrb + s.rawOrb) / 2
      crossFrameAnchors.push({
        key: e.key,
        bodyKey: e.bodyKey,
        planet: e.planet,
        symbol: e.symbol,
        glyph: e.glyph,
        seat: e.seat,
        seats: e.seats,
        isSeam: e.isSeam,
        lineage: e.lineage,
        office: e.office,
        earthOrb: e.orb,
        solarOrb: s.orb,
        rawAvgOrb,
        avgOrb: Number(rawAvgOrb.toFixed(3)),
      })
    }
  }
  crossFrameAnchors.sort((a, b) => a.rawAvgOrb - b.rawAvgOrb)

  const solarOnly = selectFrameOnlyGifts(solarContacts, invariantKeys, earthActiveBodies, earthPlanetsByBody, 6)
  const earthOnly = selectFrameOnlyGifts(earthContacts, invariantKeys, solarActiveBodies, solarPlanetsByBody, 6)

  const silentPlanets = (silentCourts || [])
    .map(c => ({
      name: c.body?.name || c.planet?.name || '',
      symbol: c.body?.symbol || c.planet?.symbol || '✦',
      command: c.body?.command || c.planet?.command || '',
    }))
    .filter(p => p.name)

  const quietGates = (silentGates || [])
    .map(g => ({
      gate: g.gate,
      name: g.name,
      phase: g.phase || '',
      lineage: g.lineage || '',
    }))
    .filter(g => g.name)

  const anchorCount = crossFrameAnchors.length
  let frameProfile
  if (anchorCount === 0) {
    frameProfile = {
      mode: 'pure-divergence',
      label: 'Pure Frame Divergence',
      summary: `Zero shared Earth/Solar courts — ${earthOnly.totalExactCount} exact Earth Vessel voices and ${solarOnly.totalExactCount} exact Solar Root voices operate as distinct layers.`,
    }
  } else if (anchorCount <= 2) {
    frameProfile = {
      mode: 'high-tension',
      label: 'Creative Frame Tension',
      summary: `${anchorCount} dual-frame anchor${anchorCount === 1 ? '' : 's'} bridged by ${solarOnly.totalExactCount} Solar-only and ${earthOnly.totalExactCount} Earth-only exact gifts.`,
    }
  } else {
    frameProfile = {
      mode: 'dual-locked',
      label: 'Deep Dual-Frame Lock',
      summary: `${anchorCount} planetary courts lock across both Earth and Solar skies, framed by ${solarOnly.totalExactCount} Solar-only and ${earthOnly.totalExactCount} Earth-only exact voices.`,
    }
  }

  return {
    activePerspective,
    frameProfile,
    crossFrameAnchors,
    solarOnlyGifts: solarOnly.items,
    earthOnlyGifts: earthOnly.items,
    counts: {
      anchors: anchorCount,
      solarOnlyExact: solarOnly.totalExactCount,
      solarOnlySilentInEarth: solarOnly.completelyAbsentCount,
      earthOnlyExact: earthOnly.totalExactCount,
      earthOnlySilentInSolar: earthOnly.completelyAbsentCount,
      silentPlanets: silentPlanets.length,
      quietGates: quietGates.length,
    },
    solarOnlyFallback: solarOnly.isWorkingFallback,
    earthOnlyFallback: earthOnly.isWorkingFallback,
    quietSpaces: {
      silentPlanets,
      quietGates,
    },
  }
}
