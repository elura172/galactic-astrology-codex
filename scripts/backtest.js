// Historical Backtesting & Calibration CLI for the Galactic Astrology Codex.
//
// Usage:
//   npm run backtest
//   node scripts/backtest.js --only=chopin,einstein,curie --controls=0
//   node scripts/backtest.js --blind
//
// Ephemeris placements are fetched from NASA/JPL Horizons with polite
// concurrency (2) and cached permanently under `.cache/ephemeris/` using the
// exact same cache key as `server/server.js`.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseCodex } from '../src/codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from '../src/chart.js'
import { uniqueMeasuredBodies } from '../src/sky.js'
import { cacheKey, horizonsUrl, mapConcurrent, parseHorizonsPlacement } from '../server/horizons.js'
import {
  HISTORICAL_COHORT,
  HISTORICAL_COHORT_BATCH_2,
  HISTORICAL_COHORT_BATCH_3,
  ALL_HISTORICAL_COHORTS,
  NULL_CONTROL_COHORT,
} from '../src/backtest-cohort.js'
import { evaluateSubject, summarizeBacktest, formatMarkdownReport } from '../src/backtest.js'

const ROOT = new URL('../', import.meta.url)
const EPHEMERIS_CACHE = new URL('../.cache/ephemeris/', import.meta.url)
const BACKTEST_OUT = new URL('../.cache/backtest/', import.meta.url)

await mkdir(EPHEMERIS_CACHE, { recursive: true })
await mkdir(BACKTEST_OUT, { recursive: true })

function parseArgs(argv) {
  const options = {
    cohort: 'batch1',
    only: null,
    controls: NULL_CONTROL_COHORT.length,
    blind: false,
    concurrency: 2,
    outJson: null,
    outMd: null,
  }
  for (const arg of argv) {
    if (arg.startsWith('--cohort=')) {
      options.cohort = arg.slice(9).trim().toLowerCase()
    } else if (arg.startsWith('--only=')) {
      options.only = new Set(
        arg
          .slice(7)
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      )
    } else if (arg.startsWith('--controls=')) {
      options.controls = Math.max(0, Number(arg.slice(11)) || 0)
    } else if (arg.startsWith('--concurrency=')) {
      options.concurrency = Math.min(4, Math.max(1, Number(arg.slice(14)) || 2))
    } else if (arg === '--blind') {
      options.blind = true
    } else if (arg.startsWith('--out=')) {
      options.outJson = arg.slice(6)
    }
  }
  const stem = options.cohort === 'batch1' ? 'report' : options.cohort
  if (!options.outJson) options.outJson = join(BACKTEST_OUT.pathname, `${stem}.json`)
  if (!options.outMd) options.outMd = join(BACKTEST_OUT.pathname, `${stem}.md`)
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
        seat: body.seat ?? null,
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
      if (String(error.message).includes('No ephemeris for target')) {
        return { command: body.command, name: body.name, error: error.message }
      }
    }
  }
  return {
    command: body.command,
    name: body.name,
    error: lastError?.message || 'Horizons request failed',
  }
}

async function fetchSkyForSubject(subject, uniqueGlyphBodies, frame, concurrency) {
  const majorBodies = frame === 'heliocentric' ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
  const allBodies = [...majorBodies, ...uniqueGlyphBodies]
  const results = await mapConcurrent(allBodies, concurrency, (body) =>
    fetchHorizonsBody(body, subject.timestamp, frame),
  )
  const majorRaw = results.slice(0, majorBodies.length)
  const glyphRaw = results.slice(majorBodies.length)
  return {
    frame,
    majorPlacements: majorRaw.filter((r) => !r.error),
    glyphPlacementsList: glyphRaw.filter((r) => !r.error),
    failures: results.filter((r) => r.error),
    cachedCount: results.filter((r) => r.cached).length,
    fetchedCount: results.filter((r) => !r.cached && !r.error).length,
  }
}

const options = parseArgs(process.argv.slice(2))
const codexMarkdown = await readFile(
  new URL('../codex_of_celestial_glyphs.md', import.meta.url),
  'utf8',
)
const glyphs = parseCodex(codexMarkdown)
const uniqueGlyphBodies = uniqueMeasuredBodies(glyphs)

const cohortPool =
  options.cohort === 'batch2'
    ? HISTORICAL_COHORT_BATCH_2
    : options.cohort === 'batch3'
      ? HISTORICAL_COHORT_BATCH_3
      : options.cohort === 'all'
        ? ALL_HISTORICAL_COHORTS
        : HISTORICAL_COHORT

