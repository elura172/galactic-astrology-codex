import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cacheKey } from '../server/horizons.js'
import { createEphemerisServer } from '../server/server.js'

const MOCK_HORIZONS_PAYLOAD = {
  result: 'header\n$$SOE\n 2000-Jan-01 12:00:00.000, , , 184.4530625, 11.8375968,\n$$EOE\nfooter',
}

async function withServer(fetchImpl, fn) {
  const root = await mkdtemp(join(tmpdir(), 'codex-ephemeris-cache-'))
  const cacheDir = join(root, 'ephemeris')
  const geocodeCacheDir = join(root, 'geocode')
  const server = createEphemerisServer({ cacheDir, geocodeCacheDir, fetchImpl })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`
  try {
    await fn({ baseUrl, cacheDir })
  } finally {
    await new Promise(resolve => server.close(resolve))
    await rm(root, { recursive: true, force: true })
  }
}

test('ephemeris disk cache strips caller metadata and returns each caller seat and name on cache hits', async () => {
  let fetchCalls = 0
  const mockFetch = async () => {
    fetchCalls += 1
    return new Response(JSON.stringify(MOCK_HORIZONS_PAYLOAD), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }

  await withServer(mockFetch, async ({ baseUrl, cacheDir }) => {
    const timestamp = '2000-01-01T12:00:00.000Z'
    const center = 'geocentric'
    const command = '1;'

    const res1 = await fetch(`${baseUrl}/api/ephemeris`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp,
        center,
        bodies: [{ command, seat: 999, name: 'CANARY_NAME' }],
      }),
    })
    assert.equal(res1.status, 200)
    const data1 = await res1.json()
    assert.equal(fetchCalls, 1)
    assert.equal(data1.placements[0].seat, 999)
    assert.equal(data1.placements[0].name, 'CANARY_NAME')
    assert.equal(data1.placements[0].longitude, 184.4530625)
    assert.equal(data1.placements[0].latitude, 11.8375968)

    // Verify disk cache entry excludes caller-supplied seat and name.
    const cacheFile = join(cacheDir, `${cacheKey(command, timestamp, center)}.json`)
    const cachedOnDisk = JSON.parse(await readFile(cacheFile, 'utf8'))
    assert.equal('seat' in cachedOnDisk, false)
    assert.equal('name' in cachedOnDisk, false)
    assert.equal(cachedOnDisk.command, command)
    assert.equal(cachedOnDisk.longitude, 184.4530625)
    assert.equal(cachedOnDisk.latitude, 11.8375968)

    // Second request for the same (command, timestamp, center) with different caller metadata hits disk cache.
    const res2 = await fetch(`${baseUrl}/api/ephemeris`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp,
        center,
        bodies: [{ command, seat: 1, name: 'Ceres' }],
      }),
    })
    assert.equal(res2.status, 200)
    const data2 = await res2.json()
    assert.equal(fetchCalls, 1, 'second request should hit disk cache')
    assert.equal(data2.placements[0].seat, 1)
    assert.equal(data2.placements[0].name, 'Ceres')
    assert.equal(data2.placements[0].longitude, 184.4530625)
    assert.equal(data2.placements[0].latitude, 11.8375968)

    // Caller omitting seat and name receives null on cache hit.
    const res3 = await fetch(`${baseUrl}/api/ephemeris`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp,
        center,
        bodies: [{ command }],
      }),
    })
    assert.equal(res3.status, 200)
    const data3 = await res3.json()
    assert.equal(fetchCalls, 1)
    assert.equal(data3.placements[0].seat, null)
    assert.equal(data3.placements[0].name, null)
  })
})

test('ephemeris disk cache ignores stale seat and name fields in legacy cache files', async () => {
  let fetchCalls = 0
  const mockFetch = async () => {
    fetchCalls += 1
    throw new Error('upstream fetch should not be called on legacy cache hit')
  }

  await withServer(mockFetch, async ({ baseUrl, cacheDir }) => {
    const timestamp = '2000-01-01T12:00:00.000Z'
    const center = 'geocentric'
    const command = '2;'

    const { mkdir } = await import('node:fs/promises')
    await mkdir(cacheDir, { recursive: true })
    const cacheFile = join(cacheDir, `${cacheKey(command, timestamp, center)}.json`)
    await writeFile(cacheFile, JSON.stringify({
      command,
      seat: 999,
      name: 'STALE_CANARY',
      longitude: 123.45,
      latitude: 6.78,
      timestamp,
      center,
      frame: 'apparent ecliptic-of-date',
      source: 'NASA/JPL Horizons',
    }))

    const res1 = await fetch(`${baseUrl}/api/ephemeris`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp,
        center,
        bodies: [{ command, seat: 2, name: 'Pallas' }],
      }),
    })
    assert.equal(res1.status, 200)
    const data1 = await res1.json()
    assert.equal(fetchCalls, 0)
    assert.equal(data1.placements[0].seat, 2)
    assert.equal(data1.placements[0].name, 'Pallas')

    const res2 = await fetch(`${baseUrl}/api/ephemeris`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timestamp,
        center,
        bodies: [{ command }],
      }),
    })
    assert.equal(res2.status, 200)
    const data2 = await res2.json()
    assert.equal(fetchCalls, 0)
    assert.equal(data2.placements[0].seat, null)
    assert.equal(data2.placements[0].name, null)
  })
})
