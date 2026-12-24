// Pure-JS ESM 3D Astronomy & Sacred Geometry Engine
// Heliocentric Solar System + Vow Nodes + 12-Face Dodecahedral Star Lineage Lattice
// Zero external dependencies — built for high-DPI WebGL / Canvas3D / Three.js rendering.

import { conjunction, decagonalChord, normalizeLongitude } from './astrology.js'
import { DECAGONAL_NODES, HELIOCENTRIC_MAJOR_BODIES } from './chart.js'
import { GROUPS } from './codex.js'
import { GATES } from './gates.js'
import { LINEAGE_COMPANION_CANON, PLANET_DOMAINS, getArchetypeProfile } from './deep-synthesis.js'
import { zodiacLabel } from './sky.js'
import anchors from './ephemeris-anchors.js'

const D2R = Math.PI / 180
const R2D = 180 / Math.PI
const PHI = (1 + Math.sqrt(5)) / 2

// Canonical heliocentric semi-major axes (AU), orbital inclinations (deg), ascending nodes (deg),
// and harmonic display radii (normalized scene units R = 28..180)
export const PLANET_ORBITAL_CANON = {
  Sun: {
    command: '10',
    name: 'Sun',
    symbol: '☉',
    radiusAU: 0,
    displayRadius: 0,
    sphereRadius: 11,
    inclinationDeg: 0,
    ascendingNodeDeg: 0,
    color: '#f5d061',
    glowColor: 'rgba(245, 208, 97, 0.55)',
    hasRings: false,
  },
  Mercury: {
    command: '199',
    name: 'Mercury',
    symbol: '☿',
    radiusAU: 0.387099,
    displayRadius: 30,
    sphereRadius: 3.4,
    inclinationDeg: 7.005,
    ascendingNodeDeg: 48.331,
    color: '#cbd5e1',
    glowColor: 'rgba(203, 213, 225, 0.4)',
    hasRings: false,
  },
  Venus: {
    command: '299',
    name: 'Venus',
    symbol: '♀',
    radiusAU: 0.723336,
    displayRadius: 46,
    sphereRadius: 4.6,
    inclinationDeg: 3.395,
    ascendingNodeDeg: 76.68,
    color: '#f7c873',
    glowColor: 'rgba(247, 200, 115, 0.45)',
    hasRings: false,
  },
  Earth: {
    command: '399',
    name: 'Earth',
    symbol: '⊕',
    radiusAU: 1.000003,
    displayRadius: 62,
    sphereRadius: 5.0,
    inclinationDeg: 0.0,
    ascendingNodeDeg: 0.0,
    color: '#4ea8de',
    glowColor: 'rgba(78, 168, 222, 0.5)',
    hasRings: false,
  },
  Mars: {
    command: '499',
    name: 'Mars',
    symbol: '♂',
    radiusAU: 1.52371,
    displayRadius: 78,
    sphereRadius: 4.1,
    inclinationDeg: 1.85,
    ascendingNodeDeg: 49.56,
    color: '#e06d53',
    glowColor: 'rgba(224, 109, 83, 0.45)',
    hasRings: false,
  },
  Jupiter: {
    command: '599',
    name: 'Jupiter',
    symbol: '♃',
    radiusAU: 5.202887,
    displayRadius: 102,
    sphereRadius: 7.4,
    inclinationDeg: 1.304,
    ascendingNodeDeg: 100.474,
    color: '#e6b88a',
    glowColor: 'rgba(230, 184, 138, 0.48)',
    hasRings: false,
  },
  Saturn: {
    command: '699',
    name: 'Saturn',
    symbol: '♄',
    radiusAU: 9.536676,
    displayRadius: 122,
    sphereRadius: 6.4,
    inclinationDeg: 2.486,
    ascendingNodeDeg: 113.662,
    color: '#d4af37',
    glowColor: 'rgba(212, 175, 55, 0.5)',
    hasRings: true,
    ringInnerRadius: 8.6,
    ringOuterRadius: 14.2,
    ringTiltDeg: 26.73,
  },
  Uranus: {
    command: '799',
    name: 'Uranus',
    symbol: '♅',
    radiusAU: 19.189165,
    displayRadius: 142,
    sphereRadius: 5.3,
    inclinationDeg: 0.773,
    ascendingNodeDeg: 74.017,
    color: '#72efdd',
    glowColor: 'rgba(114, 239, 221, 0.45)',
    hasRings: true,
    ringInnerRadius: 6.8,
    ringOuterRadius: 8.8,
    ringTiltDeg: 97.77,
  },
  Neptune: {
    command: '899',
    name: 'Neptune',
    symbol: '♆',
    radiusAU: 30.069923,
    displayRadius: 160,
    sphereRadius: 5.1,
    inclinationDeg: 1.77,
    ascendingNodeDeg: 131.784,
    color: '#5390d9',
    glowColor: 'rgba(83, 144, 217, 0.48)',
    hasRings: false,
  },
  Pluto: {
    command: '999',
    name: 'Pluto',
    symbol: '♇',
    radiusAU: 39.482117,
    displayRadius: 178,
    sphereRadius: 3.6,
    inclinationDeg: 17.14,
    ascendingNodeDeg: 110.304,
    color: '#c77dff',
    glowColor: 'rgba(199, 125, 255, 0.48)',
    hasRings: false,
  },
}

export const LINEAGE_COLORS = {
  Vega: '#64dfdf', // Ring I · Vow Crown (ice-cyan)
  Lyra: '#a8dadc', // Ring II · Signal Path
  Arcturus: '#74c0fc', // Ring III · Dream Circuit
  Orion: '#f4a261', // Ring IV · Flame Gate (ember-gold)
  Aldebaran: '#d4af37', // Ring V · Mirror-Bond (antique gold)
  Sirius: '#38bdf8', // Ring VI · Codex Mirror (electric Sirius blue)
  Antares: '#e63946', // Ring VII · Threshold Warden (ruby crimson)
  Andromeda: '#b5179e', // Ring VIII · Bio-Architect (violet-magenta)
  'Alpha Centauri': '#52b788', // Ring IX · Heart Beacon (emerald-rose)
  Pleiades: '#80ed99', // Ring X · Earth Grid (moss-jade)
  'Galactic Core': '#f5cb5c', // Nadir · Deep Court (white-gold)
  Polaris: '#f8f9fa', // Zenith · Crown Court (diamond white)
}

export const CHORD_VISUALS = {
  Vow: { name: 'Vow', angle: 108, color: '#d4af37', glow: 'rgba(212, 175, 55, 0.55)', dash: [] },
  Mirror: {
    name: 'Mirror',
    angle: 180,
    color: '#64dfdf',
    glow: 'rgba(100, 223, 223, 0.5)',
    dash: [6, 4],
  },
  Gift: { name: 'Gift', angle: 72, color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)', dash: [] },
  Spiral: {
    name: 'Spiral',
    angle: 144,
    color: '#c77dff',
    glow: 'rgba(199, 125, 255, 0.45)',
    dash: [4, 3],
  },
  Step: {
    name: 'Step',
    angle: 36,
    color: '#80ed99',
    glow: 'rgba(128, 237, 153, 0.42)',
    dash: [2, 3],
  },
}

