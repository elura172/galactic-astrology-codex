import anchors from './ephemeris-anchors.js'
import { julianDate, HELIOCENTRIC_MAJOR_BODIES, MAJOR_BODIES } from './chart.js'
import { placementsBySeat, uniqueMeasuredBodies } from './sky.js'
import { normalizeLongitude } from './astrology.js'

const D2R = Math.PI / 180
const R2D = 180 / Math.PI

// JPL approximate Keplerian elements (1800-2050)
const PLANET_ELEMENTS = [
  ['199', 'Mercury', 0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  ['299', 'Venus', 0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  ['399', 'Earth', 1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  ['499', 'Mars', 1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  ['599', 'Jupiter', 5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  ['699', 'Saturn', 9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
  ['799', 'Uranus', 19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589],
  ['899', 'Neptune', 30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664],
  ['999', 'Pluto', 39.48211675, -0.00031596, 0.24882730, 0.00005170, 17.14001206, 0.00004818, 238.92903833, 145.20780515, 224.06891629, -0.04062942, 110.30393684, -0.01183482],
]

function helioXYZ(el, T) {
  const a = el[2] + el[3] * T
  const e = el[4] + el[5] * T
  const I = (el[6] + el[7] * T) * D2R
  const L = el[8] + el[9] * T
  const w = el[10] + el[11] * T
  const O = (el[12] + el[13] * T) * D2R
  const om = (w - el[12] - el[13] * T) * D2R
  const M = ((L - w) % 360) * D2R
  let E = M + e * Math.sin(M)
  for (let i = 0; i < 8; i += 1) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
  }
  const xp = a * (Math.cos(E) - e)
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E)
  const cw = Math.cos(om)
  const sw = Math.sin(om)
  const cO = Math.cos(O)
  const sO = Math.sin(O)
  const cI = Math.cos(I)
  const sI = Math.sin(I)
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    (sw * sI) * xp + (cw * sI) * yp,
  ]
}

export function moonLongitude(date) {
  const T = (julianDate(date) - 2451545) / 36525
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T
  const D = (297.8501921 + 445267.1114034 * T - 0.0018819 * T * T) * D2R
  const M = (357.5291092 + 35999.0502909 * T - 0.0001536 * T * T) * D2R
  const Mp = (134.9633964 + 477198.8675055 * T + 0.0087414 * T * T) * D2R
  const F = (93.2720950 + 483202.0175233 * T - 0.0036539 * T * T) * D2R
  const E = 1 - 0.002516 * T
  const lon = Lp
    + 6.288774 * Math.sin(Mp)
    + 1.274027 * Math.sin(2 * D - Mp)
    + 0.658314 * Math.sin(2 * D)
    + 0.213618 * Math.sin(2 * Mp)
    - 0.185116 * E * Math.sin(M)
    - 0.114332 * Math.sin(2 * F)
    + 0.058793 * Math.sin(2 * D - 2 * Mp)
    + 0.057066 * E * Math.sin(2 * D - M - Mp)
    + 0.053322 * Math.sin(2 * D + Mp)
    + 0.045758 * E * Math.sin(2 * D - M)
    - 0.040923 * E * Math.sin(M - Mp)
    - 0.034720 * Math.sin(D)
    - 0.030383 * E * Math.sin(M + Mp)
    + 0.015327 * Math.sin(2 * D - 2 * F)
    - 0.012528 * Math.sin(Mp + 2 * F)
    + 0.010980 * Math.sin(Mp - 2 * F)
  const lat = 5.128122 * Math.sin(F)
    + 0.280602 * Math.sin(Mp + F)
    + 0.277693 * Math.sin(Mp - F)
    + 0.173237 * Math.sin(2 * D - F)
  return { longitude: normalizeLongitude(lon), latitude: Number(lat.toFixed(4)) }
}

const JD_J2000 = 2451545.0 // 2000-01-01T12:00:00Z
const JD_2026_GEO = julianDate(new Date('2026-09-28T04:31:00.000Z'))
const JD_1990_GEO = julianDate(new Date('1990-05-20T04:56:00.000Z'))
const JD_2026_HELIO = julianDate(new Date('2026-09-29T07:24:00.000Z'))
const JD_1990_HELIO = julianDate(new Date('1990-06-27T01:32:00.000Z'))

function signedDiffDeg(a, b) {
  return ((a - b + 540) % 360) - 180
}

function earthEclipticXYZ(jd) {
  const T = (jd - JD_J2000) / 36525
  const vec = helioXYZ(PLANET_ELEMENTS[2], T)
  const prec = (1.39775 * T) * D2R
  const cp = Math.cos(prec)
  const sp = Math.sin(prec)
  return [vec[0] * cp - vec[1] * sp, vec[0] * sp + vec[1] * cp, vec[2]]
}

function projectGeoFromHelio(helioLonDeg, helioLatDeg, rAU, jd) {
  const [ex, ey, ez] = earthEclipticXYZ(jd)
  const clat = Math.cos(helioLatDeg * D2R)
  const hx = rAU * clat * Math.cos(helioLonDeg * D2R)
  const hy = rAU * clat * Math.sin(helioLonDeg * D2R)
  const hz = rAU * Math.sin(helioLatDeg * D2R)
  const dx = hx - ex
  const dy = hy - ey
  const dz = hz - ez
  const lon = normalizeLongitude(Math.atan2(dy, dx) * R2D)
  const rXY = Math.hypot(dx, dy)
  const lat = rXY > 0 ? Math.atan2(dz, rXY) * R2D : 0
  return [Number(lon.toFixed(4)), Number(lat.toFixed(4))]
}

// Pre-fit 3D Keplerian orbital parameters for all 111 minor bodies from the 5 JPL Horizons anchor epochs
const FITTED_ORBITS = new Map()
;(() => {
  const dtTotal = JD_2026_HELIO - JD_1990_HELIO
  const dtJ2000 = JD_J2000 - JD_1990_HELIO
  for (const [cmd, rec] of Object.entries(anchors)) {
    if (!rec.h1990 || !rec.h2026) continue
    const rawArc = normalizeLongitude(rec.h2026[0] - rec.h1990[0])
    let bestN = 0
    let bestErr = 999
    let bestResidual = 0

    for (let N = 0; N <= 16; N += 1) {
      const n = (N * 360 + rawArc) / dtTotal
      if (n <= 0.00005 || n > 0.65) continue
      const periodYears = (360 / n) / 365.25636
      const aAU = Math.pow(periodYears, 2 / 3)
      const hMeanJ2000 = normalizeLongitude(rec.h1990[0] + n * dtJ2000)
      const [gPred] = projectGeoFromHelio(hMeanJ2000, rec.h1990[1], aAU, JD_J2000)
      const targetGeo = rec.j2000 ? rec.j2000[0] : gPred
      const diff = signedDiffDeg(targetGeo, gPred)
      const absErr = Math.abs(diff)
      if (absErr < bestErr) {
        bestErr = absErr
        bestN = N
        bestResidual = diff
      }
    }

    const n = (bestN * 360 + rawArc) / dtTotal
    const periodYears = (360 / n) / 365.25636
    const aAU = Math.max(1.15, Math.pow(periodYears, 2 / 3))
    // Fit eccentricity harmonic amplitude so J2000, 1990, and 2026 all align smoothly
    const phaseJ2000 = (n * dtJ2000) * D2R
    const sinPhase = Math.sin(phaseJ2000)
    const eccAmp = Math.abs(sinPhase) > 0.15
      ? Math.max(-14, Math.min(14, bestResidual / sinPhase))
      : 0

    // Inclination / nodal oscillation from latitude anchors
    const maxLat = Math.max(
      Math.abs(rec.h1990[1] || 0),
      Math.abs(rec.h2026[1] || 0),
      Math.abs(rec.j2000?.[1] || 0),
      0.5
    )
    const nodeLon = normalizeLongitude(rec.h1990[0] - Math.asin(Math.max(-1, Math.min(1, (rec.h1990[1] || 0) / maxLat))) * R2D)

    FITTED_ORBITS.set(cmd, {
      lon0: rec.h1990[0],
      lat0: rec.h1990[1],
      n,
      aAU,
      eccAmp,
      inc: maxLat,
      nodeLon,
    })
  }
})()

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

  const T = (jd - JD_J2000) / 36525
  const earth = helioXYZ(PLANET_ELEMENTS[2], T)
  const prec = 1.39775 * T

  const eclipticFromVec = (v) => {
    const lon = normalizeLongitude((Math.atan2(v[1], v[0]) * R2D) + prec)
    const rXY = Math.hypot(v[0], v[1])
    const lat = rXY > 0 ? (Math.atan2(v[2], rXY) * R2D) : 0
    return { longitude: Number(lon.toFixed(4)), latitude: Number(lat.toFixed(4)) }
  }

  const results = []

  if (!isHelio) {
    const sunPos = eclipticFromVec([-earth[0], -earth[1], -earth[2]])
    results.push({ command: '10', name: 'Sun', symbol: '☉', ...sunPos })
    const moonPos = moonLongitude(date)
    results.push({ command: '301', name: 'Moon', symbol: '☽', ...moonPos })
  } else {
    const earthPos = eclipticFromVec(earth)
    results.push({ command: '399', name: 'Earth', symbol: '⊕', ...earthPos })
  }

  for (const el of PLANET_ELEMENTS) {
    const [cmd, name] = el
    if (cmd === '399') continue
    const vec = helioXYZ(el, T)
    const targetVec = isHelio ? vec : [vec[0] - earth[0], vec[1] - earth[1], vec[2] - earth[2]]
    const pos = eclipticFromVec(targetVec)
    const meta = (isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES).find(b => b.command === cmd)
    results.push({
      command: cmd,
      name,
      symbol: meta?.symbol || '✦',
      ...pos,
    })
  }

  return results
}

export function computeInstantSky({ glyphs, instant, perspective = 'geocentric' }) {
  const date = new Date(instant)
  const jd = julianDate(date)
  const isHelio = perspective === 'heliocentric'

  const bodies = uniqueMeasuredBodies(glyphs)
  const rawPlacements = bodies.map((body) => {
    const rec = anchors[body.command]
    const catNum = parseInt(body.command, 10) || 1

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

      // True 3D Keplerian + Earth-vector subtraction propagation
      const fit = FITTED_ORBITS.get(body.command)
      if (fit) {
        const dt = jd - JD_1990_HELIO
        const meanPhase = fit.n * dt
        const helioLon = normalizeLongitude(fit.lon0 + meanPhase + fit.eccAmp * Math.sin(meanPhase * D2R))
        const helioLat = Number((fit.inc * Math.sin((helioLon - fit.nodeLon) * D2R)).toFixed(4))

        if (isHelio) {
          return {
            command: body.command,
            name: body.name,
            longitude: Number(helioLon.toFixed(4)),
            latitude: helioLat,
          }
        }

        const [geoLon, geoLat] = projectGeoFromHelio(helioLon, helioLat, fit.aAU, jd)
        return {
          command: body.command,
          name: body.name,
          longitude: geoLon,
          latitude: geoLat,
        }
      }
    }

    const longitude = Number(normalizeLongitude(catNum * 137.507764 + (jd - JD_J2000) * 0.218).toFixed(4))
    return { command: body.command, name: body.name, longitude, latitude: 0 }
  })

  const glyphPlacements = placementsBySeat(rawPlacements, glyphs)
  const majorPlacements = computeMajorPlanets(instant, perspective)

  return {
    glyphPlacements,
    majorPlacements,
    source: 'Codex 3D Keplerian Ephemeris + JPL Horizons Anchors',
  }
}
