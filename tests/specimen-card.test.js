import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseShareParams,
  buildShareUrl,
  renderSpecimenCardSvg,
  renderSynastrySpecimenCardSvg,
} from '../src/specimen-card.js'

test('parseShareParams and buildShareUrl round-trip historical archive figures, frames, and turning points', () => {
  const url = buildShareUrl({
    origin: 'https://example.org',
    pathname: '/',
    tab: 'reading',
    perspective: 'heliocentric',
    activeHistoricalId: 'lennon',
    turningPointId: 'lennon-imagine',
  })
  assert.match(url, /tab=reading/)
  assert.match(url, /frame=heliocentric/)
  assert.match(url, /figure=lennon/)
  assert.match(url, /tp=lennon-imagine/)

  const parsed = parseShareParams(new URL(url).search)
  assert.equal(parsed.kind, 'historical')
  assert.equal(parsed.figureId, 'lennon')
  assert.equal(parsed.frame, 'heliocentric')
  assert.equal(parsed.turningPointId, 'lennon-imagine')
  assert.equal(parsed.tab, 'reading')
})

test('parseShareParams rejects unknown figures/turning points and round-trips custom natal coordinates without personal names', () => {
  const natalUrl = buildShareUrl({
    origin: 'https://example.org',
    tab: 'reading',
    perspective: 'geocentric',
    skyMode: 'birth',
    birthParams: {
      name: 'PRIVATE NAME MUST NOT APPEAR',
      moment: '1985-06-15T14:30',
      city: 'Montreal, Canada',
      latitude: 45.5017,
      longitude: -73.5673,
      timezone: 'America/Toronto',
      confidence: 'approximate',
    },
  })
  assert.ok(!natalUrl.includes('PRIVATE'), 'Share URL must never leak personal names')

  const parsed = parseShareParams(new URL(natalUrl).search)
  assert.equal(parsed.kind, 'natal')
  assert.equal(parsed.moment, '1985-06-15T14:30')
  assert.equal(parsed.timezone, 'America/Toronto')
  assert.equal(parsed.confidence, 'approximate')
  assert.ok(Math.abs(parsed.latitude - 45.5017) < 0.001)
  assert.ok(Math.abs(parsed.longitude - -73.5673) < 0.001)

  const invalid = parseShareParams('?figure=unknown-person&frame=bogus&tab=nope')
  assert.equal(invalid.kind, 'default')
  assert.equal(invalid.tab, null)
  assert.equal(invalid.frame, null)
})

test('parseShareParams and buildShareUrl round-trip displayed live-sky instants and omit empty natal coordinates', () => {
  const liveUrl = buildShareUrl({
    origin: 'https://example.org',
    tab: 'reading',
    perspective: 'geocentric',
    skyMode: 'live',
    skyTimestamp: '2026-12-25T01:34:12.000Z',
    liveCoords: { latitude: 43.6532, longitude: -79.3832 },
  })
  assert.match(liveUrl, /mode=live/)
  assert.match(liveUrl, /instant=2026-12-25T01%3A34Z/)

  const parsedLive = parseShareParams(new URL(liveUrl).search)
  assert.equal(parsedLive.kind, 'live')
  assert.equal(parsedLive.instant, '2026-12-25T01:34:00.000Z')
  assert.equal(parsedLive.frame, 'geocentric')
  assert.ok(Math.abs(parsedLive.latitude - 43.6532) < 0.001)
  assert.ok(Math.abs(parsedLive.longitude - -79.3832) < 0.001)

  const coordlessNatalUrl = buildShareUrl({
    origin: 'https://example.org',
    tab: 'reading',
    perspective: 'geocentric',
    skyMode: 'birth',
    birthParams: {
      moment: '1991-09-24T12:00',
      timezone: 'UTC',
      latitude: '',
      longitude: '',
      confidence: 'exact',
    },
  })
  assert.ok(
    !coordlessNatalUrl.includes('lat='),
    'Empty string latitude must not serialize as 0.0000',
  )
  const parsedCoordless = parseShareParams(new URL(coordlessNatalUrl).search)
  assert.equal(parsedCoordless.kind, 'natal')
  assert.equal(parsedCoordless.latitude, null)
  assert.equal(parsedCoordless.longitude, null)
})

test('parseShareParams and buildShareUrl round-trip synastry comparisons and reject self-comparisons', () => {
  const cmpUrl = buildShareUrl({
    origin: 'https://example.org',
    tab: 'reading',
    perspective: 'geocentric',
    activeHistoricalId: 'lennon',
    compareFigureId: 'picasso',
  })
  assert.match(cmpUrl, /figure=lennon/)
  assert.match(cmpUrl, /compare=picasso/)

  const parsedCmp = parseShareParams(new URL(cmpUrl).search)
  assert.equal(parsedCmp.kind, 'historical')
  assert.equal(parsedCmp.figureId, 'lennon')
  assert.deepEqual(parsedCmp.compare, { mode: 'historical', figureId: 'picasso' })

  const selfCmp = parseShareParams('?figure=lennon&compare=lennon')
  assert.equal(selfCmp.compare, null)

  const customCmpUrl = buildShareUrl({
    origin: 'https://example.org',
    tab: 'reading',
    perspective: 'heliocentric',
    activeHistoricalId: 'bowie',
    compareMoment: '1990-06-21T12:00',
  })
  const parsedCustom = parseShareParams(new URL(customCmpUrl).search)
  assert.deepEqual(parsedCustom.compare, { mode: 'custom', moment: '1990-06-21T12:00' })
})

