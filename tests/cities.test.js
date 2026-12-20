import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAJOR_CITIES,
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

test('searchOfflineCities accepts numeric limits, { limit } options objects, and falls back to 8 for invalid limits', () => {
  const numericLondon = searchOfflineCities('London', 6)
  const optionsLondon = searchOfflineCities('London', { limit: 6 })
  assert.ok(numericLondon.length >= 1)
  assert.equal(numericLondon[0].name, 'London')
  assert.deepEqual(optionsLondon, numericLondon)

  const capped = searchOfflineCities('a', 3)
  assert.deepEqual(capped, [])

  const cappedValid = searchOfflineCities('an', 3)
  assert.equal(cappedValid.length, 3)

  const cappedOptions = searchOfflineCities('an', { limit: 3 })
  assert.equal(cappedOptions.length, 3)

  const invalidLimit = searchOfflineCities('an', { limit: -5 })
  assert.equal(invalidLimit.length, 8)

  const invalidNumber = searchOfflineCities('an', 'not-a-number')
  assert.equal(invalidNumber.length, 8)
})

test('searchOfflineCities folds Unicode diacritics for international queries', () => {
  const cases = [
    ['Bogotá', 'Bogota'],
    ['Zürich', 'Zurich'],
    ['Montréal', 'Montreal'],
    ['São Paulo', 'Sao Paulo'],
  ]

  for (const [query, expectedName] of cases) {
    const results = searchOfflineCities(query, 6)
    assert.ok(results.length >= 1, `expected offline match for ${query}`)
    assert.equal(results[0].name, expectedName)
  }

  // Also matches accented admin1/country fields when queried with ASCII
  const ileDeFrance = searchOfflineCities('Ile-de-France', 6)
  assert.ok(ileDeFrance.some(city => city.name === 'Paris'))
})

test('searchCities aborts stalled requests on client timeout and returns offline matches', async () => {
  let receivedSignal = null
  const stalledFetcher = (_url, { signal }) => {
    receivedSignal = signal
    return new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        const err = new Error('Aborted')
        err.name = 'AbortError'
        reject(err)
      })
    })
  }

  const start = Date.now()
  const results = await searchCities('London', {
    fetcher: stalledFetcher,
    apiEndpoint: 'http://test/api/geocode',
    limit: 6,
    timeoutMs: 60,
  })
  const elapsed = Date.now() - start

  assert.ok(receivedSignal?.aborted, 'stalled fetch signal should be aborted on timeout')
  assert.ok(elapsed < 1000, `expected timeout fallback quickly, took ${elapsed}ms`)
  assert.ok(results.length >= 1)
  assert.equal(results[0].name, 'London')
})

test('searchCities re-throws caller-triggered AbortError both pre-aborted and mid-flight', async () => {
  const preAborted = new AbortController()
  preAborted.abort()

  await assert.rejects(
    () => searchCities('London', { signal: preAborted.signal, fetcher: async () => { throw new Error('should not fetch') } }),
    error => error.name === 'AbortError'
  )

  const midFlight = new AbortController()
  let innerAborted = false
  const hangingFetcher = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        innerAborted = true
        const err = new Error('Aborted by caller')
        err.name = 'AbortError'
        reject(err)
      })
    })

  setTimeout(() => midFlight.abort(), 25)
  await assert.rejects(
    () => searchCities('London', { signal: midFlight.signal, fetcher: hangingFetcher, timeoutMs: 3500 }),
    error => error.name === 'AbortError'
  )
  assert.ok(innerAborted, 'caller abort should propagate to fetcher signal')
})