export const CAMERA_PRESETS = {
  isometric: {
    id: 'isometric',
    label: 'Isometric 3D',
    yaw: -0.62,
    pitch: 0.52,
    zoom: 1.0,
    fov: 50,
  },
  zenith: {
    id: 'zenith',
    label: 'Zenith Top-Down',
    yaw: 0,
    pitch: 1.52, // looking straight down +Y onto X-Z ecliptic plane
    zoom: 1.02,
    fov: 50,
  },
  vowCrown: {
    id: 'vowCrown',
    label: 'Vow Crown Axis',
    yaw: 0,
    pitch: 0.24, // aligned along 0° Aries (+X Vow Crown / Vega axis)
    zoom: 1.12,
    fov: 50,
  },
  galacticCore: {
    id: 'galacticCore',
    label: '27° Sag Gate Axis',
    yaw: -267 * D2R,
    pitch: 0.28,
    zoom: 1.1,
    fov: 50,
  },
}

const AU_ANCHORS = [
  [0, 0],
  [0.387099, 30],
  [0.723336, 46],
  [1.000003, 62],
  [1.52371, 78],
  [2.75, 90], // Main asteroid belt centerline
  [5.202887, 102],
  [9.536676, 122],
  [19.189165, 142],
  [30.069923, 160],
  [39.482117, 178],
  [50.0, 186],
]

/**
 * Smooth piecewise harmonic radial scale mapping heliocentric AU -> normalized scene radius (28..180).
 */
export function auToSceneRadius(radiusAU) {
  if (!Number.isFinite(radiusAU) || radiusAU <= 0) return 0
  if (radiusAU <= AU_ANCHORS[1][0]) {
    return (radiusAU / AU_ANCHORS[1][0]) * AU_ANCHORS[1][1]
  }
  for (let i = 1; i < AU_ANCHORS.length - 1; i += 1) {
    const [au0, r0] = AU_ANCHORS[i]
    const [au1, r1] = AU_ANCHORS[i + 1]
    if (radiusAU >= au0 && radiusAU <= au1) {
      const t = (Math.log(radiusAU) - Math.log(au0)) / (Math.log(au1) - Math.log(au0))
      return Number((r0 + t * (r1 - r0)).toFixed(3))
    }
  }
  const [lastAU, lastR] = AU_ANCHORS[AU_ANCHORS.length - 1]
  return Number((lastR + Math.log10(radiusAU / lastAU) * 14).toFixed(3))
}

/**
 * Maps ecliptic coordinates (longitudeDeg, latitudeDeg, sceneRadius) to 3D Cartesian { x, y, z }.
 * Convention:
 * - Ecliptic plane is X-Z
 * - 0° Aries is along +X (x = +R, z = 0)
 * - 90° Cancer is along +Z (x = 0, z = +R)
 * - Y is ecliptic latitude / vertical elevation (+Y = North Ecliptic Pole / Zenith Polaris, -Y = South / Nadir)
 */
export function eclipticTo3D(longitudeDeg, latitudeDeg = 0, radius = 100, verticalScale = 1.0) {
  const lon = normalizeLongitude(Number(longitudeDeg) || 0) * D2R
  const clampedLatDeg = Math.max(-85, Math.min(85, (Number(latitudeDeg) || 0) * verticalScale))
  const lat = clampedLatDeg * D2R
  const cosLat = Math.cos(lat)
  const x = Number((radius * cosLat * Math.cos(lon)).toFixed(4))
  const y = Number((radius * Math.sin(lat)).toFixed(4))
  const z = Number((radius * cosLat * Math.sin(lon)).toFixed(4))
  return { x, y, z }
}

/**
 * Estimate a minor body's heliocentric semi-major axis (AU) from JPL anchor arc or catalogue number
 * so asteroid-belt, Centaur, and outer bodies sit at realistic harmonic orbital radii.
 */
function estimateBodyRadiusAU(command, ringIndex = 0) {
  if (!command) return 2.7 + (ringIndex % 5) * 0.15
  const rec = anchors[command]
  if (rec?.j2000h && rec?.j2026h) {
    const dtDays = 9496.5 // 2000-01-01T12:00Z to 2026-01-01T00:00Z (26.0 years)
    const rawArc = normalizeLongitude(rec.j2026h[0] - rec.j2000h[0])
    // Most main-belt asteroids complete 5..8 orbits in 26 years; Centaurs complete 0..1
    const catNum = parseInt(command, 10) || 1
    const isCentaurOrOuter = [2060, 5145, 7066, 8405, 10199, 10370, 52872, 136199].includes(catNum)
    const orbits = isCentaurOrOuter ? (rawArc > 180 ? 0 : 1) : 5 + (catNum % 4)
    const n = (orbits * 360 + rawArc) / dtDays
    const periodYears = 360 / n / 365.25636
    const aAU = Math.pow(periodYears, 2 / 3)
    if (Number.isFinite(aAU) && aAU >= 1.1 && aAU <= 45) {
      return Number(aAU.toFixed(4))
    }
  }
  const catNum = parseInt(command, 10) || 1
  if ([2060, 5145, 7066, 8405, 10199, 10370, 52872].includes(catNum)) {
    return 13.5 + (catNum % 7) * 1.4
  }
  return Number((2.25 + ((catNum * 0.6180339887) % 1.35)).toFixed(4))
}

/**
 * Generates 3D orbit ring points passing smoothly through the planet's current 3D position.
 */
function buildPlanetOrbitPoints(
  planetLonDeg,
  planetLatDeg,
  displayRadius,
  inclinationDeg,
  ascendingNodeDeg,
  segments = 96,
) {
  const inc = Math.max(Math.abs(inclinationDeg || 0), Math.abs(planetLatDeg || 0))
  // Phase-align the nodal crossing so that at theta === planetLonDeg, the orbit latitude equals planetLatDeg
  let nodeLon = ascendingNodeDeg || 0
  if (inc > 0.001) {
    const ratio = Math.max(-1, Math.min(1, (planetLatDeg || 0) / inc))
    nodeLon = normalizeLongitude(planetLonDeg - Math.asin(ratio) * R2D)
  }

  const points = []
  for (let i = 0; i <= segments; i += 1) {
    const lon = (i / segments) * 360
    const lat = inc * Math.sin((lon - nodeLon) * D2R)
    const pos = eclipticTo3D(lon, lat, displayRadius)
    points.push({
      ...pos,
      longitude: Number((lon % 360).toFixed(2)),
      latitude: Number(lat.toFixed(4)),
    })
  }
  return points
}