test('renderSpecimenCardSvg outputs valid, XML-escaped archival SVG with courts, invariants, and provenance', () => {
  const svg = renderSpecimenCardSvg({
    title: 'John Lennon (1940–1980)',
    subtitle: '1940-10-09 18:30 BST · Liverpool, England & Music',
    perspective: 'heliocentric',
    roddenRating: 'A',
    ephemerisSource: 'NASA/JPL Horizons (Historical Archive)',
    sentence: 'A voice of <lyric> resonance & liberation.',
    seedVow: 'Hold clear song at the meridian.',
    courts: [{ planetName: 'Neptune', courtiers: [{ name: 'Quaoar', orb: 0.0 }] }],
    invariants: [
      { glyphName: 'Quaoar', planetName: 'Neptune', primaryOrb: 0.0, companionOrb: 0.209 },
    ],
    shareUrl: 'https://example.org/?tab=reading&figure=lennon&frame=heliocentric',
  })

  assert.ok(svg.startsWith('<?xml version="1.0"'))
  assert.ok(svg.includes('<svg xmlns="http://www.w3.org/2000/svg"'))
  assert.ok(svg.includes('John Lennon (1940–1980)'))
  assert.ok(svg.includes('RODDEN A'))
  assert.ok(svg.includes('Quaoar ☌ Neptune'))
  assert.ok(
    svg.includes('&lt;lyric&gt; resonance &amp; liberation'),
    'Must XML-escape user/text content',
  )
  assert.ok(svg.endsWith('</svg>'))
})

test('renderSynastrySpecimenCardSvg outputs valid, XML-escaped archival synastry SVG', () => {
  const svg = renderSynastrySpecimenCardSvg(
    {
      perspective: 'geocentric',
      chartA: { label: 'John Lennon', subtitle: '1940–1980 · Rodden A' },
      chartB: { label: 'Pablo Picasso & <Studio>', subtitle: '1881–1973 · Rodden AA' },
      summaryLine: '2 shared courts · 1 lattice chord ≤0.25° · Sirius bridge',
      sharedCourts: [{ planetName: 'Mercury', glyphName: 'Sappho', orbA: 0.42, orbB: 0.88 }],
      sharedInvariants: [
        { planetName: 'Neptune', glyphName: 'Quaoar', aGeoOrb: 0.001, bGeoOrb: 1.12 },
      ],
      planetConjunctions: [{ planetA: 'Venus', planetB: 'Jupiter', orb: 0.65 }],
      planetaryLatticeChords: [{ planetA: 'Sun', aspect: 'Mirror', planetB: 'Pluto', orb: 0.14 }],
      mutualCourtActivations: {
        aIntoB: [{ sourcePlanet: 'Mercury', glyphName: 'Sappho', orb: 0.31 }],
        bIntoA: [],
      },
      lineageComparison: {
        lineagesA: ['Sirius', 'Lyra'],
        lineagesB: ['Sirius', 'Orion'],
        sharedLineages: ['Sirius'],
      },
    },
    {
      ephemerisSource: 'NASA/JPL Horizons',
      shareUrl: 'https://example.org/?tab=reading&figure=lennon&compare=picasso',
    },
  )

  assert.ok(svg.startsWith('<?xml version="1.0"'))
  assert.ok(svg.includes('EARTH VESSEL SYNASTRY'))
  assert.ok(svg.includes('John Lennon'))
  assert.ok(svg.includes('Pablo Picasso &amp; &lt;Studio&gt;'))
  assert.ok(svg.includes('Mercury ☌ Sappho'))
  assert.ok(svg.includes('SHARED BRIDGE: Sirius'))
  assert.ok(svg.endsWith('</svg>'))

  // Regression guard: heliocentric synastry card must display heliocentric invariant orbs, not geocentric
  const helioSvg = renderSynastrySpecimenCardSvg({
    perspective: 'heliocentric',
    chartA: { label: 'Ada Lovelace', subtitle: '1815–1852' },
    chartB: { label: 'Frida Kahlo', subtitle: '1907–1954' },
    summaryLine: '1 dual-frame invariant',
    sharedInvariants: [
      {
        planetName: 'Neptune',
        glyphName: 'Anubis',
        aGeoOrb: 1.57,
        bGeoOrb: 1.22,
        aHelioOrb: 1.53,
        bHelioOrb: 1.99,
      },
    ],
    sharedCourts: [{ planetName: 'Neptune', glyphName: 'Anubis', orbA: 1.53, orbB: 1.99 }],
  })
  assert.ok(helioSvg.includes('SOLAR ROOT SYNASTRY'))
  assert.ok(
    helioSvg.includes('1.53° / 1.99°'),
    'Heliocentric card must print heliocentric invariant orbs',
  )
  assert.ok(
    !helioSvg.includes('1.57° / 1.22°'),
    'Heliocentric card must not print geocentric invariant orbs',
  )
})
