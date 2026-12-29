import anchors from './ephemeris-anchors.js'
import { julianDate, HELIOCENTRIC_MAJOR_BODIES, MAJOR_BODIES } from './chart.js'
import {
  PLANET_ELEMENTS,
  asteroidHelioXYZ,
  computeKeplerianPlanets,
  eclipticFromVector,
  helioXYZ,
  moonPosition,
} from './keplerian.js'
import { placementsBySeat, uniqueMeasuredBodies } from './sky.js'

export { asteroidHelioXYZ }

export function moonLongitude(date) {
  return moonPosition(date)
}

const JD_J2000 = 2451545.0 // 2000-01-01T12:00:00.000Z (Standard J2000.0 Epoch)
const JD_J2026 = julianDate(new Date('2026-01-01T00:00:00.000Z')) // New Year 2026 UTC

function resolveAnchorEpochKey(jd, perspective = 'geocentric') {
  const isHelio = perspective === 'heliocentric'
  if (!isHelio) {
    if (Math.abs(jd - JD_J2000) < 0.01) return 'j2000'
    if (Math.abs(jd - JD_J2026) < 0.01) return 'j2026'
    return null
  }
  if (Math.abs(jd - JD_J2000) < 0.01) return 'j2000h'
  if (Math.abs(jd - JD_J2026) < 0.01) return 'j2026h'
  return null
}

function hasAnchorCoords(command, epochKey) {
  const coords = anchors[command]?.[epochKey]
  return Array.isArray(coords) && coords.length >= 2 && Number.isFinite(coords[0]) && Number.isFinite(coords[1])
}

export function computeMajorPlanets(instantIso, perspective = 'geocentric') {
  const date = new Date(instantIso)
  const jd = julianDate(date)
  const isHelio = perspective === 'heliocentric'

  // Check if we match an exact JPL Horizons cached standard reference epoch
  const majorBodiesList = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const epochKey = resolveAnchorEpochKey(jd, perspective)

  if (epochKey) {
    const anchoredMajors = majorBodiesList.map(b => {
      const rec = anchors[b.command]?.[epochKey]
      if (!rec) return null
      return {
        command: b.command,
        name: b.name,
        symbol: b.symbol || '✦',
        longitude: rec[0],
        latitude: rec[1],
      }
    }).filter(Boolean)
    if (anchoredMajors.length === majorBodiesList.length) {
      return anchoredMajors
    }
  }

  return computeKeplerianPlanets(date, perspective)
}

export function hasCompleteHorizonsAnchor({ glyphs, instant, perspective = 'geocentric' } = {}) {
  if (!Array.isArray(glyphs)) return false
  const date = new Date(instant)
  if (!Number.isFinite(date.getTime())) return false

  const epochKey = resolveAnchorEpochKey(julianDate(date), perspective)
  if (!epochKey) return false

  const isHelio = perspective === 'heliocentric'
  const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const measuredBodies = uniqueMeasuredBodies(glyphs)

  return measuredBodies.every(body => hasAnchorCoords(body.command, epochKey))
    && majorBodies.every(body => hasAnchorCoords(body.command, epochKey))
}

export function computeAsteroidPlacement(command, instantIso, perspective = 'geocentric', earthVecOverride = null) {
  const date = new Date(instantIso)
  const jd = julianDate(date)
  const isHelio = perspective === 'heliocentric'
  const epochKey = resolveAnchorEpochKey(jd, perspective)

  const coords = epochKey ? anchors[command]?.[epochKey] : null
  if (coords) {
    return { longitude: coords[0], latitude: coords[1], anchored: true }
  }

  const bodyVec = asteroidHelioXYZ(command, jd)
  if (!bodyVec) return null

  const T = (jd - JD_J2000) / 36525
  if (isHelio) {
    return { ...eclipticFromVector(bodyVec, 0), anchored: false }
  }
  const earth = earthVecOverride || helioXYZ(PLANET_ELEMENTS[2], T)
  const geoVec = [bodyVec[0] - earth[0], bodyVec[1] - earth[1], bodyVec[2] - earth[2]]
  return { ...eclipticFromVector(geoVec, 1.39775 * T), anchored: false }
}

export function computeInstantSky({ glyphs, instant, perspective = 'geocentric' }) {
  const date = new Date(instant)
  const jd = julianDate(date)
  const T = (jd - JD_J2000) / 36525
  const earth = helioXYZ(PLANET_ELEMENTS[2], T)

  const bodies = uniqueMeasuredBodies(glyphs)
  let anchoredCount = 0
  const rawPlacements = bodies.map((body) => {
    const pos = computeAsteroidPlacement(body.command, instant, perspective, earth)
    if (!pos) return null
    if (pos.anchored) anchoredCount += 1
    return {
      command: body.command,
      name: body.name,
      longitude: pos.longitude,
      latitude: pos.latitude,
    }
  }).filter(Boolean)

  const glyphPlacements = placementsBySeat(rawPlacements, glyphs)
  const majorPlacements = computeMajorPlanets(instant, perspective)
  const allAnchored = bodies.length > 0 && anchoredCount === bodies.length

  return {
    glyphPlacements,
    majorPlacements,
    source: allAnchored
      ? 'NASA/JPL Horizons (Standard Epoch Anchor)'
      : 'Codex Offline Multi-Epoch Keplerian (JPL Elements)',
  }
}
