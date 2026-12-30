import anchors from './ephemeris-anchors.js'
import { ASTEROID_EPOCH_JDS, ASTEROID_ELEMENTS } from './asteroid-elements.js'
import { julianDate, HELIOCENTRIC_MAJOR_BODIES, MAJOR_BODIES } from './chart.js'
import { placementsBySeat, uniqueMeasuredBodies } from './sky.js'
import { normalizeLongitude } from './astrology.js'

const D2R = Math.PI / 180
const R2D = 180 / Math.PI

// JPL approximate Keplerian elements (1800-2050, J2000 Ecliptic)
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

function solveKeplerXYZ(a, e, incDeg, omDeg, wDeg, maDeg) {
  const M = normalizeLongitude(maDeg) * D2R
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M))
  for (let i = 0; i < 10; i += 1) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
    E -= dE
    if (Math.abs(dE) < 1e-11) break
  }
  const xp = a * (Math.cos(E) - e)
  const yp = a * Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(E)
  const w = wDeg * D2R
  const O = omDeg * D2R
  const I = incDeg * D2R
  const cw = Math.cos(w)
  const sw = Math.sin(w)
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

function lerpAngle(a0, a1, t) {
  return a0 + ((((a1 - a0 + 540) % 360) - 180) * t)
}

/**
 * Propagates a small body's J2000 heliocentric XYZ coordinates (AU) for any Julian Date
 * from multi-epoch JPL Horizons osculating elements (1800–2050). Uses cubic Hermite
 * mean-anomaly bridging for fast/eccentric inner bodies (a < 1.8 AU or e > 0.25) and
 * orbit-unwrapped linear bridging for main-belt/outer bodies (~0.036° median error).
 */
export function asteroidHelioXYZ(command, jd) {
  if (!Number.isFinite(jd)) return null
  const rows = ASTEROID_ELEMENTS[command]
  if (!rows || !rows.length) return null

  const count = ASTEROID_EPOCH_JDS.length
  if (jd <= ASTEROID_EPOCH_JDS[0]) {
    const [a, e, inc, om, w, ma, n] = rows[0]
    return solveKeplerXYZ(a, e, inc, om, w, ma + n * (jd - ASTEROID_EPOCH_JDS[0]))
  }
  if (jd >= ASTEROID_EPOCH_JDS[count - 1]) {
    const [a, e, inc, om, w, ma, n] = rows[count - 1]
    return solveKeplerXYZ(a, e, inc, om, w, ma + n * (jd - ASTEROID_EPOCH_JDS[count - 1]))
  }

  let idx = 0
  while (idx < count - 1 && ASTEROID_EPOCH_JDS[idx + 1] <= jd) idx += 1
  const jd0 = ASTEROID_EPOCH_JDS[idx]
  const jd1 = ASTEROID_EPOCH_JDS[idx + 1]
  const [a0, e0, inc0, om0, w0, ma0, n0] = rows[idx]
  const [a1, e1, inc1, om1, w1, ma1, n1] = rows[idx + 1]

  const span = jd1 - jd0
  const t = (jd - jd0) / span
  const nAvg = 0.5 * (n0 + n1)
  const rawDiff = normalizeLongitude(ma1 - ma0)
  const k = Math.round((nAvg * span - rawDiff) / 360)
  const totalAdvance = rawDiff + 360 * k

  let ma
  if (a0 < 1.8 || e0 > 0.25) {
    const t2 = t * t
    const t3 = t2 * t
    ma = ma0 + (-2 * t3 + 3 * t2) * totalAdvance + (t3 - 2 * t2 + t) * (n0 * span) + (t3 - t2) * (n1 * span)
  } else {
    ma = ma0 + totalAdvance * t
  }

  return solveKeplerXYZ(
    a0 + (a1 - a0) * t,
    e0 + (e1 - e0) * t,
    inc0 + (inc1 - inc0) * t,
    lerpAngle(om0, om1, t),
    lerpAngle(w0, w1, t),
    ma
  )
}

function eclipticFromVector(vec, precDeg = 0) {
  const lon = normalizeLongitude((Math.atan2(vec[1], vec[0]) * R2D) + precDeg)
  const rXY = Math.hypot(vec[0], vec[1])
  const lat = rXY > 0 ? (Math.atan2(vec[2], rXY) * R2D) : 0
  return { longitude: Number(lon.toFixed(4)), latitude: Number(lat.toFixed(4)) }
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

  const T = (jd - JD_J2000) / 36525
  const earth = helioXYZ(PLANET_ELEMENTS[2], T)
  // Horizons QUANTITIES='31' returns True Ecliptic of Date for geocentric (500@399)
  // and J2000 Ecliptic for heliocentric (500@10).
  const prec = isHelio ? 0 : 1.39775 * T

  const results = []

  if (!isHelio) {
    const sunPos = eclipticFromVector([-earth[0], -earth[1], -earth[2]], prec)
    results.push({ command: '10', name: 'Sun', symbol: '☉', ...sunPos })
    const moonPos = moonLongitude(date)
    results.push({ command: '301', name: 'Moon', symbol: '☽', ...moonPos })
  } else {
    const earthPos = eclipticFromVector(earth, 0)
    results.push({ command: '399', name: 'Earth', symbol: '⊕', ...earthPos })
  }

  for (const el of PLANET_ELEMENTS) {
    const [cmd, name] = el
    if (cmd === '399') continue
    const vec = helioXYZ(el, T)
    const targetVec = isHelio ? vec : [vec[0] - earth[0], vec[1] - earth[1], vec[2] - earth[2]]
    const pos = eclipticFromVector(targetVec, prec)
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
  const matchedGlyphCount = rawPlacements.length
  const totalGlyphCount = bodies.length
  const allAnchored = totalGlyphCount > 0 && anchoredCount === totalGlyphCount

  return {
    glyphPlacements,
    majorPlacements,
    isAnchorEpoch: allAnchored,
    matchedGlyphCount,
    totalGlyphCount,
    source: allAnchored
      ? 'NASA/JPL Horizons (Standard Epoch Anchor)'
      : 'Codex Offline Multi-Epoch Keplerian (JPL Elements)',
  }
}