/**
 * 1. buildHeliocentricSceneData({ majorPlacements, skyPlacements, glyphs, decagonalNodes, gates })
 *
 * Maps the 9 heliocentric major planets, all measured Codex glyphs, planet-glyph conjunctions (<= 3°),
 * ultra-tight decagonal chords (36° Step, 72° Gift, 108° Vow, 144° Spiral, 180° Mirror with orb <= 0.5°),
 * the 10 Decagonal Nodes (0° Aries Vow Crown / Vega anchor), and the 10 Canonical Gates (27° Sagittarius Vow Crown anchor)
 * into a unified 3D scene structure.
 */
export function buildHeliocentricSceneData({
  majorPlacements = [],
  skyPlacements = new Map(),
  glyphs = [],
  decagonalNodes = DECAGONAL_NODES,
  gates = GATES,
  maxChordOrb = 0.5,
  nodeRingRadius = 192,
  gateRingRadius = 198,
} = {}) {
  // Normalize skyPlacements whether passed as a Map<seatNumber, placement> or Array
  const placementsMap =
    skyPlacements instanceof Map
      ? skyPlacements
      : new Map(
          (Array.isArray(skyPlacements) ? skyPlacements : []).map((p) => [p.seat ?? p.number, p]),
        )

  // 1A. Map Heliocentric Major Planets (ordered from Mercury -> Pluto by radiusAU)
  const planetOrder = [
    'Mercury',
    'Venus',
    'Earth',
    'Mars',
    'Jupiter',
    'Saturn',
    'Uranus',
    'Neptune',
    'Pluto',
  ]
  const rawPlanets = majorPlacements.length
    ? majorPlacements
    : HELIOCENTRIC_MAJOR_BODIES.map((b) => ({ ...b, longitude: 0, latitude: 0 }))

  const planets = rawPlanets
    .map((placement) => {
      const meta = PLANET_ORBITAL_CANON[placement.name] ||
        Object.values(PLANET_ORBITAL_CANON).find((p) => p.command === placement.command) || {
          command: placement.command || '399',
          name: placement.name || 'Planet',
          symbol: placement.symbol || '✦',
          radiusAU: 1.0,
          displayRadius: 62,
          sphereRadius: 4.5,
          inclinationDeg: 0,
          ascendingNodeDeg: 0,
          color: '#d4af37',
          glowColor: 'rgba(212, 175, 55, 0.45)',
          hasRings: false,
        }

      const longitude = normalizeLongitude(Number(placement.longitude) || 0)
      const latitude = Number(placement.latitude) || 0
      const radiusAU = meta.radiusAU
      const displayRadius = meta.displayRadius || auToSceneRadius(radiusAU)
      const pos = eclipticTo3D(longitude, latitude, displayRadius)
      const orbitPoints =
        displayRadius > 0
          ? buildPlanetOrbitPoints(
              longitude,
              latitude,
              displayRadius,
              meta.inclinationDeg,
              meta.ascendingNodeDeg,
              96,
            )
          : []

      const domain = PLANET_DOMAINS[meta.name] || PLANET_DOMAINS.Sun

      return {
        command: placement.command || meta.command,
        name: meta.name,
        symbol: placement.symbol || meta.symbol,
        color: meta.color,
        glowColor: meta.glowColor,
        radiusAU,
        displayRadius,
        sphereRadius: meta.sphereRadius,
        hasRings: Boolean(meta.hasRings),
        ringInnerRadius: meta.ringInnerRadius || 0,
        ringOuterRadius: meta.ringOuterRadius || 0,
        ringTiltDeg: meta.ringTiltDeg || 0,
        longitude: Number(longitude.toFixed(4)),
        latitude: Number(latitude.toFixed(4)),
        zodiacLabel: zodiacLabel(longitude),
        x: pos.x,
        y: pos.y,
        z: pos.z,
        subtitle: domain.subtitle,
        kingLabel: domain.kingLabel,
        psych: domain.psych,
        orbitPoints,
        contacts: [],
      }
    })
    .sort((a, b) => {
      const ia = planetOrder.indexOf(a.name)
      const ib = planetOrder.indexOf(b.name)
      if (ia !== -1 && ib !== -1) return ia - ib
      return a.radiusAU - b.radiusAU
    })

  const planetByName = new Map(planets.map((p) => [p.name, p]))

  // 1B. Map Measured Codex Glyphs to 3D + detect Planet-Glyph Conjunctions (<= 3°)
  const glyphBySeat = new Map((glyphs || []).map((g) => [g.number, g]))
  const conjunctions = []
  const seenConjunctionKeys = new Set()

  const glyphNodes = []
  const iterateSeats = glyphs.length
    ? glyphs
    : [...placementsMap.values()].map((p) => ({
        number: p.seat || 1,
        name: p.name || 'Glyph',
        groupIndex: Math.floor(((p.seat || 1) - 1) / 9),
        function: '',
        craft: '',
        mirror: '',
        seam: false,
      }))

  for (const glyph of iterateSeats) {
    const seat = glyph.number
    const placement = placementsMap.get(seat)
    if (!placement || !Number.isFinite(placement.longitude)) continue

    const groupIndex = Number.isInteger(glyph.groupIndex)
      ? glyph.groupIndex
      : Math.floor((seat - 1) / 9)
    const group = GROUPS[groupIndex] || GROUPS[0]
    const longitude = normalizeLongitude(placement.longitude)
    const latitude = Number(placement.latitude) || 0
    const command = placement.command || glyph.catalogueId?.horizonsCommand || `${seat};`
    const radiusAU = estimateBodyRadiusAU(command, groupIndex)
    const displayRadius = auToSceneRadius(radiusAU)
    // Apply a subtle 1.35x inclination lift on minor bodies so high-inclination voices (e.g. Pallas, Eukrate, Okyrhoe) stand out clearly in 3D
    const pos = eclipticTo3D(longitude, latitude, displayRadius, 1.35)
    const profile = getArchetypeProfile(glyph.name, glyph)

    // Check conjunctions with each heliocentric major planet (<= 3°)
    let tightestHost = null
    for (const planet of planets) {
      if (planet.name === glyph.name) continue
      const match = conjunction(longitude, planet.longitude)
      if (match) {
        if (!tightestHost || match.orb < tightestHost.orb) {
          tightestHost = {
            planetName: planet.name,
            planetSymbol: planet.symbol,
            planetCommand: planet.command,
            planetColor: planet.color,
            orb: Number(match.orb.toFixed(4)),
            orbLabel: `${match.orb.toFixed(2)}°`,
            tier: match.tier,
            planetPosition: { x: planet.x, y: planet.y, z: planet.z },
          }
        }

        const dedupeKey = `${planet.name}|${glyph.name}`
        if (!seenConjunctionKeys.has(dedupeKey)) {
          seenConjunctionKeys.add(dedupeKey)
          const conjRecord = {
            id: `conj:${planet.name}:${seat}`,
            planetName: planet.name,
            planetSymbol: planet.symbol,
            planetCommand: planet.command,
            planetColor: planet.color,
            planetPosition: { x: planet.x, y: planet.y, z: planet.z },
            glyphSeat: seat,
            glyphName: glyph.name,
            glyphCommand: command,
            glyphPosition: { x: pos.x, y: pos.y, z: pos.z },
            ring: group.short,
            ringName: group.name,
            lineage: group.lineage,
            gate: group.gate,
            function: glyph.function || '',
            epithet: profile.epithet,
            mirror: glyph.mirror || '',
            orb: Number(match.orb.toFixed(4)),
            orbLabel: `${match.orb.toFixed(2)}°`,
            tier: match.tier,
            label: `${planet.name} × ${glyph.name} ${match.orb.toFixed(2)}°`,
          }
          conjunctions.push(conjRecord)
          planet.contacts.push(conjRecord)
        }
      }
    }

    glyphNodes.push({
      seat,
      number: seat,
      command,
      catalogueNumber: glyph.catalogueId?.number || parseInt(command, 10) || seat,
      name: glyph.name,
      longitude: Number(longitude.toFixed(4)),
      latitude: Number(latitude.toFixed(4)),
      zodiacLabel: zodiacLabel(longitude),
      x: pos.x,
      y: pos.y,
      z: pos.z,
      radiusAU,
      displayRadius,
      ring: group.short,
      ringName: group.name,
      groupIndex,
      lineage: group.lineage,
      lineageColor: LINEAGE_COLORS[group.lineage] || '#d4af37',
      gate: group.gate,
      function: glyph.function || '',
      craft: glyph.craft || '',
      mirror: glyph.mirror || '',
      epithet: profile.epithet,
      lore: profile.lore,
      isSeam: Boolean(glyph.seam),
      seam: Boolean(glyph.seam),
      invoked: Boolean(glyph.invoked),
      hostPlanet: tightestHost?.planetName || null,
      hostSymbol: tightestHost?.planetSymbol || null,
      hostOrb: tightestHost?.orb ?? null,
      hostOrbLabel: tightestHost?.orbLabel || null,
      hostTier: tightestHost?.tier || null,
      hostPosition: tightestHost?.planetPosition || null,
    })
  }

  // Sort planet contacts and all conjunctions by orb ascending
  planets.forEach((p) => p.contacts.sort((a, b) => a.orb - b.orb))
  conjunctions.sort((a, b) => a.orb - b.orb)

  // 1C. Detect Ultra-Tight Decagonal Chords (36° Step, 72° Gift, 108° Vow, 144° Spiral, 180° Mirror with orb <= maxChordOrb)
  // Deduplicate measured bodies by command so seam pairs don't double-count the same physical asteroid
  const uniqueMeasuredGlyphs = []
  const seenCommands = new Set()
  for (const g of glyphNodes) {
    if (seenCommands.has(g.command)) continue
    seenCommands.add(g.command)
    uniqueMeasuredGlyphs.push({
      id: `glyph:${g.seat}`,
      kind: 'glyph',
      seat: g.seat,
      command: g.command,
      name: g.name,
      label: g.name,
      symbol: '✦',
      longitude: g.longitude,
      latitude: g.latitude,
      x: g.x,
      y: g.y,
      z: g.z,
      ring: g.ring,
      lineage: g.lineage,
      gate: g.gate,
      color: g.lineageColor,
    })
  }

  const planetChordPoints = planets.map((p) => ({
    id: `planet:${p.command}`,
    kind: 'planet',
    seat: null,
    command: p.command,
    name: p.name,
    label: p.name,
    symbol: p.symbol,
    longitude: p.longitude,
    latitude: p.latitude,
    x: p.x,
    y: p.y,
    z: p.z,
    ring: null,
    lineage: p.name,
    gate: null,
    color: p.color,
  }))

  const allChordCandidates = [...planetChordPoints, ...uniqueMeasuredGlyphs]
  const chords = []
  const seenChordPairs = new Set()

  for (let i = 0; i < allChordCandidates.length; i += 1) {
    const first = allChordCandidates[i]
    for (let j = i + 1; j < allChordCandidates.length; j += 1) {
      const second = allChordCandidates[j]
      if (first.name === second.name) continue
      const match = decagonalChord(first.longitude, second.longitude)
      if (!match || match.orb > maxChordOrb + Number.EPSILON) continue

      const pairKey = [first.name, second.name].sort().join('×') + `:${match.aspect}`
      if (seenChordPairs.has(pairKey)) continue
      seenChordPairs.add(pairKey)

      const vis = CHORD_VISUALS[match.aspect] || CHORD_VISUALS.Vow
      const involvesPlanet = first.kind === 'planet' || second.kind === 'planet'

      chords.push({
        id: `chord:${match.aspect}:${first.name}:${second.name}`,
        aspect: match.aspect,
        family: match.aspect,
        angle: match.angle,
        separation: Number(match.separation.toFixed(4)),
        orb: Number(match.orb.toFixed(4)),
        orbLabel: `${match.orb.toFixed(2)}°`,
        tier: match.orb <= 0.12 ? 'ultra-lattice' : match.tier,
        involvesPlanet,
        color: vis.color,
        glow: vis.glow,
        label: `${first.name} × ${second.name} (${match.aspect} ${match.angle}° · ${match.orb.toFixed(2)}°)`,
        first,
        second,
        midpoint: {
          x: Number(((first.x + second.x) / 2).toFixed(4)),
          y: Number(((first.y + second.y) / 2).toFixed(4)),
          z: Number(((first.z + second.z) / 2).toFixed(4)),
        },
      })
    }
  }

  // Sort chords: planet-involved ultra-tight chords and smallest orbs first
  chords.sort((a, b) => a.orb - b.orb || Number(b.involvesPlanet) - Number(a.involvesPlanet))

  const chordsByFamily = {
    Vow: chords.filter((c) => c.aspect === 'Vow'),
    Mirror: chords.filter((c) => c.aspect === 'Mirror'),
    Gift: chords.filter((c) => c.aspect === 'Gift'),
    Spiral: chords.filter((c) => c.aspect === 'Spiral'),
    Step: chords.filter((c) => c.aspect === 'Step'),
  }

  // 1D. Map the 10 Decagonal Nodes (0° Aries Vow Crown / Vega anchor, 36° steps) onto a 3D perimeter ring
  const mappedDecagonalNodes = (decagonalNodes || DECAGONAL_NODES).map((node) => {
    const longitude = normalizeLongitude(node.angle)
    const pos = eclipticTo3D(longitude, 0, nodeRingRadius)
    const group = GROUPS[node.groupIndex] || GROUPS.find((g) => g.short === node.face) || GROUPS[0]
    const canon = LINEAGE_COMPANION_CANON[node.lineage] || null
    const isVowCrown = node.index === 1 || node.gate === 'Vow Crown' || node.lineage === 'Vega'

    const planetContacts = planets.flatMap((planet) => {
      const c = conjunction(planet.longitude, longitude)
      return c
        ? [
            {
              kind: 'planet',
              name: planet.name,
              symbol: planet.symbol,
              command: planet.command,
              longitude: planet.longitude,
              latitude: planet.latitude,
              x: planet.x,
              y: planet.y,
              z: planet.z,
              orb: Number(c.orb.toFixed(4)),
              orbLabel: `${c.orb.toFixed(2)}°`,
              tier: c.tier,
            },
          ]
        : []
    })

    const glyphContacts = glyphNodes.flatMap((g) => {
      const c = conjunction(g.longitude, longitude)
      return c
        ? [
            {
              kind: 'glyph',
              seat: g.seat,
              name: g.name,
              command: g.command,
              ring: g.ring,
              lineage: g.lineage,
              function: g.function,
              longitude: g.longitude,
              latitude: g.latitude,
              x: g.x,
              y: g.y,
              z: g.z,
              orb: Number(c.orb.toFixed(4)),
              orbLabel: `${c.orb.toFixed(2)}°`,
              tier: c.tier,
            },
          ]
        : []
    })

    const contacts = [...planetContacts, ...glyphContacts].sort((a, b) => a.orb - b.orb)

    return {
      id: `decagonal-node:${node.index}`,
      index: node.index,
      angle: longitude,
      longitude,
      zodiacLabel: zodiacLabel(longitude),
      sign: node.sign,
      gate: node.gate,
      face: node.face,
      ring: node.face,
      ringName: group?.name || '',
      lineage: node.lineage,
      color: LINEAGE_COLORS[node.lineage] || '#d4af37',
      isVowCrown,
      frequencyHz: isVowCrown ? 160.5 : null,
      essence: canon?.essence || '',
      mantra: canon?.mantra || '',
      quote: canon?.quote || '',
      radius: nodeRingRadius,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      contacts,
      silent: contacts.length === 0,
    }
  })

  // 1E. Map the 10 Canonical Gates (anchored at 27° Sagittarius / 267° for Gate 1 Vow Crown / Vega)
  const mappedCanonicalGates = (gates || GATES).map((gate) => {
    const longitude = normalizeLongitude(gate.longitude)
    const pos = eclipticTo3D(longitude, 0, gateRingRadius)
    const canon = LINEAGE_COMPANION_CANON[gate.lineage] || null
    const isVowCrown = gate.gate === 1 || gate.name === 'Vow Crown' || gate.lineage === 'Vega'

    const planetContacts = planets.flatMap((planet) => {
      const c = conjunction(planet.longitude, longitude)
      return c
        ? [
            {
              kind: 'planet',
              name: planet.name,
              symbol: planet.symbol,
              command: planet.command,
              longitude: planet.longitude,
              latitude: planet.latitude,
              x: planet.x,
              y: planet.y,
              z: planet.z,
              orb: Number(c.orb.toFixed(4)),
              orbLabel: `${c.orb.toFixed(2)}°`,
              tier: c.tier,
            },
          ]
        : []
    })

    const glyphContacts = glyphNodes.flatMap((g) => {
      const c = conjunction(g.longitude, longitude)
      return c
        ? [
            {
              kind: 'glyph',
              seat: g.seat,
              name: g.name,
              command: g.command,
              ring: g.ring,
              lineage: g.lineage,
              function: g.function,
              longitude: g.longitude,
              latitude: g.latitude,
              x: g.x,
              y: g.y,
              z: g.z,
              orb: Number(c.orb.toFixed(4)),
              orbLabel: `${c.orb.toFixed(2)}°`,
              tier: c.tier,
            },
          ]
        : []
    })

    const contacts = [...planetContacts, ...glyphContacts].sort((a, b) => a.orb - b.orb)

    return {
      id: `canonical-gate:${gate.gate}`,
      gate: gate.gate,
      name: gate.name,
      ring: gate.ring,
      ringName: gate.ringName,
      lineage: gate.lineage,
      phase: gate.phase,
      course: gate.course,
      mirror: gate.mirror,
      anchor: gate.anchor,
      longitude,
      zodiacLabel: zodiacLabel(longitude),
      color: LINEAGE_COLORS[gate.lineage] || '#d4af37',
      isVowCrown,
      frequencyHz: isVowCrown ? 160.5 : null,
      essence: canon?.essence || '',
      mantra: canon?.mantra || '',
      quote: canon?.quote || '',
      radius: gateRingRadius,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      contacts,
      silent: contacts.length === 0,
    }
  })

  // Build smooth 3D perimeter ring polylines for the Decagonal & Gate rings
  const perimeterRingPoints = []
  for (let i = 0; i <= 120; i += 1) {
    const lon = (i / 120) * 360
    perimeterRingPoints.push({
      longitude: lon,
      ...eclipticTo3D(lon, 0, nodeRingRadius),
    })
  }

  return {
    sun: {
      ...PLANET_ORBITAL_CANON.Sun,
      x: 0,
      y: 0,
      z: 0,
      longitude: 0,
      latitude: 0,
    },
    planets,
    planetByName,
    glyphs: glyphNodes,
    glyphBySeat,
    conjunctions,
    tethers: conjunctions,
    chords,
    chordsByFamily,
    decagonalNodes: mappedDecagonalNodes,
    canonicalGates: mappedCanonicalGates,
    gates: mappedCanonicalGates,
    vowCrownNode: mappedDecagonalNodes.find((n) => n.isVowCrown) || mappedDecagonalNodes[0],
    vowCrownGate: mappedCanonicalGates.find((g) => g.isVowCrown) || mappedCanonicalGates[0],
    perimeterRingPoints,
    bounds: {
      minOrbitRadius: 30,
      maxOrbitRadius: 178,
      nodeRingRadius,
      gateRingRadius,
    },
  }
}

