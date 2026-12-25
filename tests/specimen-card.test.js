import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseShareParams,
  buildShareUrl,
  renderSpecimenCardSvg,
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
  assert.ok(Math.abs(parsed.longitude - (-73.5673)) < 0.001)

  const invalid = parseShareParams('?figure=unknown-person&frame=bogus&tab=nope')
  assert.equal(invalid.kind, 'default')
  assert.equal(invalid.tab, null)
  assert.equal(invalid.frame, null)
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
    courts: [
      { planetName: 'Neptune', courtiers: [{ name: 'Quaoar', orb: 0.0 }] },
    ],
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
  assert.ok(svg.includes('&lt;lyric&gt; resonance &amp; liberation'), 'Must XML-escape user/text content')
  assert.ok(svg.endsWith('</svg>'))
})
