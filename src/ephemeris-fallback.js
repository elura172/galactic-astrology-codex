import { HELIOCENTRIC_MAJOR_BODIES, MAJOR_BODIES } from './chart.js'
import { fetchEphemerisInBatches, placementsBySeat, uniqueMeasuredBodies } from './sky.js'
import { computeInstantSky } from './instant-ephemeris.js'

export const LIVE_HORIZONS_SOURCE = 'NASA/JPL Horizons Ephemeris'

/**
 * Formats an accurate ephemeris source label when offline fallback is active,
 * distinguishing between matched cached JPL epoch anchors, multi-epoch
 * Keplerian propagation, and Keplerian-only major planet positions.
 */
export function formatFallbackSourceLabel(glyphPlacements, instantSource = '') {
  const anchoredCount = glyphPlacements?.size || 0
  if (anchoredCount > 0) {
    if (instantSource && /keplerian/i.test(instantSource)) {
      return `Offline Multi-Epoch Keplerian (${anchoredCount} bodies + major planets)`
    }
    return `Offline JPL Epoch Anchors (${anchoredCount} anchored bodies + major planets)`
  }
  return 'Offline Keplerian Major Planets Only (unanchored epoch)'
}

/**
 * Resolves sky ephemeris placements, attempting live NASA/JPL Horizons first
 * when engine === 'horizons' and automatically falling back to computeInstantSky
 * on any non-AbortError failure.
 */
export async function resolveSkyEphemeris({
  engine = 'horizons',
  glyphs,
  instant,
  persp = 'geocentric',
  signal,
  onProgress,
  fetchHorizons = fetchEphemerisInBatches,
  computeInstant = computeInstantSky,
}) {
  const isHelio = persp === 'heliocentric'

  if (engine === 'horizons') {
    const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
    const bodies = [...uniqueMeasuredBodies(glyphs), ...majorBodies]
    try {
      const result = await fetchHorizons({
        timestamp: instant,
        bodies,
        center: persp,
        signal,
        onProgress,
      })
      const glyphPlacements = placementsBySeat(result.placements, glyphs)
      const majorPlacements = result.placements
        .filter(p => majorBodies.some(b => b.command === p.command))
        .map(p => {
          const meta = majorBodies.find(b => b.command === p.command)
          return { ...p, symbol: meta?.symbol || '✦' }
        })
      return {
        glyphPlacements,
        majorPlacements,
        sourceLabel: LIVE_HORIZONS_SOURCE,
        isOfflineFallback: false,
        ephemerisError: null,
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw err
      }
      const fallback = computeInstant({ glyphs, instant, perspective: persp })
      const errorMessage = err?.message || 'Unable to reach NASA/JPL Horizons.'
      return {
        glyphPlacements: fallback.glyphPlacements,
        majorPlacements: fallback.majorPlacements,
        sourceLabel: formatFallbackSourceLabel(fallback.glyphPlacements, fallback.source),
        isOfflineFallback: true,
        ephemerisError: errorMessage,
      }
    }
  }

  const instantResult = computeInstant({ glyphs, instant, perspective: persp })
  return {
    glyphPlacements: instantResult.glyphPlacements,
    majorPlacements: instantResult.majorPlacements,
    sourceLabel: instantResult.source,
    isOfflineFallback: false,
    ephemerisError: null,
  }
}