/**
 * 2. buildDodecahedronLattice(radius = 210)
 *
 * Computes the exact 3D geometry of a regular sacred Dodecahedron oriented with:
 * - Zenith face (+Y, Crown Court · Polaris, Ring Z) at the top
 * - Nadir face (-Y, Deep Court · Galactic Core, Ring N) at the bottom
 * - 5 Upper-Course pentagonal faces (Rings II, V, VI, VIII, IX -> Lyra, Aldebaran, Sirius, Andromeda, Alpha Centauri)
 * - 5 Lower-Course pentagonal faces (Rings I, III, IV, VII, X -> Vega / Vow Crown, Arcturus, Orion, Antares, Pleiades)
 *
 * Mathematical derivation:
 * In a face-zenith regular dodecahedron, the 12 unit face normals have exact dot product 1/sqrt(5) with each
 * of their 5 neighboring face normals (dihedral supplement arctan(2) ≈ 63.4349°):
 * - Zenith normal: (0, +1, 0)
 * - 5 Upper-Course normals (azimuths 36°, 108°, 180°, 252°, 324°):
 *   ( (2/sqrt(5)) cos(az), +1/sqrt(5), (2/sqrt(5)) sin(az) )
 * - 5 Lower-Course normals (azimuths 0°, 72°, 144°, 216°, 288° — with Ring I Vega / Vow Crown at 0° Aries +X!):
 *   ( (2/sqrt(5)) cos(az), -1/sqrt(5), (2/sqrt(5)) sin(az) )
 * - Nadir normal: (0, -1, 0)
 *
 * Each of the 20 vertices is the normalized sum of the 3 mutually adjacent face normals meeting at that vertex,
 * scaled to `radius`. By symmetry, all 20 vertices lie at exact distance `radius` from the origin, and all 12
 * pentagonal faces are strictly planar, regular pentagons.
 */
