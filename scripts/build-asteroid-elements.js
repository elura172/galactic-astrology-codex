// Builds `src/asteroid-elements.js` containing compact multi-epoch heliocentric
// osculating Keplerian elements (J2000 Ecliptic, AU & degrees) fetched directly
// from NASA/JPL Horizons for all 96 catalogue-backed small bodies across 1800–2050.
//
// Each body is fetched in a single Horizons ELEMENTS request (26 epochs at once),
// cached locally under `.cache/elements/`, and serialized cleanly for 0ms offline
// orbital propagation in the browser, Vercel deployment, and mobile shell.

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseCodex } from '../src/codex.js'
import { uniqueMeasuredBodies } from '../src/sky.js'
import { HORIZONS_ENDPOINT, julianDate, mapConcurrent } from '../server/horizons.js'

const CACHE_DIR = new URL('../.cache/elements/', import.meta.url)
const OUT_FILE = new URL('../src/asteroid-elements.js', import.meta.url)
await mkdir(CACHE_DIR, { recursive: true })

// Uniform 10-year spacing across 1800–2050 (26 epochs)
export const ELEMENT_EPOCH_YEARS = [
  1800, 1810, 1820, 1830, 1840, 1850, 1860, 1870, 1880, 1890, 1900, 1910, 1920, 1930, 1940, 1950,
  1960, 1970, 1980, 1990, 2000, 2010, 2020, 2030, 2040, 2050,
]
export const ELEMENT_EPOCH_JDS = ELEMENT_EPOCH_YEARS.map((year) =>
  Number(julianDate(`${year}-01-01T00:00:00.000Z`).toFixed(4)),
)

const roundN = (value, decimals) => Number(Number(value).toFixed(decimals))

function parseElementsTable(payload, command) {
  if (payload.error) throw new Error(`Horizons: ${payload.error}`)
  const block = (payload.result || '').match(/\$\$SOE\s*\n([\s\S]+?)\n\$\$EOE/)?.[1]
  if (!block) throw new Error(`No orbital elements returned for ${command}`)
  const rows = block
    .trim()
    .split('\n')
    .map((line) => {
      const f = line.split(',').map((s) => s.trim())
      // Horizons CSV columns: 0=JDTDB, 2=EC, 4=IN, 5=OM, 6=W, 8=N, 9=MA, 11=A
      const a = Number(f[11])
      const e = Number(f[2])
      const inc = Number(f[4])
      const om = Number(f[5])
      const w = Number(f[6])
      const ma = Number(f[9])
      const n = Number(f[8])
      if (![a, e, inc, om, w, ma, n].every(Number.isFinite)) {
        throw new Error(`Invalid element row for ${command}: ${line}`)
      }
      return [
        roundN(a, 6),
        roundN(e, 6),
        roundN(inc, 4),
        roundN(om, 4),
        roundN(w, 4),
        roundN(ma, 4),
        roundN(n, 7),
      ]
    })
  if (rows.length !== ELEMENT_EPOCH_JDS.length) {
    throw new Error(
      `Expected ${ELEMENT_EPOCH_JDS.length} epochs for ${command}, got ${rows.length}`,
    )
  }
  return rows
}

async function fetchBodyElements(body) {
  const safeName = body.command.replace(/[^a-z0-9]/gi, '_')
  const cachePath = join(CACHE_DIR.pathname, `${safeName}_v1.json`)
  try {
    const cached = JSON.parse(await readFile(cachePath, 'utf8'))
    if (Array.isArray(cached.rows) && cached.rows.length === ELEMENT_EPOCH_JDS.length) {
      return { command: body.command, name: body.name, rows: cached.rows, cached: true }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  const tlist = ELEMENT_EPOCH_JDS.map((jd) => jd.toFixed(4)).join(',')
  const params = new URLSearchParams({
    format: 'json',
    COMMAND: `'${body.command}'`,
    OBJ_DATA: 'NO',
    MAKE_EPHEM: 'YES',
    EPHEM_TYPE: 'ELEMENTS',
    CENTER: "'500@10'",
    TLIST: tlist,
    TLIST_TYPE: 'JD',
    OUT_UNITS: 'AU-D',
    CSV_FORMAT: 'YES',
    REF_PLANE: 'ECLIPTIC',
    REF_SYSTEM: 'ICRF',
  })

  let lastError
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 900 * 2 ** (attempt - 1)))
    try {
      const response = await fetch(`${HORIZONS_ENDPOINT}?${params}`, {
        signal: AbortSignal.timeout(30000),
      })
      if (!response.ok) {
        if (response.status !== 429 && response.status < 500) {
          throw new Error(`HTTP ${response.status} for ${body.command}`)
        }
        throw new Error(`HTTP ${response.status}`)
      }
      const rows = parseElementsTable(await response.json(), body.command)
      await writeFile(
        cachePath,
        JSON.stringify({ command: body.command, name: body.name, epochs: ELEMENT_EPOCH_JDS, rows }),
        { mode: 0o600 },
      )
      return { command: body.command, name: body.name, rows, cached: false }
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

const glyphs = parseCodex(
  await readFile(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8'),
)
const uniqueBodies = uniqueMeasuredBodies(glyphs)
const t0 = Date.now()
console.log(
  `Fetching ${ELEMENT_EPOCH_JDS.length}-epoch JPL Horizons orbital elements (1800–2050) for ${uniqueBodies.length} catalogue bodies...`,
)

const results = await mapConcurrent(uniqueBodies, 3, fetchBodyElements)
const elementsMap = {}
results
  .sort((a, b) => parseInt(a.command, 10) - parseInt(b.command, 10))
  .forEach((item) => {
    elementsMap[item.command] = item.rows
  })

const cachedCount = results.filter((r) => r.cached).length
const fetchedCount = results.length - cachedCount

const source = `// Auto-generated by scripts/build-asteroid-elements.js from NASA/JPL Horizons
// heliocentric osculating orbital elements (J2000 Ecliptic, AU & degrees, 1800–2050).
// Tuple format per epoch: [a, e, incDeg, omDeg, wDeg, maDeg, nDegPerDay]

export const ASTEROID_EPOCH_JDS = ${JSON.stringify(ELEMENT_EPOCH_JDS)}

export const ASTEROID_ELEMENTS = ${JSON.stringify(elementsMap)}
`

await writeFile(OUT_FILE, source)
console.log(
  `Wrote ${OUT_FILE.pathname} (${(Buffer.byteLength(source) / 1024).toFixed(1)} KB, ` +
    `${results.length} bodies, cached:${cachedCount} fetched:${fetchedCount}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`,
)
