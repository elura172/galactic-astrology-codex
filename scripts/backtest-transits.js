// Turning-Point Transit Backtest CLI for the Galactic Astrology Codex.
//
// Usage:
//   npm run backtest:transits
//   node scripts/backtest-transits.js --only=einstein,kahlo,vangogh
//
// Reuses cached natal 96-body skies from `.cache/ephemeris/` and fetches only
// the moving major planets (10 Geo + 9 Helio) for each turning-point and
// matched within-life control date from NASA/JPL Horizons.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseCodex } from '../src/codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from '../src/chart.js'
import { uniqueMeasuredBodies } from '../src/sky.js'
import { cacheKey, horizonsUrl, mapConcurrent, parseHorizonsPlacement } from '../server/horizons.js'
import { ALL_HISTORICAL_COHORTS } from '../src/backtest-cohort.js'
import {
  HISTORICAL_TURNING_POINTS,
  WITHIN_LIFE_CONTROLS,
  PRE_REGISTERED_TURNING_POINTS,
  ALL_TURNING_POINTS,
  ALL_WITHIN_LIFE_CONTROLS,
  evaluateTransitEvent,
  summarizeTransitBacktest,
  formatTransitMarkdownReport,
} from '../src/transit-backtest.js'

const EPHEMERIS_CACHE = new URL('../.cache/ephemeris/', import.meta.url)
const BACKTEST_OUT = new URL('../.cache/backtest/', import.meta.url)

await mkdir(EPHEMERIS_CACHE, { recursive: true })
await mkdir(BACKTEST_OUT, { recursive: true })

function parseArgs(argv) {
  const options = { only: null, concurrency: 3, all: false }
  for (const arg of argv) {
    if (arg.startsWith('--only=')) {
      options.only = new Set(
        arg
          .slice(7)
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      )
    } else if (arg.startsWith('--concurrency=')) {
      options.concurrency = Math.min(4, Math.max(1, Number(arg.slice(14)) || 3))
    } else if (arg === '--all') {
      options.all = true
    }
  }
  return options
}

async function fetchHorizonsBody(body, timestamp, center) {
  const key = cacheKey(body.command, timestamp, center)
  const filePath = join(EPHEMERIS_CACHE.pathname, `${key}.json`)
  try {
    const cached = JSON.parse(await readFile(filePath, 'utf8'))
    if (Number.isFinite(cached.longitude)) {
      return {
        ...cached,
        command: body.command,
        name: body.name,
        symbol: body.symbol,
        cached: true,
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  let lastError
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 900 * 2 ** (attempt - 1)))
    try {
      const response = await fetch(horizonsUrl(body.command, timestamp, center), {
        signal: AbortSignal.timeout(30000),
      })
      if (!response.ok) {
        if (response.status !== 429 && response.status < 500) {
          return { command: body.command, name: body.name, error: `HTTP ${response.status}` }
        }
        throw new Error(`HTTP ${response.status}`)
      }
      const payload = await response.json()
      const position = parseHorizonsPlacement(payload)
      const result = {
        command: body.command,
        name: body.name,
        symbol: body.symbol ?? null,
        ...position,
        timestamp: new Date(timestamp).toISOString(),
        center,
        frame:
          center === 'heliocentric' ? 'heliocentric ecliptic-of-date' : 'apparent ecliptic-of-date',
        source: 'NASA/JPL Horizons',
      }
      await writeFile(filePath, JSON.stringify(result), { mode: 0o600 })
      return { ...result, cached: false }
    } catch (error) {
      lastError = error
    }
  }
  return {
    command: body.command,
    name: body.name,
    error: lastError?.message || 'Horizons request failed',
  }
}

async function fetchBodies(bodies, timestamp, frame, concurrency) {
  const results = await mapConcurrent(bodies, concurrency, (b) =>
    fetchHorizonsBody(b, timestamp, frame),
  )
  return {
    placements: results.filter((r) => !r.error),
    failures: results.filter((r) => r.error),
    cached: results.filter((r) => r.cached).length,
    fetched: results.filter((r) => !r.cached && !r.error).length,
  }
}