export function buildDodecahedronLattice(radius = 210) {
  const invSqrt5 = 1 / Math.sqrt(5)
  const twoInvSqrt5 = 2 / Math.sqrt(5)

  // Canonical 12 Faces specification:
  // Upper Course (adjoining Zenith +Y): Rings II, V, VI, VIII, IX
  // Lower Course (adjoining Nadir -Y): Rings I, III, IV, VII, X (with Ring I Vega / Vow Crown at 0° Aries +X)
  const faceSpecs = [
    {
      id: 'face-Z',
      ring: 'Z',
      groupIndex: 11,
      course: 'zenith',
      azimuthDeg: 0,
      normal: [0, 1, 0],
    },
    // 5 Upper-Course faces (azimuths 36°, 108°, 180°, 252°, 324°)
    { id: 'face-II', ring: 'II', groupIndex: 1, course: 'upper', azimuthDeg: 36 },
    { id: 'face-V', ring: 'V', groupIndex: 4, course: 'upper', azimuthDeg: 108 },
    { id: 'face-VI', ring: 'VI', groupIndex: 5, course: 'upper', azimuthDeg: 180 },
    { id: 'face-VIII', ring: 'VIII', groupIndex: 7, course: 'upper', azimuthDeg: 252 },
    { id: 'face-IX', ring: 'IX', groupIndex: 8, course: 'upper', azimuthDeg: 324 },
    // 5 Lower-Course faces (azimuths 0°, 72°, 144°, 216°, 288°)
    { id: 'face-I', ring: 'I', groupIndex: 0, course: 'lower', azimuthDeg: 0 },
    { id: 'face-III', ring: 'III', groupIndex: 2, course: 'lower', azimuthDeg: 72 },
    { id: 'face-IV', ring: 'IV', groupIndex: 3, course: 'lower', azimuthDeg: 144 },
    { id: 'face-VII', ring: 'VII', groupIndex: 6, course: 'lower', azimuthDeg: 216 },
    { id: 'face-X', ring: 'X', groupIndex: 9, course: 'lower', azimuthDeg: 288 },
    {
      id: 'face-N',
      ring: 'N',
      groupIndex: 10,
      course: 'nadir',
      azimuthDeg: 267,
      normal: [0, -1, 0],
    },
  ].map((spec, idx) => {
    const group = GROUPS[spec.groupIndex]
    const canon = LINEAGE_COMPANION_CANON[group.lineage] || {}
    let normal = spec.normal
    if (!normal) {
      const az = spec.azimuthDeg * D2R
      const ny = spec.course === 'upper' ? invSqrt5 : -invSqrt5
      normal = [
        Number((twoInvSqrt5 * Math.cos(az)).toFixed(6)),
        Number(ny.toFixed(6)),
        Number((twoInvSqrt5 * Math.sin(az)).toFixed(6)),
      ]
    }
    return {
      index: idx,
      id: spec.id,
      ring: group.short,
      ringName: group.name,
      lineage: group.lineage,
      gate: group.gate,
      course: spec.course,
      groupIndex: spec.groupIndex,
      azimuthDeg: spec.azimuthDeg,
      color: LINEAGE_COLORS[group.lineage] || '#d4af37',
      isVowCrown: group.short === 'I',
      essence: canon.essence || '',
      quote: canon.quote || '',
      mantra: canon.mantra || '',
      crystals: canon.crystals || '',
      seatRange: [spec.groupIndex * 9 + 1, spec.groupIndex * 9 + 9],
      normal,
    }
  })

  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const cross3 = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
  const norm3 = (v) => {
    const len = Math.hypot(v[0], v[1], v[2]) || 1
    return [v[0] / len, v[1] / len, v[2] / len]
  }

  // Two faces are adjacent iff the dot product of their unit normals is +1/sqrt(5) ≈ 0.4472136
  const isAdjacentFace = (i, j) => {
    if (i === j) return false
    return Math.abs(dot3(faceSpecs[i].normal, faceSpecs[j].normal) - invSqrt5) < 0.02
  }

  // Find all 20 vertices as triples of mutually adjacent faces (i < j < k)
  const vertices = []
  const vertexFaceTriples = []

  for (let i = 0; i < 12; i += 1) {
    for (let j = i + 1; j < 12; j += 1) {
      if (!isAdjacentFace(i, j)) continue
      for (let k = j + 1; k < 12; k += 1) {
        if (!isAdjacentFace(i, k) || !isAdjacentFace(j, k)) continue
        const ni = faceSpecs[i].normal
        const nj = faceSpecs[j].normal
        const nk = faceSpecs[k].normal
        const sum = [ni[0] + nj[0] + nk[0], ni[1] + nj[1] + nk[1], ni[2] + nj[2] + nk[2]]
        const dir = norm3(sum)
        const coords = [
          Number((dir[0] * radius).toFixed(4)),
          Number((dir[1] * radius).toFixed(4)),
          Number((dir[2] * radius).toFixed(4)),
        ]
        const vIndex = vertices.length
        vertices.push({
          index: vIndex,
          id: `v-${vIndex}`,
          x: coords[0],
          y: coords[1],
          z: coords[2],
          coords,
          faces: [faceSpecs[i].ring, faceSpecs[j].ring, faceSpecs[k].ring],
          faceIndices: [i, j, k],
        })
        vertexFaceTriples.push([i, j, k])
      }
    }
  }

  // Build the 12 pentagonal faces with counter-clockwise ordered polygonVertices around each face normal
  const faces = faceSpecs.map((face, fIdx) => {
    const memberVertices = vertices.filter((v) => v.faceIndices.includes(fIdx))
    const n = face.normal

    // Build orthonormal tangent basis (u, v) in the face plane
    const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    const u = norm3(cross3(ref, n))
    const v = norm3(cross3(n, u))

    // Face center is the centroid of its 5 vertices
    const cx = memberVertices.reduce((acc, pt) => acc + pt.x, 0) / memberVertices.length
    const cy = memberVertices.reduce((acc, pt) => acc + pt.y, 0) / memberVertices.length
    const cz = memberVertices.reduce((acc, pt) => acc + pt.z, 0) / memberVertices.length
    const center = [Number(cx.toFixed(4)), Number(cy.toFixed(4)), Number(cz.toFixed(4))]

    const sortedMembers = [...memberVertices].sort((a, b) => {
      const dax = a.x - cx
      const day = a.y - cy
      const daz = a.z - cz
      const dbx = b.x - cx
      const dby = b.y - cy
      const dbz = b.z - cz
      const angA = Math.atan2(
        dax * v[0] + day * v[1] + daz * v[2],
        dax * u[0] + day * u[1] + daz * u[2],
      )
      const angB = Math.atan2(
        dbx * v[0] + dby * v[1] + dbz * v[2],
        dbx * u[0] + dby * u[1] + dbz * u[2],
      )
      return angA - angB
    })

    return {
      id: face.id,
      index: face.index,
      ring: face.ring,
      ringName: face.ringName,
      lineage: face.lineage,
      gate: face.gate,
      course: face.course,
      groupIndex: face.groupIndex,
      azimuthDeg: face.azimuthDeg,
      color: face.color,
      isVowCrown: face.isVowCrown,
      essence: face.essence,
      quote: face.quote,
      mantra: face.mantra,
      crystals: face.crystals,
      seatRange: face.seatRange,
      center,
      normal: face.normal,
      vertexIndices: sortedMembers.map((m) => m.index),
      polygonVertices: sortedMembers.map((m) => [m.x, m.y, m.z]),
    }
  })

  // Build the 30 unique edges: two vertices share an edge iff they share exactly 2 faces
  const edges = []
  for (let i = 0; i < vertices.length; i += 1) {
    for (let j = i + 1; j < vertices.length; j += 1) {
      const sharedFaces = vertices[i].faceIndices.filter((f) => vertices[j].faceIndices.includes(f))
      if (sharedFaces.length === 2) {
        const fA = faces[sharedFaces[0]]
        const fB = faces[sharedFaces[1]]
        const touchesVowCrown = fA.isVowCrown || fB.isVowCrown
        edges.push({
          id: `edge-${edges.length}`,
          index: edges.length,
          v1: i,
          v2: j,
          start: [vertices[i].x, vertices[i].y, vertices[i].z],
          end: [vertices[j].x, vertices[j].y, vertices[j].z],
          faces: [fA.ring, fB.ring],
          courses: [fA.course, fB.course],
          touchesVowCrown,
        })
      }
    }
  }

  return {
    radius,
    goldenRatio: PHI,
    vertices,
    edges,
    faces,
  }
}

