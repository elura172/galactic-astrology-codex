import { spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseCodex } from '../src/codex.js'
import { MAJOR_BODIES, chartAngles, wholeSignHouses } from '../src/chart.js'
import { fetchEphemerisInBatches, placementsBySeat, uniqueMeasuredBodies } from '../src/sky.js'
import { angleContacts, densestCluster, planetaryCourts, strongestChords } from '../src/reading.js'

export const REFERENCE_TIMESTAMP = '2000-01-01T12:00:00.000Z'
export const DEFAULT_FIXTURE_PATH = fileURLToPath(new URL('../tests/fixtures/j2000-ephemeris.json', import.meta.url))
const CODEX_PATH = new URL('../codex_of_celestial_glyphs.md', import.meta.url)
const SERVER_PATH = fileURLToPath(new URL('../server/server.js', import.meta.url))

export function parseAuditArgs(argv = []) {
  const options = {
    live: false,
    endpoint: null,
    writeFixture: false,
    fixturePath: DEFAULT_FIXTURE_PATH,
  }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--live') {
      options.live = true
    } else if (arg === '--write-fixture') {
      options.writeFixture = true
    } else if (arg === '--endpoint') {
      const value = argv[index + 1]
      if (!value || value.startsWith('--')) throw new Error('Missing value for --endpoint.')
      options.endpoint = value
      index += 1
    } else if (arg.startsWith('--endpoint=')) {
      const value = arg.slice('--endpoint='.length)
      if (!value) throw new Error('Missing value for --endpoint.')
      options.endpoint = value
    } else if (arg === '--fixture') {
      const value = argv[index + 1]
      if (!value || value.startsWith('--')) throw new Error('Missing value for --fixture.')
      options.fixturePath = resolve(value)
      index += 1
    } else if (arg.startsWith('--fixture=')) {
      const value = arg.slice('--fixture='.length)
      if (!value) throw new Error('Missing value for --fixture.')
      options.fixturePath = resolve(value)
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return options
}

export function createFixtureFetcher(fixture) {
  const byCommand = new Map((fixture.placements || []).map(placement => [placement.command, placement]))
  const fixtureCenter = fixture.center || 'geocentric'
  return async (_endpoint, init = {}) => {
    const request = JSON.parse(init.body || '{}')
    const center = request.center || 'geocentric'
    if (request.timestamp !== fixture.timestamp) {
      return {
        ok: false,
        status: 400,
        json: async () => ({ error: `Fixture timestamp mismatch: expected ${fixture.timestamp}, received ${request.timestamp}.` }),
      }
    }
    if (center !== fixtureCenter) {
      return {
        ok: false,
        status: 400,
        json: async () => ({ error: `Fixture center mismatch: expected ${fixtureCenter}, received ${center}.` }),
      }
    }
    const placements = []
    for (const body of request.bodies || []) {
      const entry = byCommand.get(body.command)
      if (!entry) {
        return {
          ok: false,
          status: 400,
          json: async () => ({ error: `Missing body "${body.command}" in offline ephemeris fixture.` }),
        }
      }
      placements.push({
        ...entry,
        seat: body.seat ?? entry.seat ?? null,
        name: body.name ?? entry.name ?? null,
      })
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        timestamp: fixture.timestamp,
        center: fixtureCenter,
        placements,
        source: fixture.source || 'NASA/JPL Horizons',
      }),
    }
  }
}

