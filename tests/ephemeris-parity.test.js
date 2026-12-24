import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { computeMajorPlanets, moonLongitude as webMoonLongitude } from '../src/instant-ephemeris.js'
import { parseHorizonsPlacement as sharedParseHorizonsPlacement } from '../src/ephemeris-client.js'
import { parseHorizonsPlacement as serverParseHorizonsPlacement } from '../server/horizons.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const phoneEngine = await import('../dist-phone/codex-data.js')

const PARITY_INSTANT = '2026-06-21T12:00:00Z'

test('web and phone return identical geocentric planetary and lunar longitudes at 2026-06-21T12:00:00Z', () => {
  const webGeo = computeMajorPlanets(PARITY_INSTANT, 'geocentric')
  const phoneGeoDefault = phoneEngine.planetLongitudes(PARITY_INSTANT, 'geocentric')
  const phoneGeoWithMoon = phoneEngine.planetLongitudes(PARITY_INSTANT, 'geocentric', { includeMoon: true })

  assert.equal(webGeo.length, 10)
  assert.equal(phoneGeoDefault.length, 9)
  assert.equal(phoneGeoWithMoon.length, 10)

  const webByName = new Map(webGeo.map(body => [body.name, body]))
  for (const body of phoneGeoDefault) {
    assert.equal(body.longitude, webByName.get(body.name).longitude, `geocentric ${body.name} longitude mismatch`)
  }
  for (const body of phoneGeoWithMoon) {
    assert.equal(body.longitude, webByName.get(body.name).longitude, `geocentric (with Moon) ${body.name} longitude mismatch`)
  }

  const webMoon = webMoonLongitude(new Date(PARITY_INSTANT))
  const phoneMoon = phoneEngine.moonLongitude(PARITY_INSTANT)
  assert.equal(typeof webMoon, 'object')
  assert.equal(typeof webMoon.latitude, 'number')
  assert.equal(typeof phoneMoon, 'number')
  assert.equal(phoneMoon, webMoon.longitude)
  assert.equal(phoneMoon, webByName.get('Moon').longitude)
})

test('web and phone return identical heliocentric planetary longitudes at 2026-06-21T12:00:00Z', () => {
  const webHelio = computeMajorPlanets(PARITY_INSTANT, 'heliocentric')
  const phoneHelioDefault = phoneEngine.planetLongitudes(PARITY_INSTANT, 'heliocentric')
  const phoneHelioWithEarth = phoneEngine.planetLongitudes(PARITY_INSTANT, 'heliocentric', { includeEarth: true })

  assert.equal(webHelio.length, 9)
  assert.equal(phoneHelioDefault.length, 8)
  assert.equal(phoneHelioWithEarth.length, 9)

  const webByName = new Map(webHelio.map(body => [body.name, body]))
  for (const body of phoneHelioDefault) {
    assert.equal(body.longitude, webByName.get(body.name).longitude, `heliocentric ${body.name} longitude mismatch`)
  }
  for (const body of phoneHelioWithEarth) {
    assert.equal(body.longitude, webByName.get(body.name).longitude, `heliocentric (with Earth) ${body.name} longitude mismatch`)
  }
})

test('parseHorizonsPlacement detects No ephemeris for target across web, server, and phone runtimes', () => {
  const payload = { result: 'API VERSION: 1.2\nNo ephemeris for target "1;" after A.D. 2500' }
  assert.throws(() => sharedParseHorizonsPlacement(payload), /No ephemeris for target/)
  assert.throws(() => serverParseHorizonsPlacement(payload), /No ephemeris for target/)
  assert.throws(() => phoneEngine.parseHorizonsPlacement(payload), /No ephemeris for target/)
})

test('canonical math and Horizons protocol live in single shared src modules with no Node-only imports', () => {
  const keplerianSrc = readFileSync(join(root, 'src/keplerian.js'), 'utf8')
  const clientSrc = readFileSync(join(root, 'src/ephemeris-client.js'), 'utf8')
  const instantSrc = readFileSync(join(root, 'src/instant-ephemeris.js'), 'utf8')
  const phoneKeplerianSrc = readFileSync(join(root, 'src-phone/keplerian.js'), 'utf8')
  const phoneEphemerisSrc = readFileSync(join(root, 'src-phone/ephemeris.js'), 'utf8')
  const serverHorizonsSrc = readFileSync(join(root, 'server/horizons.js'), 'utf8')
  const phoneBundleSrc = readFileSync(join(root, 'dist-phone/codex-data.js'), 'utf8')

  assert.ok(!keplerianSrc.includes('node:'), 'src/keplerian.js must remain runtime-agnostic')
  assert.ok(!clientSrc.includes('node:'), 'src/ephemeris-client.js must remain runtime-agnostic')
  assert.ok(!phoneBundleSrc.includes('ephemeris-anchors.js'), 'phone bundle must not include ephemeris-anchors.js')

  for (const [label, source] of [
    ['src/instant-ephemeris.js', instantSrc],
    ['src-phone/keplerian.js', phoneKeplerianSrc],
  ]) {
    assert.ok(!/\bconst\s+PLANET_ELEMENTS\b/.test(source), `${label} must not duplicate PLANET_ELEMENTS`)
    assert.ok(!/\bfunction\s+helioXYZ\b/.test(source), `${label} must not duplicate helioXYZ`)
  }

  for (const [label, source] of [
    ['src-phone/ephemeris.js', phoneEphemerisSrc],
    ['server/horizons.js', serverHorizonsSrc],
  ]) {
    assert.ok(!/\bconst\s+HORIZONS_ENDPOINT\b/.test(source), `${label} must not duplicate HORIZONS_ENDPOINT`)
    assert.ok(!/\bfunction\s+horizonsUrl\b/.test(source), `${label} must not duplicate horizonsUrl`)
    assert.ok(!/\bfunction\s+parseHorizonsPlacement\b/.test(source), `${label} must not duplicate parseHorizonsPlacement`)
  }
})