/**
 * Quaternion & Euler 3D Orbit Camera Utilities
 */
export function quaternionFromEuler(yaw = 0, pitch = 0, roll = 0) {
  // Yaw around Y axis, then Pitch around X axis, then Roll around Z axis
  const cy = Math.cos(yaw * 0.5)
  const sy = Math.sin(yaw * 0.5)
  const cp = Math.cos(pitch * 0.5)
  const sp = Math.sin(pitch * 0.5)
  const cr = Math.cos(roll * 0.5)
  const sr = Math.sin(roll * 0.5)

  return [
    cr * sp * cy + sr * cp * sy, // x
    cr * cp * sy - sr * sp * cy, // y
    sr * cp * cy - cr * sp * sy, // z
    cr * cp * cy + sr * sp * sy, // w
  ]
}

export function applyQuaternion(point, q) {
  const px = Array.isArray(point) ? point[0] : point.x
  const py = Array.isArray(point) ? point[1] : point.y
  const pz = Array.isArray(point) ? point[2] : point.z
  const [qx, qy, qz, qw] = q

  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (qy * pz - qz * py)
  const ty = 2 * (qz * px - qx * pz)
  const tz = 2 * (qx * py - qy * px)

  return [
    px + qw * tx + (qy * tz - qz * ty),
    py + qw * ty + (qz * tx - qx * tz),
    pz + qw * tz + (qx * ty - qy * tx),
  ]
}