const options = parseArgs(process.argv.slice(2))
const glyphs = parseCodex(
  await readFile(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8'),
)
const uniqueGlyphBodies = uniqueMeasuredBodies(glyphs)
const subjectById = new Map(ALL_HISTORICAL_COHORTS.map((s) => [s.id, s]))

const eventPool = options.only
  ? [...ALL_TURNING_POINTS, ...ALL_WITHIN_LIFE_CONTROLS]
  : options.all
    ? [...PRE_REGISTERED_TURNING_POINTS, ...ALL_WITHIN_LIFE_CONTROLS]
    : [...HISTORICAL_TURNING_POINTS, ...WITHIN_LIFE_CONTROLS]
const allEvents = eventPool.filter((ev) => !options.only || options.only.has(ev.subjectId))

const neededSubjectIds = [...new Set(allEvents.map((e) => e.subjectId))]
console.log(
  `Galactic Astrology Codex · Turning-Point Transit Backtest${options.all ? ' (All 40 Figures · 54 vs 54)' : ''}`,
)
console.log(
  `Subjects: ${neededSubjectIds.length} · Events: ${allEvents.filter((e) => !e.isControl).length} turning points + ${allEvents.filter((e) => e.isControl).length} matched within-life controls\n`,
)

// 1. Load (or fetch if missing) natal skies for needed subjects
const natalCache = new Map()
for (const subjectId of neededSubjectIds) {
  const subject = subjectById.get(subjectId)
  const geoMaj = await fetchBodies(
    MAJOR_BODIES,
    subject.timestamp,
    'geocentric',
    options.concurrency,
  )
  const geoGly = await fetchBodies(
    uniqueGlyphBodies,
    subject.timestamp,
    'geocentric',
    options.concurrency,
  )
  const helMaj = await fetchBodies(
    HELIOCENTRIC_MAJOR_BODIES,
    subject.timestamp,
    'heliocentric',
    options.concurrency,
  )
  const helGly = await fetchBodies(
    uniqueGlyphBodies,
    subject.timestamp,
    'heliocentric',
    options.concurrency,
  )
  natalCache.set(subjectId, {
    geo: { majorPlacements: geoMaj.placements, glyphPlacementsList: geoGly.placements },
    helio: { majorPlacements: helMaj.placements, glyphPlacementsList: helGly.placements },
  })
}

// 2. Fetch transit planets for every turning point and control date
const startedAt = Date.now()
const evaluated = []
let totalFailures = 0

for (let i = 0; i < allEvents.length; i += 1) {
  const event = allEvents[i]
  const subject = subjectById.get(event.subjectId)
  const natal = natalCache.get(event.subjectId)
  const t0 = Date.now()
  const liveGeo = await fetchBodies(
    MAJOR_BODIES,
    event.timestamp,
    'geocentric',
    options.concurrency,
  )
  const liveHelio = await fetchBodies(
    HELIOCENTRIC_MAJOR_BODIES,
    event.timestamp,
    'heliocentric',
    options.concurrency,
  )
  const fails = liveGeo.failures.length + liveHelio.failures.length
  totalFailures += fails
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
  console.log(
    `[${String(i + 1).padStart(2, '0')}/${String(allEvents.length).padStart(2, '0')}] ${event.id.padEnd(20)} ` +
      `${elapsed.padStart(4)}s · cached:${String(liveGeo.cached + liveHelio.cached).padStart(2)} fetched:${String(liveGeo.fetched + liveHelio.fetched).padStart(2)} fails:${fails}`,
  )
  evaluated.push(
    evaluateTransitEvent({
      event,
      subject,
      natalGeo: natal.geo,
      natalHelio: natal.helio,
      liveGeo: liveGeo.placements,
      liveHelio: liveHelio.placements,
      glyphs,
    }),
  )
}

const summary = summarizeTransitBacktest(evaluated)
const markdown = formatTransitMarkdownReport(summary)
const stem = options.all ? 'transits-all' : 'transits'
const outJson = join(BACKTEST_OUT.pathname, `${stem}.json`)
const outMd = join(BACKTEST_OUT.pathname, `${stem}.md`)
await writeFile(outJson, JSON.stringify(summary, null, 2))
await writeFile(outMd, markdown)

console.log(
  `\nCompleted ${allEvents.length} transit evaluations in ${((Date.now() - startedAt) / 1000).toFixed(1)}s (total failures: ${totalFailures}).`,
)
console.log(`Saved JSON → ${outJson}`)
console.log(`Saved MD   → ${outMd}\n`)
console.log(markdown)
