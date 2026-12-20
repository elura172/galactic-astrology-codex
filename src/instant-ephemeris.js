import anchors from './ephemeris-anchors.js'
import { julianDate, HELIOCENTRIC_MAJOR_BODIES, MAJOR_BODIES } from './chart.js'
import { computeKeplerianPlanets, moonPosition } from './keplerian.js'
import { placementsBySeat, uniqueMeasuredBodies } from './sky.js'

export function moonLongitude(date) {
  return moonPosition(date)
}

const JD_J2000 = 2451545.0 // 2000-01-01T12:00:00Z
const JD_2026_GEO = julianDate(new Date('2026-09-28T04:31:00.000Z'))
const JD_1990_GEO = julianDate(new Date('1990-05-20T04:56:00.000Z'))
const JD_2026_HELIO = julianDate(new Date('2026-09-29T07:24:00.000Z'))
const JD_1990_HELIO = julianDate(new Date('1990-06-27T01:32:00.000Z'))

export function computeMajorPlanets(instantIso, perspective = 'geocentric') {
  const date = new Date(instantIso)
  const jd = julianDate(date)
  const isHelio = perspective === 'heliocentric'

  // Check if we match an exact JPL Horizons cached epoch for the major bodies
  const majorBodiesList = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const epochKey = !isHelio
    ? (Math.abs(jd - JD_J2000) < 0.01 ? 'j2000'
      : Math.abs(jd - JD_1990_GEO) < 0.01 ? 'y1990'
      : Math.abs(jd - JD_2026_GEO) < 0.01 ? 'y2026'
      : null)
    : (Math.abs(jd - JD_2026_HELIO) < 0.01 ? 'h2026'
      : Math.abs(jd - JD_1990_HELIO) < 0.01 ? 'h1990'
      : null)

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

export function computeInstantSky({ glyphs, instant, perspective = 'geocentric' }) {
  const date = new Date(instant)
  const jd = julianDate(date)
  const isHelio = perspective === 'heliocentric'

  const bodies = uniqueMeasuredBodies(glyphs)
  const rawPlacements = bodies.map((body) => {
    const rec = anchors[body.command]
    if (rec) {
      // Exact match check for cached JPL Horizons epochs
      if (!isHelio && Math.abs(jd - JD_J2000) < 0.01 && rec.j2000) {
        return { command: body.command, name: body.name, longitude: rec.j2000[0], latitude: rec.j2000[1] }
      }
      if (!isHelio && Math.abs(jd - JD_1990_GEO) < 0.01 && rec.y1990) {
        return { command: body.command, name: body.name, longitude: rec.y1990[0], latitude: rec.y1990[1] }
      }
      if (!isHelio && Math.abs(jd - JD_2026_GEO) < 0.01 && rec.y2026) {
        return { command: body.command, name: body.name, longitude: rec.y2026[0], latitude: rec.y2026[1] }
      }
      if (isHelio && Math.abs(jd - JD_2026_HELIO) < 0.01 && rec.h2026) {
        return { command: body.command, name: body.name, longitude: rec.h2026[0], latitude: rec.h2026[1] }
      }
      if (isHelio && Math.abs(jd - JD_1990_HELIO) < 0.01 && rec.h1990) {
        return { command: body.command, name: body.name, longitude: rec.h1990[0], latitude: rec.h1990[1] }
      }

    }

    // There is no validated continuous orbit for this body. Never invent a
    // position between sparse reference epochs; callers should use Horizons.
    return null
  }).filter(Boolean)

  const glyphPlacements = placementsBySeat(rawPlacements, glyphs)
  const majorPlacements = computeMajorPlanets(instant, perspective)

  return {
    glyphPlacements,
    majorPlacements,
    source: 'JPL Horizons anchor epochs only; use measured Horizons for other instants',
  }
}