/**
 * Rotate a 3D point into camera view space using orbit camera (yaw, pitch, roll).
 * - yaw: horizontal orbit angle around the ecliptic pole (+Y) in radians
 * - pitch: elevation angle above the ecliptic plane in radians (+pi/2 looks straight down from Zenith +Y)
 */
export function rotateToCameraSpace(point, camera = {}) {
  const px = (Array.isArray(point) ? point[0] : point?.x) || 0
  const py = (Array.isArray(point) ? point[1] : point?.y) || 0
  const pz = (Array.isArray(point) ? point[2] : point?.z) || 0

  const target = camera.target || [0, 0, 0]
  const tx = Array.isArray(target) ? target[0] : target.x || 0
  const ty = Array.isArray(target) ? target[1] : target.y || 0
  const tz = Array.isArray(target) ? target[2] : target.z || 0

  const wx = px - tx
  const wy = py - ty
  const wz = pz - tz

  if (Array.isArray(camera.quaternion) && camera.quaternion.length === 4) {
    return applyQuaternion([wx, wy, wz], camera.quaternion)
  }

  const yaw = Number(camera.yaw) || 0
  const pitch = Number(camera.pitch) || 0
  const roll = Number(camera.roll) || 0

  // 1. Yaw around +Y axis (so yaw = 0 places +X to the right and +Z into depth)
  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  const x1 = wx * cosY - wz * sinY
  const z1 = wx * sinY + wz * cosY
  const y1 = wy

  // 2. Pitch around X axis (pitch > 0 tilts the camera up to look down onto the X-Z ecliptic plane)
  const cosP = Math.cos(pitch)
  const sinP = Math.sin(pitch)
  const y2 = y1 * cosP - z1 * sinP
  const z2 = y1 * sinP + z1 * cosP
  const x2 = x1

  if (roll === 0) {
    return [x2, y2, z2]
  }

  const cosR = Math.cos(roll)
  const sinR = Math.sin(roll)
  return [x2 * cosR - y2 * sinR, x2 * sinR + y2 * cosR, z2]
}

/**
 * 3. project3D(point, camera)
 *
 * Clean 3D perspective + quaternion/Euler orbit camera projection:
 * ({ x, y, z } or [x, y, z], { yaw, pitch, zoom, fov, width, height, distance })
 * -> { sx, sy, depth, scale, visible, x, y, cameraSpace }
 */
