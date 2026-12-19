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

export async function fetchEphemerisInBatches({
  timestamp,
  bodies,
  center = 'geocentric',
  batchSize = 8,
  signal,
  fetcher = fetch,
  endpoint = '/api/ephemeris',
  onProgress = () => {},
  attempts = 3,
  timeoutMs = 30000,
  baseDelayMs = 400,
}) {
  const sleepWithSignal = (ms) => {
    if (ms <= 0) return Promise.resolve()
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException('The ephemeris calculation was cancelled.', 'AbortError'))
        return
      }
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      }, ms)
      function onAbort() {
        clearTimeout(timer)
        reject(new DOMException('The ephemeris calculation was cancelled.', 'AbortError'))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
    })
  }

  const createAttemptSignal = () => {
    if (typeof AbortSignal?.timeout === 'function') {
      const timeoutSignal = AbortSignal.timeout(timeoutMs)
      if (!signal) return { signal: timeoutSignal, cleanup: () => {} }
      if (typeof AbortSignal?.any === 'function') {
        return { signal: AbortSignal.any([signal, timeoutSignal]), cleanup: () => {} }
      }
    }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      controller.abort(new DOMException('The ephemeris request timed out.', 'TimeoutError'))
    }, timeoutMs)
    const onAbort = () => controller.abort(signal.reason || new DOMException('The ephemeris calculation was cancelled.', 'AbortError'))
    signal?.addEventListener('abort', onAbort, { once: true })
    return {
      signal: controller.signal,
      cleanup: () => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onAbort)
      },
    }
  }

  const placements = []
  for (let start = 0; start < bodies.length; start += batchSize) {
    if (signal?.aborted) throw new DOMException('The ephemeris calculation was cancelled.', 'AbortError')
    const batch = bodies.slice(start, start + batchSize)
    let result
    let lastError
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      if (signal?.aborted) throw new DOMException('The ephemeris calculation was cancelled.', 'AbortError')
      if (attempt > 0) {
        const expDelay = baseDelayMs * 2 ** (attempt - 1)
        const delayMs = Math.round(expDelay * (0.5 + Math.random() * 0.5))
        await sleepWithSignal(delayMs)
      }
      const attemptControl = createAttemptSignal()
      try {
        const response = await fetcher(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: attemptControl.signal,
          body: JSON.stringify({ timestamp, bodies: batch, center }),
        })
        let parsed = null
        try {
          parsed = await response.json()
        } catch {
          parsed = null
        }
        if (response.ok) {
          if (!parsed || !Array.isArray(parsed.placements)) {
            throw new Error('The ephemeris returned an invalid response.')
          }
          result = parsed
          break
        }
        const status = response.status
        const message = parsed?.error || (status ? `The ephemeris could not be opened (HTTP ${status}).` : 'The ephemeris could not be opened.')
        const error = new Error(message)
        error.status = status
        error.final = typeof status === 'number' && status !== 408 && status !== 429 && status < 500
        throw error
      } catch (error) {
        if (signal?.aborted) {
          throw error?.name === 'AbortError' ? error : new DOMException('The ephemeris calculation was cancelled.', 'AbortError')
        }
        if (error?.final) throw error
        lastError = error
      } finally {
        attemptControl.cleanup()
      }
    }
    if (!result) throw lastError || new Error('The ephemeris could not be opened.')
    placements.push(...result.placements)
    onProgress({ completed: placements.length, total: bodies.length, placements: [...placements] })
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
