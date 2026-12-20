import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAJOR_CITIES,
  clearCitySearchCache,
  defaultTimezone,
  formatCityDisplay,
  isValidTimezone,
  searchCities,
  searchOfflineCities,
  supportedTimezones,
} from '../src/cities.js'

test('formats city display labels with city, admin, and country', () => {
  assert.equal(formatCityDisplay({ name: 'Toronto', admin1: 'Ontario', country: 'Canada' }), 'Toronto, Ontario, Canada')
  assert.equal(formatCityDisplay({ name: 'Paris', admin1: 'Île-de-France', country: 'France' }), 'Paris, Île-de-France, France')
  assert.equal(formatCityDisplay({ name: 'Singapore', admin1: '', country: 'Singapore' }), 'Singapore, Singapore')
})

test('searches offline cities with ranking and limits', () => {
  const torontoResults = searchOfflineCities('toronto')
  assert.ok(torontoResults.length >= 1)
  assert.equal(torontoResults[0].name, 'Toronto')
  assert.equal(torontoResults[0].timezone, 'America/Toronto')
  assert.equal(torontoResults[0].latitude, 43.7064)
  assert.equal(torontoResults[0].longitude, -79.3986)

  const empty = searchOfflineCities('t')
  assert.deepEqual(empty, [])

  const londonResults = searchOfflineCities('london')
  assert.ok(londonResults.some(city => city.name === 'London' && city.country === 'United Kingdom'))
})

test('validates IANA timezones accurately', () => {
  assert.ok(isValidTimezone('America/Toronto'))
  assert.ok(isValidTimezone('Europe/Paris'))
  assert.ok(isValidTimezone('Asia/Tokyo'))
  assert.ok(isValidTimezone('UTC'))
  assert.equal(isValidTimezone('Not/A_Real_Timezone'), false)
  assert.equal(isValidTimezone(''), false)
  assert.equal(isValidTimezone(null), false)
})

test('provides default and supported timezones', () => {
  const defaultTz = defaultTimezone()
  assert.equal(typeof defaultTz, 'string')
  assert.ok(defaultTz.length > 0)
  assert.ok(isValidTimezone(defaultTz))

  const allTzs = supportedTimezones()
  assert.ok(Array.isArray(allTzs))
  assert.ok(allTzs.length >= 20)
  assert.ok(allTzs.includes('America/Toronto') || allTzs.includes('UTC'))
})

test('searchCities handles offline fallback and remote merging', async () => {
  const fakeFetcher = async () => ({
    ok: true,
    json: async () => ({
      results: [
        {
          name: 'Kyoto',
          admin1: 'Kyoto',
          country: 'Japan',
          latitude: 35.0116,
          longitude: 135.7681,
          timezone: 'Asia/Tokyo',
        },
      ],
    }),
  })

  const results = await searchCities('kyoto', { fetcher: fakeFetcher, apiEndpoint: 'http://test/api/geocode' })
  assert.ok(results.length >= 1)
  assert.equal(results[0].name, 'Kyoto')
  assert.equal(results[0].timezone, 'Asia/Tokyo')
})

test('searchOfflineCities accepts both numeric limit and { limit } options object', () => {
  for (const cityName of ['Toronto', 'London', 'Tokyo', 'New York', 'Paris']) {
    const numeric = searchOfflineCities(cityName, 6)
    const objectArg = searchOfflineCities(cityName, { limit: 6 })
    assert.equal(numeric.length, 1, `expected 1 match for ${cityName} with numeric limit`)
    assert.equal(objectArg.length, 1, `expected 1 match for ${cityName} with { limit } object`)
    assert.equal(numeric[0].name, cityName)
    assert.equal(objectArg[0].name, cityName)
  }

  const broadNumeric = searchOfflineCities('united', 6)
  const broadObject = searchOfflineCities('united', { limit: 6 })
  assert.equal(broadNumeric.length, 6)
  assert.equal(broadObject.length, 6)
  assert.deepEqual(
    broadNumeric.map(c => c.displayName),
    broadObject.map(c => c.displayName)
  )
})

test('searchCities caches successful remote queries by normalized query, apiEndpoint, and limit', async () => {
  clearCitySearchCache()
  let fetchCalls = 0
  const fakeFetcher = async () => {
    fetchCalls += 1
    return {
      ok: true,
      json: async () => ({
        results: [
          {
            name: 'Sedona',
            admin1: 'Arizona',
            country: 'United States',
            latitude: 34.8697,
            longitude: -111.761,
            timezone: 'America/Phoenix',
          },
        ],
      }),
    }
  }

  const first = await searchCities('  Sedona ', { fetcher: fakeFetcher, apiEndpoint: '/api/geocode', limit: 6 })
  const second = await searchCities('sedona', { fetcher: fakeFetcher, apiEndpoint: '/api/geocode', limit: 6 })
  assert.equal(fetchCalls, 1)
  assert.deepEqual(second, first)

  // Different limit triggers a separate fetch
  await searchCities('sedona', { fetcher: fakeFetcher, apiEndpoint: '/api/geocode', limit: 4 })
  assert.equal(fetchCalls, 2)

  // Different apiEndpoint triggers a separate fetch
  await searchCities('sedona', { fetcher: fakeFetcher, apiEndpoint: '/api/geocode-v2', limit: 6 })
  assert.equal(fetchCalls, 3)
})

test('searchCities propagates AbortError and does not cache failed, empty, or aborted requests', async () => {
  clearCitySearchCache()
  let calls = 0

  // 1. Aborted request throws AbortError and does not populate cache
  const controller = new AbortController()
  const abortingFetcher = async (_url, { signal }) => {
    calls += 1
    assert.equal(signal, controller.signal)
    const err = new Error('Aborted')
    err.name = 'AbortError'
    throw err
  }
  await assert.rejects(
    () => searchCities('Toronto', { fetcher: abortingFetcher, signal: controller.signal, limit: 6 }),
    (err) => err.name === 'AbortError'
  )
  assert.equal(calls, 1)

  // 2. HTTP 502 error falls back to offline cities without caching
  const failingFetcher = async () => {
    calls += 1
    return { ok: false, status: 502, json: async () => ({ error: 'upstream error' }) }
  }
  const fallback = await searchCities('Toronto', { fetcher: failingFetcher, limit: 6 })
  assert.equal(calls, 2)
  assert.equal(fallback.length, 1)
  assert.equal(fallback[0].name, 'Toronto')

  // 3. Empty remote results fall back without caching
  const emptyFetcher = async () => {
    calls += 1
    return { ok: true, json: async () => ({ results: [] }) }
  }
  const emptyFallback = await searchCities('Toronto', { fetcher: emptyFetcher, limit: 6 })
  assert.equal(calls, 3)
  assert.equal(emptyFallback.length, 1)

  // 4. Subsequent healthy request still hits the network and then caches
  const healthyFetcher = async () => {
    calls += 1
    return {
      ok: true,
      json: async () => ({
        results: [
          {
            name: 'Toronto',
            admin1: 'Ontario',
            country: 'Canada',
            latitude: 43.7064,
            longitude: -79.3986,
            timezone: 'America/Toronto',
          },
        ],
      }),
    }
  }
  const recovered = await searchCities('Toronto', { fetcher: healthyFetcher, limit: 6 })
  assert.equal(calls, 4)
  assert.equal(recovered[0].name, 'Toronto')

  const cached = await searchCities('toronto', { fetcher: healthyFetcher, limit: 6 })
  assert.equal(calls, 4)
  assert.equal(cached[0].name, 'Toronto')
})
