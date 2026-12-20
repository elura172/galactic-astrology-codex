import { fetchEphemerisBatches, horizonsUrl, mapConcurrent, parseHorizonsPlacement } from '../src/ephemeris-client.js'

// Fixture glyph longitudes (golden-angle spread) — used when the ephemeris service is unreachable.
// Keyed by catalogue command, not name, so seam seats stay distinct downstream.
export function fixtureLongitudes(glyphs) {
  const lonByName = new Map()
  const placements = []
  const seen = new Set()
  glyphs.forEach(g => {
    const longitude = (g.number * 137.50776405) % 360
    if (!lonByName.has(g.name)) lonByName.set(g.name, longitude)
    const command = g.catalogueId?.horizonsCommand
    if (command && !seen.has(command)) {
      seen.add(command)
      placements.push({ command, name: g.name, longitude })
    }
  })
  return withPlacements(lonByName, placements)
}

// The interface reads the returned Map directly (name → longitude), while the
// reading pass needs catalogue commands to reach seat-level joins. Carry both
// rather than making the caller choose.
function withPlacements(lonByName, placements) {
  Object.defineProperty(lonByName, 'placements', { value: placements, enumerable: false })
  return lonByName
}

// The repo's own service protocol (server/server.js): POST { timestamp, bodies:[{command,name,seat}], frame }
export function uniqueBodies(glyphs) {
  const byCommand = new Map()
  glyphs.forEach(g => {
    const num = g.catalogue.match(/\((\d+)\)/)?.[1]
    if (num && !byCommand.has(num)) byCommand.set(num, { command: num + ';', name: g.name })
  })
  return [...byCommand.values()]
}

// `onProgress` matters more than it looks: a reading is 96 bodies in twelve
// round trips, and on a cold service that is 10-20 seconds. Without it the
// service path reports nothing at all while it works — the direct path had
// progress, the one actually used did not.
export async function fetchGlyphLongitudes(glyphs, timestamp, endpoint, onProgress = () => {}, frame = 'heliocentric') {
  const bodies = uniqueBodies(glyphs)
  const lonByName = new Map()
  const placements = []
  onProgress({ completed: 0, total: bodies.length })
  const result = await fetchEphemerisBatches({
    timestamp,
    bodies,
    frame,
    batchSize: 8,
    endpoint,
    onProgress: ({ completed, total }) => onProgress({ completed, total }),
  })
  result.placements.forEach(p => {
    if (!lonByName.has(p.name)) lonByName.set(p.name, p.longitude)
    placements.push({ command: p.command, name: p.name, longitude: p.longitude, latitude: p.latitude })
  })
  return withPlacements(lonByName, placements)
}

// Direct fetch of all unique glyph bodies, cached per body+instant in localStorage.
// NOT reachable from a browser (Horizons returns no CORS headers), but works in Node / native shells.
export async function fetchGlyphLongitudesDirect(glyphs, timestamp, onProgress = () => {}, frame = 'heliocentric') {
  const bodies = uniqueBodies(glyphs)
  const iso = new Date(timestamp).toISOString()
  const lonByName = new Map()
  const placements = []
  let done = 0
  await mapConcurrent(bodies, 3, async body => {
    const key = 'glcx_eph_' + body.command + '|' + iso + '|' + frame
    let placement
    try { placement = JSON.parse(localStorage.getItem(key)) } catch (e) { placement = null }
    if (!placement) {
      const res = await fetch(horizonsUrl(body.command, iso, frame), { signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error('Horizons HTTP ' + res.status)
      placement = parseHorizonsPlacement(await res.json())
      try { localStorage.setItem(key, JSON.stringify(placement)) } catch (e) { /* cache full — proceed uncached */ }
    }
    if (!lonByName.has(body.name)) lonByName.set(body.name, placement.longitude)
    placements.push({ command: body.command, name: body.name, longitude: placement.longitude, latitude: placement.latitude })
    onProgress({ completed: ++done, total: bodies.length })
  })
  return withPlacements(lonByName, placements)
}