const historicalSubjects = options.only
  ? ALL_HISTORICAL_COHORTS.filter((s) => options.only.has(s.id.toLowerCase()))
  : cohortPool
const controlSubjects = options.only
  ? NULL_CONTROL_COHORT.filter((s) => options.only.has(s.id.toLowerCase()))
  : NULL_CONTROL_COHORT.slice(0, options.controls)

const subjects = [...historicalSubjects, ...controlSubjects]
if (!subjects.length) {
  console.error('No matching subjects found.')
  process.exit(1)
}

console.log(`Galactic Astrology Codex · Historical Backtest (${options.cohort})`)
console.log(
  `Subjects: ${historicalSubjects.length} historical + ${controlSubjects.length} null controls (${uniqueGlyphBodies.length} glyph bodies + major planets, both frames)\n`,
)

const evaluated = []
const startedAt = Date.now()

for (let i = 0; i < subjects.length; i += 1) {
  const subject = subjects[i]
  const t0 = Date.now()
  const geo = await fetchSkyForSubject(
    subject,
    uniqueGlyphBodies,
    'geocentric',
    options.concurrency,
  )
  const helio = await fetchSkyForSubject(
    subject,
    uniqueGlyphBodies,
    'heliocentric',
    options.concurrency,
  )
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
  const totalFailures = geo.failures.length + helio.failures.length
  const totalFetched = geo.fetchedCount + helio.fetchedCount
  const totalCached = geo.cachedCount + helio.cachedCount
  if (!options.blind) {
    console.log(
      `[${String(i + 1).padStart(2, '0')}/${String(subjects.length).padStart(2, '0')}] ${subject.name.padEnd(20)} ` +
        `${elapsed.padStart(5)}s · cached:${String(totalCached).padStart(3)} fetched:${String(totalFetched).padStart(3)} failures:${totalFailures}`,
    )
    if (totalFailures > 0) {
      console.warn(
        `  Warning: ${totalFailures} failed bodies for ${subject.name} (excluded from cohort aggregates):`,
        [...geo.failures, ...helio.failures].map((f) => `${f.name}(${f.error})`).join(', '),
      )
    }
  }
  evaluated.push(evaluateSubject({ subject, geo, helio, glyphs }))
}

const summary = summarizeBacktest(evaluated)
const markdown = formatMarkdownReport(summary)
const blindCardsPath = join(
  BACKTEST_OUT.pathname,
  `${options.cohort === 'batch1' ? 'blind-cards' : `${options.cohort}-blind-cards`}.json`,
)

await writeFile(options.outJson, JSON.stringify(summary, null, 2))
await writeFile(options.outMd, markdown)
await writeFile(
  blindCardsPath,
  JSON.stringify({ generatedAt: summary.generatedAt, cards: summary.blindCards }, null, 2),
)

console.log(
  `\nCompleted ${subjects.length} charts (${summary.counts.complete} complete, ${summary.counts.incomplete} incomplete excluded from aggregates) in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`,
)

if (options.blind) {
  console.log(`Saved redacted blind cards → ${blindCardsPath}\n`)
  console.log('=== BLIND EVALUATION CARDS ===\n')
  summary.blindCards.forEach((card) => {
    console.log(`${card.code}`)
    console.log(
      `  Geo   Lineage: ${card.geocentric.gateOnlyLineage} | Multi-layer: ${card.geocentric.multiLayerTop3.join(', ')}`,
    )
    console.log(
      `  Geo   Exact:   ${card.geocentric.tightConjunctions.map((c) => `${c.glyph} ☌ ${c.host} (${c.orb}°)`).join(' · ') || 'none'}`,
    )
    console.log(
      `  Helio Lineage: ${card.heliocentric.gateOnlyLineage} | Multi-layer: ${card.heliocentric.multiLayerTop3.join(', ')}`,
    )
    console.log(
      `  Helio Exact:   ${card.heliocentric.tightConjunctions.map((c) => `${c.glyph} ☌ ${c.host} (${c.orb}°)`).join(' · ') || 'none'}`,
    )
    console.log(
      `  Cross-Frame:   ${card.crossFrameInvariants.map((i) => `${i.glyph} ☌ ${i.planet}`).join(' · ') || 'none'}\n`,
    )
  })
} else {
  console.log(`Saved JSON report → ${options.outJson}`)
  console.log(`Saved Markdown    → ${options.outMd}`)
  console.log(`Saved Blind Cards → ${blindCardsPath}\n`)
  console.log(markdown)
}
