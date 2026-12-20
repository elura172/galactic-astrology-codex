import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAJOR_CITIES,
  defaultTimezone,
  formatCityDisplay,
  isValidTimezone,
  knownPlaceCount,
  placeLabels,
  resolveBirthplace,
  resolveBirthplaceAsync,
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
  assert.equal(torontoResults[0].latitude, 43.6532)
  assert.equal(torontoResults[0].longitude, -79.3832)

  const empty = searchOfflineCities('t')
  assert.deepEqual(empty, [])

  const londonResults = searchOfflineCities('london')
  assert.ok(londonResults.some(city => city.name === 'London' && city.country === 'United Kingdom'))

  const limited = searchOfflineCities('united states', { limit: 3 })
  assert.equal(limited.length, 3)
})

test('reconciles canonical coordinates and metadata across overlapping cities', () => {
  const toronto = resolveBirthplace('Toronto')
  assert.equal(toronto.latitude, 43.6532)
  assert.equal(toronto.longitude, -79.3832)
  assert.equal(toronto.timeZone, 'America/Toronto')

  const delhi = resolveBirthplace('Delhi')
  const delhiSearch = searchOfflineCities('Delhi')[0]
  assert.equal(delhi.latitude, 28.6139)
  assert.equal(delhi.longitude, 77.209)
  assert.equal(delhi.timeZone, 'Asia/Kolkata')
  assert.equal(delhiSearch.latitude, delhi.latitude)
  assert.equal(delhiSearch.longitude, delhi.longitude)
  assert.equal(delhiSearch.timezone, delhi.timeZone)

  const hongKong = resolveBirthplace('Hong Kong')
  assert.ok(hongKong && !hongKong.ambiguous)
  assert.equal(hongKong.country, 'China')
  assert.equal(hongKong.label, 'Hong Kong, China')

  const bengaluru = resolveBirthplace('Bengaluru')
  const bangalore = resolveBirthplace('Bangalore')
  assert.ok(bengaluru && bangalore)
  assert.equal(bengaluru.label, bangalore.label)
  assert.equal(bengaluru.latitude, bangalore.latitude)
  assert.equal(bengaluru.longitude, bangalore.longitude)
  assert.equal(searchOfflineCities('Bangalore')[0].displayName, bengaluru.label)

  const halifax = resolveBirthplace('Halifax')
  assert.ok(halifax && !halifax.ambiguous)
  assert.equal(halifax.timeZone, 'America/Halifax')
})

test('handles ambiguous bare city names, accent folding, and raw coordinates', async () => {
  const portlandResolved = resolveBirthplace('Portland')
  assert.ok(Array.isArray(portlandResolved.ambiguous))
  assert.equal(portlandResolved.ambiguous.length, 2)
  const resolvedLabels = portlandResolved.ambiguous.map(p => p.label).sort()
  assert.deepEqual(resolvedLabels, [
    'Portland, Maine, United States',
    'Portland, Oregon, United States',
  ])

  const portlandSearch = searchOfflineCities('Portland')
  const searchLabels = portlandSearch.map(c => c.displayName)
  assert.ok(searchLabels.includes('Portland, Oregon, United States'))
  assert.ok(searchLabels.includes('Portland, Maine, United States'))

  const bogotaResolved = resolveBirthplace('Bogotá')
  const bogotaSearch = searchOfflineCities('Bogotá')[0]
  assert.equal(bogotaResolved.label, 'Bogota, Colombia')
  assert.equal(bogotaSearch.displayName, 'Bogota, Colombia')
  assert.equal(bogotaSearch.latitude, bogotaResolved.latitude)
  assert.equal(bogotaSearch.longitude, bogotaResolved.longitude)

  const coordResolved = resolveBirthplace('40.71, -74.01')
  assert.equal(coordResolved.source, 'coordinates')
  assert.equal(coordResolved.latitude, 40.71)
  assert.equal(coordResolved.longitude, -74.01)
  assert.equal(coordResolved.timeZone, null)

  const coordSearch = searchOfflineCities('40.71, -74.01')
  assert.equal(coordSearch.length, 1)
  assert.equal(coordSearch[0].latitude, 40.71)
  assert.equal(coordSearch[0].longitude, -74.01)
  assert.equal(coordSearch[0].timezone, null)
  assert.equal(coordSearch[0].source, 'coordinates')

  assert.equal(resolveBirthplace('91, 0'), null)
  assert.deepEqual(searchOfflineCities('91, 0'), [])
  assert.equal(resolveBirthplace('0, 181'), null)
  assert.deepEqual(searchOfflineCities('0, 181'), [])

  const asyncCoord = await resolveBirthplaceAsync('40.71, -74.01')
  assert.equal(asyncCoord.source, 'coordinates')
  assert.equal(asyncCoord.latitude, 40.71)
})

test('every canonical gazetteer entry has a unique label, valid coordinates, and valid IANA timezone', () => {
  const labels = placeLabels()
  assert.equal(MAJOR_CITIES.length, knownPlaceCount())
  assert.equal(labels.length, MAJOR_CITIES.length)
  assert.equal(new Set(labels).size, labels.length, 'all canonical display labels must be unique')

  for (const city of MAJOR_CITIES) {
    const label = formatCityDisplay(city)
    assert.ok(Math.abs(city.latitude) <= 90, `latitude out of bounds for ${label}`)
    assert.ok(Math.abs(city.longitude) <= 180, `longitude out of bounds for ${label}`)
    assert.ok(isValidTimezone(city.timezone), `invalid timezone ${city.timezone} for ${label}`)
  }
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
