import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCodexServer, geocodeCacheKey } from '../server/server.js'

const LONG_PREFIX = 'a'.repeat(60)
const LONG_QUERY_A = `${LONG_PREFIX}alpha`
const LONG_QUERY_B = `${LONG_PREFIX}bravo`

test('geocodeCacheKey hashes normalized queries with SHA-256 and avoids collisions', () => {
  const tokyoKey = geocodeCacheKey('東京')
  const beijingKey = geocodeCacheKey('北京')
  const sanJoseKey = geocodeCacheKey('san jose')
  const sanSlashKey = geocodeCacheKey('san/jose')
  const longKeyA = geocodeCacheKey(LONG_QUERY_A)
  const longKeyB = geocodeCacheKey(LONG_QUERY_B)

  for (const key of [tokyoKey, beijingKey, sanJoseKey, sanSlashKey, longKeyA, longKeyB]) {
    assert.match(key, /^[0-9a-f]{64}$/)
  }

  assert.notEqual(tokyoKey, beijingKey)
  assert.notEqual(sanJoseKey, sanSlashKey)
  assert.notEqual(longKeyA, longKeyB)

  assert.equal(geocodeCacheKey('  Tokyo  '), geocodeCacheKey('tokyo'))
  assert.equal(geocodeCacheKey('San Jose'), geocodeCacheKey('san jose'))
})

test('/api/geocode isolates disk cache entries for colliding queries and reuses normalized cache hits', async t => {
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-geocode-cache-'))
  t.after(async () => {
    await rm(tempDir, { recursive: true, force: true })
  })

  const upstreamFixtures = new Map([
    ['東京', { id: 1, name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', latitude: 35.6895, longitude: 139.6917, elevation: 40, timezone: 'Asia/Tokyo', country_code: 'JP' }],
    ['北京', { id: 2, name: 'Beijing', admin1: 'Beijing', country: 'China', latitude: 39.9042, longitude: 116.4074, elevation: 43, timezone: 'Asia/Shanghai', country_code: 'CN' }],
    ['san jose', { id: 3, name: 'San Jose', admin1: 'California', country: 'United States', latitude: 37.3394, longitude: -121.895, elevation: 25, timezone: 'America/Los_Angeles', country_code: 'US' }],
    ['san/jose', { id: 4, name: 'San Slash Jose Marker', admin1: 'Test', country: 'Nowhere', latitude: 10.0, longitude: 20.0, elevation: 5, timezone: 'UTC', country_code: 'XX' }],
    [LONG_QUERY_A, { id: 5, name: 'Long Prefix Alpha', admin1: 'Region A', country: 'Land A', latitude: 11.1, longitude: 22.2, elevation: 10, timezone: 'UTC', country_code: 'AA' }],
    [LONG_QUERY_B, { id: 6, name: 'Long Prefix Bravo', admin1: 'Region B', country: 'Land B', latitude: 33.3, longitude: 44.4, elevation: 20, timezone: 'UTC', country_code: 'BB' }],
    ['Tokyo', { id: 7, name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', latitude: 35.6895, longitude: 139.6917, elevation: 40, timezone: 'Asia/Tokyo', country_code: 'JP' }],
  ])

  const fetchedQueries = []
  const stubFetch = async url => {
    const query = new URL(url).searchParams.get('name')
    fetchedQueries.push(query)
    const match = upstreamFixtures.get(query)
    return {
      ok: true,
      status: 200,
      json: async () => ({ results: match ? [match] : [] }),
    }
  }

  const server = createCodexServer({
    geocodeCacheDir: pathToFileURL(`${tempDir}/`),
    fetchImpl: stubFetch,
  })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))

  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const tokyoRes = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('東京')}`).then(r => r.json())
  const beijingRes = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('北京')}`).then(r => r.json())
  assert.equal(tokyoRes.results[0].name, 'Tokyo')
  assert.equal(tokyoRes.results[0].timezone, 'Asia/Tokyo')
  assert.equal(beijingRes.results[0].name, 'Beijing')
  assert.equal(beijingRes.results[0].timezone, 'Asia/Shanghai')

  const sanJoseRes = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('san jose')}`).then(r => r.json())
  const sanSlashRes = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('san/jose')}`).then(r => r.json())
  assert.equal(sanJoseRes.results[0].name, 'San Jose')
  assert.equal(sanSlashRes.results[0].name, 'San Slash Jose Marker')

  const longResA = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent(LONG_QUERY_A)}`).then(r => r.json())
  const longResB = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent(LONG_QUERY_B)}`).then(r => r.json())
  assert.equal(longResA.results[0].name, 'Long Prefix Alpha')
  assert.equal(longResB.results[0].name, 'Long Prefix Bravo')

  const latinTokyoFirst = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('Tokyo')}`).then(r => r.json())
  const latinTokyoCached = await fetch(`${baseUrl}/api/geocode?q=${encodeURIComponent('  tokyo  ')}`).then(r => r.json())
  assert.equal(latinTokyoFirst.results[0].name, 'Tokyo')
  assert.deepEqual(latinTokyoCached.results, latinTokyoFirst.results)
  assert.equal(fetchedQueries.filter(q => q.trim().toLocaleLowerCase() === 'tokyo').length, 1)

  const cacheFiles = await readdir(tempDir)
  assert.equal(cacheFiles.length, 7)
  for (const file of cacheFiles) {
    assert.match(file, /^[0-9a-f]{64}\.json$/)
  }
})
