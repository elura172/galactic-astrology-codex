export function uniqueMeasuredBodies(glyphs) {
  const byCommand = new Map()
  glyphs.filter(glyph => glyph.catalogueId).forEach(glyph => {
    const command = glyph.catalogueId.horizonsCommand
    if (!byCommand.has(command)) byCommand.set(command, { command, name: glyph.name })
  })
  return [...byCommand.values()]
}

export function placementsBySeat(placements, glyphs) {
  const byCommand = new Map(placements.map(placement => [placement.command, placement]))
  return new Map(glyphs.flatMap(glyph => {
    const placement = glyph.catalogueId && byCommand.get(glyph.catalogueId.horizonsCommand)
    return placement ? [[glyph.number, { ...placement, seat: glyph.number, name: glyph.name }]] : []
  }))
}

export function zodiacLabel(longitude) {
  const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
  const normalized = ((longitude % 360) + 360) % 360
  const sign = Math.floor(normalized / 30)
  return `${(normalized % 30).toFixed(2)}° ${signs[sign]}`
}

const DEFAULT_SKY_BATCH_CONCURRENCY = 4
const SKY_CACHE_LIMIT = 2000
const skyPlacementCaches = new WeakMap()

function getSkyPlacementCache(fetcher) {
  let cache = skyPlacementCaches.get(fetcher)
  if (!cache) {
    cache = new Map()
    skyPlacementCaches.set(fetcher, cache)
  }
  return cache
}

function normalizeSkyTimestamp(timestamp) {
  const date = new Date(timestamp)
  return Number.isFinite(date.getTime()) ? date.toISOString() : String(timestamp)
}

function skyCacheKey(command, isoTimestamp, center) {
  return `${command}|${isoTimestamp}|${center}`
}

function storeSkyPlacement(cache, key, placement) {
  if (cache.has(key)) cache.delete(key)
  else if (cache.size >= SKY_CACHE_LIMIT) cache.delete(cache.keys().next().value)
  cache.set(key, placement)
}

export function clearSkyPlacementCache(fetcher = fetch) {
  skyPlacementCaches.delete(fetcher)
}

export async function fetchEphemerisInBatches({
  timestamp,
  bodies,
  center = 'geocentric',
  batchSize = 8,
  concurrency = DEFAULT_SKY_BATCH_CONCURRENCY,
  signal,
  fetcher = fetch,
  endpoint = '/api/ephemeris',
  onProgress = () => {},
}) {
  if (signal?.aborted) throw new DOMException('The ephemeris calculation was cancelled.', 'AbortError')
  const isoTimestamp = normalizeSkyTimestamp(timestamp)
  const cache = getSkyPlacementCache(fetcher)
  const cachedByIndex = new Map()
  const uncachedEntries = []

  bodies.forEach((body, index) => {
    const key = skyCacheKey(body.command, isoTimestamp, center)
    const cached = cache.get(key)
    if (cached) cachedByIndex.set(index, { ...cached })
    else uncachedEntries.push({ body, index })
  })

  if (uncachedEntries.length === 0) {
    const placements = bodies.map((_, index) => cachedByIndex.get(index))
    if (bodies.length > 0) {
      onProgress({ completed: placements.length, total: bodies.length, placements: [...placements] })
    }
    return { timestamp, center, placements, source: 'NASA/JPL Horizons' }
  }

  const batches = []
  for (let start = 0; start < uncachedEntries.length; start += batchSize) {
    batches.push(uncachedEntries.slice(start, start + batchSize))
  }

  const batchResults = new Array(batches.length)
  const progressPlacements = [...cachedByIndex.values()]
  let completed = cachedByIndex.size
  let cursor = 0
  let failed = false
  const workerCount = Math.min(Math.max(1, Math.floor(concurrency)), batches.length)

  async function worker() {
    while (cursor < batches.length) {
      if (failed) return
      if (signal?.aborted) throw new DOMException('The ephemeris calculation was cancelled.', 'AbortError')
      const batchIndex = cursor++
      const batchEntries = batches[batchIndex]
      const batch = batchEntries.map(entry => entry.body)
      try {
        const response = await fetcher(endpoint, {
          method: 'POST', headers: { 'content-type': 'application/json' }, signal,
          body: JSON.stringify({ timestamp, bodies: batch, center }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'The ephemeris could not be opened.')
        const received = result.placements || []
        received.forEach(item => {
          if (item?.command) storeSkyPlacement(cache, skyCacheKey(item.command, isoTimestamp, center), { ...item })
        })
        batchResults[batchIndex] = received
        progressPlacements.push(...received)
        completed += received.length
        onProgress({ completed, total: bodies.length, placements: [...progressPlacements] })
      } catch (error) {
        failed = true
        throw error
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, worker))

  let placements
  if (cachedByIndex.size === 0) {
    placements = batchResults.flat()
  } else {
    const fetchedByIndex = new Map()
    batches.forEach((batchEntries, batchIndex) => {
      const received = batchResults[batchIndex] || []
      const byCommand = new Map(received.map(item => [item.command, item]))
      batchEntries.forEach((entry, offset) => {
        fetchedByIndex.set(entry.index, byCommand.get(entry.body.command) ?? received[offset])
      })
    })
    placements = bodies.map((_, index) => cachedByIndex.get(index) ?? fetchedByIndex.get(index)).filter(Boolean)
  }

  return { timestamp, center, placements, source: 'NASA/JPL Horizons' }
}

export function technicalRecord({ timestamp, mode, center = 'geocentric', placements, planets, angles, houses, angleConfidence }) {
  return {
    schema: 'celestial-glyphs/technical-record/v1',
    generatedAt: new Date().toISOString(),
    chart: { timestamp, mode, center, frame: center === 'heliocentric' ? 'heliocentric ecliptic-of-date' : 'apparent ecliptic-of-date', source: 'NASA/JPL Horizons' },
    countingRules: { glyphClusters: 'unique catalogue bodies', canonicalDisplay: 'all 108 seats including seams and invoked presences' },
    glyphPlacements: [...placements.values()].map(({ command, seat, name, longitude, latitude }) => ({ command, seat, name, longitude, latitude })),
    planetaryPlacements: planets.map(({ command, name, longitude, latitude }) => ({ command, name, longitude, latitude })),
    angles: angles ? { confidence: angleConfidence, ...angles } : null,
    houses: houses ? { system: 'Whole Sign', cusps: houses } : null,
  }
}