async function waitForHealth(baseUrl, child, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Ephemeris server exited prematurely with code ${child.exitCode}.`)
    }
    try {
      const response = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(1000) })
      if (response.ok) return
    } catch {
      // Retry until ready or timed out.
    }
    await new Promise(resolveDelay => setTimeout(resolveDelay, 50))
  }
  throw new Error(`Timed out waiting for ephemeris server health at ${baseUrl}/health.`)
}

async function stopChildServer(child, timeoutMs = 2000) {
  if (child.exitCode !== null || child.signalCode !== null) return
  const exited = new Promise(resolveExit => child.once('exit', resolveExit))
  child.kill('SIGTERM')
  const timer = setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
  }, timeoutMs)
  timer.unref?.()
  try {
    await exited
  } finally {
    clearTimeout(timer)
  }
}

async function withManagedServer(callback, { timeoutMs = 10000 } = {}) {
  const child = spawn(process.execPath, [SERVER_PATH], {
    env: { ...process.env, SKY_PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let stdout = ''
  let stderr = ''
  child.stderr.on('data', chunk => { stderr += chunk.toString() })

  const baseUrlPromise = new Promise((resolveUrl, rejectUrl) => {
    const timer = setTimeout(() => {
      rejectUrl(new Error(`Timed out waiting for ephemeris server to report its listening port.${stderr ? `\n${stderr}` : ''}`))
    }, timeoutMs)
    timer.unref?.()

    const onData = chunk => {
      stdout += chunk.toString()
      const match = stdout.match(/http:\/\/127\.0\.0\.1:(\d+)/)
      if (match) {
        clearTimeout(timer)
        child.stdout.off('data', onData)
        child.off('exit', onExit)
        child.off('error', onError)
        resolveUrl(match[0])
      }
    }
    const onExit = (code, signal) => {
      clearTimeout(timer)
      rejectUrl(new Error(`Ephemeris server exited before listening (code=${code}, signal=${signal}).${stderr ? `\n${stderr}` : ''}`))
    }
    const onError = error => {
      clearTimeout(timer)
      rejectUrl(error)
    }

    child.stdout.on('data', onData)
    child.once('exit', onExit)
    child.once('error', onError)
  })

  try {
    const baseUrl = await baseUrlPromise
    await waitForHealth(baseUrl, child, timeoutMs)
    return await callback(`${baseUrl}/api/ephemeris`)
  } finally {
    await stopChildServer(child)
  }
}

export async function runReferenceAudit(options = {}) {
  const {
    live = false,
    endpoint = null,
    writeFixture = false,
    fixturePath = DEFAULT_FIXTURE_PATH,
    log = message => console.log(message),
  } = options

  const timestamp = REFERENCE_TIMESTAMP
  const glyphs = parseCodex(await readFile(CODEX_PATH, 'utf8'))
  const bodies = [...uniqueMeasuredBodies(glyphs), ...MAJOR_BODIES]

  const fetchReference = async ({ targetEndpoint, fetcher }) => fetchEphemerisInBatches({
    timestamp,
    bodies,
    endpoint: targetEndpoint,
    fetcher,
    onProgress: ({ completed, total }) => log(`Reference audit: ${completed}/${total}`),
  })

  let result
  if (endpoint) {
    result = await fetchReference({ targetEndpoint: endpoint, fetcher: fetch })
  } else if (live) {
    result = await withManagedServer(managedEndpoint => fetchReference({ targetEndpoint: managedEndpoint, fetcher: fetch }))
  } else {
    const fixture = JSON.parse(await readFile(fixturePath, 'utf8'))
    result = await fetchReference({ targetEndpoint: 'fixture://j2000-ephemeris', fetcher: createFixtureFetcher(fixture) })
  }

  const placements = placementsBySeat(result.placements, glyphs)
  const planets = result.placements.filter(placement => MAJOR_BODIES.some(body => body.command === placement.command))
  const angles = chartAngles(new Date(timestamp), 0, 0)
  const houses = wholeSignHouses(angles.ascendant)
  const cluster = densestCluster(glyphs, placements)
  const courts = planetaryCourts(glyphs, placements, planets, MAJOR_BODIES)
  const angleRecords = angleContacts(glyphs, placements, angles)
  const uniqueGlyphPoints = [...new Map([...placements.values()].map(placement => [placement.command, placement])).values()]
  const chordFamilies = strongestChords([...uniqueGlyphPoints, ...planets])

  const checks = {
    requestedBodies: bodies.length,
    returnedBodies: result.placements.length,
    canonicalMeasuredSeats: placements.size,
    planets: planets.length,
    angles: Object.keys(angles).length - 1,
    houses: houses.length,
    populatedCourts: courts.filter(court => court.contacts.length).length,
    angleContacts: angleRecords.reduce((total, angle) => total + angle.contacts.length, 0),
    clusterBodies: cluster.members.length,
    chordFamilies: chordFamilies.size,
  }
  log(JSON.stringify(checks, null, 2))
  if (checks.returnedBodies !== 106 || checks.canonicalMeasuredSeats !== 105 || checks.planets !== 10 || checks.houses !== 12 || checks.chordFamilies !== 5) {
    throw new Error('Reference chart audit failed an integrity check.')
  }

  if (writeFixture) {
    const payload = {
      timestamp,
      center: result.center || 'geocentric',
      placements: result.placements,
      source: result.source || 'NASA/JPL Horizons',
    }
    await mkdir(dirname(fixturePath), { recursive: true })
    await writeFile(fixturePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  }

  return { checks, result }
}

const isEntrypoint = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (isEntrypoint) {
  const options = parseAuditArgs(process.argv.slice(2))
  await runReferenceAudit(options)
}
