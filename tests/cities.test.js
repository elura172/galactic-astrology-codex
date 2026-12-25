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

test('covers formatCityDisplay edge cases and offline city scoring tiers', () => {
  assert.equal(formatCityDisplay({ name: 'Tokyo', admin1: 'Tokyo', country: 'Japan' }), 'Tokyo, Japan')
  assert.equal(formatCityDisplay({ name: 'Nowhere', admin1: '', country: '' }), 'Nowhere')

  // Exact match (100) outranks prefix (80), substring (60), admin/country prefix (40), admin/country substring (20)
  const exact = searchOfflineCities('rome')
  assert.equal(exact[0].name, 'Rome')
  assert.equal(exact[0].score, 100)

  const prefix = searchOfflineCities('san', 4)
  assert.equal(prefix.length, 4)
  assert.ok(prefix.every(city => city.score === 80))

  const nameIncludes = searchOfflineCities('york')
  assert.ok(nameIncludes.some(city => city.name === 'New York' && city.score === 60))

  const adminOrCountryPrefix = searchOfflineCities('ontario')
  assert.ok(adminOrCountryPrefix.some(city => city.name === 'Toronto' && city.score === 40))

  const adminOrCountryIncludes = searchOfflineCities('kingdom')
  assert.ok(adminOrCountryIncludes.some(city => city.name === 'London' && city.score === 20))
})

test('searchCities handles short queries, fallback errors, AbortError, deduplication, and limit', async () => {
  let fetched = 0
  assert.deepEqual(await searchCities(' a ', { fetcher: async () => { fetched += 1 } }), [])
  assert.equal(fetched, 0)

  // Graceful offline fallback on network failure
  const networkFallback = await searchCities('toronto', {
    fetcher: async () => { throw new Error('offline') },
  })
  assert.equal(networkFallback[0].name, 'Toronto')

  // Graceful offline fallback on non-OK response and empty remote results
  const httpFallback = await searchCities('toronto', {
    fetcher: async () => ({ ok: false, json: async () => ({}) }),
  })
  assert.equal(httpFallback[0].name, 'Toronto')

  const emptyRemoteFallback = await searchCities('toronto', {
    fetcher: async () => ({ ok: true, json: async () => ({ results: [] }) }),
  })
  assert.equal(emptyRemoteFallback[0].name, 'Toronto')

  // Rethrows AbortError without swallowing cancellation
  const abortError = new DOMException('Aborted', 'AbortError')
  await assert.rejects(searchCities('toronto', {
    fetcher: async () => { throw abortError },
  }), error => error.name === 'AbortError')

  // Deduplicates matching remote/offline entries, fills missing fields, and respects limit
  const merged = await searchCities('toronto', {
    limit: 2,
    fetcher: async () => ({
      ok: true,
      json: async () => ({
        results: [
          { name: 'Toronto', latitude: 43.7064, longitude: -79.3986 },
          { name: 'Toronto', latitude: 43.7064, longitude: -79.3986, displayName: 'Duplicate Toronto' },
          { name: 'Toronto Island', admin1: 'Ontario', country: 'Canada', latitude: 43.62, longitude: -79.38, timezone: 'America/Toronto' },
          { name: 'Toronto North', admin1: 'Ontario', country: 'Canada', latitude: 43.9, longitude: -79.4, timezone: 'America/Toronto' },
        ],
      }),
    }),
  })
  assert.equal(merged.length, 2)
  assert.equal(merged[0].name, 'Toronto')
  assert.equal(merged[0].admin1, '')
  assert.equal(merged[0].country, '')
  assert.ok(isValidTimezone(merged[0].timezone))
  assert.equal(merged[1].name, 'Toronto Island')
})

test('supportedTimezones and defaultTimezone fall back cleanly when Intl APIs fail', () => {
  const originalSupportedValuesOf = Intl.supportedValuesOf
  try {
    Intl.supportedValuesOf = () => { throw new Error('unsupported') }
    const fallbackOnThrow = supportedTimezones()
    assert.ok(fallbackOnThrow.includes('UTC'))
    assert.ok(fallbackOnThrow.includes('America/Toronto'))

    Intl.supportedValuesOf = undefined
    const fallbackWhenMissing = supportedTimezones()
    assert.ok(fallbackWhenMissing.includes('Pacific/Auckland'))
  } finally {
    Intl.supportedValuesOf = originalSupportedValuesOf
  }

  const originalDateTimeFormat = Intl.DateTimeFormat
  try {
    Intl.DateTimeFormat = function () { throw new Error('broken intl') }
    assert.equal(defaultTimezone(), 'UTC')
  } finally {
    Intl.DateTimeFormat = originalDateTimeFormat
  }
})