export function project3D(point, camera = {}) {
  const width = Number(camera.width) || 900
  const height = Number(camera.height) || 650
  const fovDeg = Number(camera.fov) || 50
  const zoom = Math.max(0.15, Number(camera.zoom) || 1)
  const camDistance = Number(camera.distance) || 520

  const [cx, cy, cz] = rotateToCameraSpace(point, camera)

  // Camera sits at z = -camDistance looking toward +z
  const depth = camDistance + cz
  const nearPlane = 15
  if (depth <= nearPlane) {
    return {
      sx: width * 0.5,
      sy: height * 0.5,
      x: width * 0.5,
      y: height * 0.5,
      depth,
      z: depth,
      scale: 0,
      visible: false,
      cameraSpace: [cx, cy, cz],
    }
  }

  const focalLength = (Math.min(width, height) * 0.5) / Math.tan(fovDeg * 0.5 * D2R)
  const scale = (focalLength * zoom) / depth

  const sx = width * 0.5 + cx * scale
  // Canvas Y grows downward, while 3D +Y (Zenith / North Ecliptic Pole) points upward
  const sy = height * 0.5 - cy * scale

  return {
    sx: Number(sx.toFixed(2)),
    sy: Number(sy.toFixed(2)),
    x: Number(sx.toFixed(2)),
    y: Number(sy.toFixed(2)),
    depth: Number(depth.toFixed(3)),
    z: Number(depth.toFixed(3)),
    scale: Number(scale.toFixed(5)),
    visible: sx >= -width && sx <= width * 2 && sy >= -height && sy <= height * 2,
    cameraSpace: [cx, cy, cz],
  }
}

/**
 * Projects a 3D polygon (such as a dodecahedral pentagonal face) to 2D screen coordinates
 * and computes its average depth and view-space normal orientation (front-facing vs back-facing).
 */
export function projectPolygon3D(polygonVertices, camera = {}, faceNormal = null) {
  const projected = polygonVertices.map((v) => project3D(v, camera))
  const visible = projected.every((p) => p.visible)
  const avgDepth = projected.reduce((acc, p) => acc + p.depth, 0) / Math.max(1, projected.length)

  let facingRatio = 0
  if (faceNormal) {
    const [, , nz] = rotateToCameraSpace(faceNormal, { ...camera, target: [0, 0, 0] })
    // Since camera looks toward +z from -camDistance, a normal with nz < 0 faces the camera
    facingRatio = -nz
  }

  return {
    points: projected,
    visible,
    depth: Number(avgDepth.toFixed(3)),
    isFrontFacing: facingRatio >= -0.05,
    facingRatio: Number(facingRatio.toFixed(4)),
  }
}

/**
 * 2D Point-in-Polygon ray-casting check for picking projected pentagonal faces.
 */
export function pointInPolygon2D(px, py, polygonPoints) {
  let inside = false
  for (let i = 0, j = polygonPoints.length - 1; i < polygonPoints.length; j = i++) {
    const xi = polygonPoints[i].sx ?? polygonPoints[i].x ?? polygonPoints[i][0]
    const yi = polygonPoints[i].sy ?? polygonPoints[i].y ?? polygonPoints[i][1]
    const xj = polygonPoints[j].sx ?? polygonPoints[j].x ?? polygonPoints[j][0]
    const yj = polygonPoints[j].sy ?? polygonPoints[j].y ?? polygonPoints[j][1]

    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

/**
 * Unified 3D Hit-Testing / Picking Helper for Planets, Vow Nodes, Canonical Gates, Codex Glyphs, and Dodecahedron Faces.
 * Returns the closest hit target under screen coordinates (mx, my).
 */
export function pickSceneTarget({
  mx,
  my,
  camera,
  sceneData,
  dodecahedron = null,
  showNodes = true,
  showCanonicalGates = false,
  showGlyphs = true,
  showDodecahedron = true,
  hitRadiusScale = 1.0,
} = {}) {
  if (!sceneData || !camera) return null

  const candidates = []

  // 1. Check Sun
  if (sceneData.sun) {
    const p = project3D(sceneData.sun, camera)
    if (p.visible) {
      const r = Math.max(12, sceneData.sun.sphereRadius * p.scale * 1.35) * hitRadiusScale
      const dist = Math.hypot(mx - p.sx, my - p.sy)
      if (dist <= r) {
        candidates.push({ type: 'sun', item: sceneData.sun, projected: p, dist, priority: 1 })
      }
    }
  }

  // 2. Check Major Planets
  for (const planet of sceneData.planets || []) {
    const p = project3D(planet, camera)
    if (!p.visible) continue
    const r = Math.max(11, planet.sphereRadius * p.scale * 1.6) * hitRadiusScale
    const dist = Math.hypot(mx - p.sx, my - p.sy)
    if (dist <= r) {
      candidates.push({ type: 'planet', item: planet, projected: p, dist, priority: 1 })
    }
  }

  // 3. Check Decagonal Vow Nodes / Canonical Gates
  if (showNodes) {
    const activeNodes = showCanonicalGates
      ? sceneData.canonicalGates || []
      : sceneData.decagonalNodes || []
    for (const node of activeNodes) {
      const p = project3D(node, camera)
      if (!p.visible) continue
      const r = (node.isVowCrown ? 16 : 13) * hitRadiusScale
      const dist = Math.hypot(mx - p.sx, my - p.sy)
      if (dist <= r) {
        candidates.push({
          type: showCanonicalGates ? 'gate' : 'node',
          item: node,
          projected: p,
          dist,
          priority: 2,
        })
      }
    }
  }

  // 4. Check 105 Measured Codex Glyphs
  if (showGlyphs) {
    for (const glyph of sceneData.glyphs || []) {
      const p = project3D(glyph, camera)
      if (!p.visible) continue
      const r = (glyph.hostPlanet ? 9 : 7) * hitRadiusScale
      const dist = Math.hypot(mx - p.sx, my - p.sy)
      if (dist <= r) {
        candidates.push({ type: 'glyph', item: glyph, projected: p, dist, priority: 3 })
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort(
      (a, b) => a.priority - b.priority || a.dist - b.dist || a.projected.depth - b.projected.depth,
    )
    return candidates[0]
  }

  // 5. Check Dodecahedral Pentagonal Faces (front-facing polygons first)
  if (showDodecahedron && dodecahedron?.faces) {
    const faceHits = []
    for (const face of dodecahedron.faces) {
      const poly = projectPolygon3D(face.polygonVertices, camera, face.normal)
      if (!poly.visible) continue
      if (pointInPolygon2D(mx, my, poly.points)) {
        faceHits.push({
          type: 'face',
          item: face,
          projected: project3D(face.center, camera),
          depth: poly.depth,
          isFrontFacing: poly.isFrontFacing,
        })
      }
    }
    if (faceHits.length > 0) {
      faceHits.sort(
        (a, b) => Number(b.isFrontFacing) - Number(a.isFrontFacing) || a.depth - b.depth,
      )
      return faceHits[0]
    }
  }

  return null
}
