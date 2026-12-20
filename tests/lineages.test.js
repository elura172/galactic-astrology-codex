import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseLineages } from '../src/lineages.js'
import { parseLineages as parseLineagesPhone } from '../dist-phone/codex-data.js'

const markdown = readFileSync(fileURLToPath(new URL('../star_lineage_companion_codex.md', import.meta.url)), 'utf8')
const lineages = parseLineages(markdown)

test('parses all twelve star lineages in canonical order', () => {
  assert.equal(lineages.length, 12)
  assert.deepEqual(
    lineages.map(lineage => lineage.name),
    [
      'Sirius',
      'Lyra',
      'Arcturus',
      'Pleiades',
      'Orion',
      'Andromeda',
      'Vega',
      'Aldebaran',
      'Antares',
      'Polaris',
      'Alpha Centauri',
      'Galactic Core',
    ],
  )
  assert.deepEqual(lineages.map(lineage => lineage.index), Array.from({ length: 12 }, (_, index) => index))
})

test('extracts core essences, subtitles, and quotes for every lineage', () => {
  for (const lineage of lineages) {
    assert.ok(lineage.essence.length > 0, `${lineage.name} should have a core essence`)
    assert.ok(lineage.subtitle.length > 0, `${lineage.name} should have a subtitle`)
    assert.ok(lineage.quote.length > 0, `${lineage.name} should have an opening quote`)
    assert.ok(!lineage.quote.includes('"'), `${lineage.name} quote should strip surrounding double quotes`)
    assert.ok(!lineage.subtitle.includes('*'), `${lineage.name} subtitle should strip markdown emphasis`)
  }

  const sirius = lineages[0]
  assert.equal(sirius.essence, 'Precision, frequency mastery, divine order')
  assert.equal(sirius.subtitle, 'The Architects of Sacred Order — braided to Ring VI')
  assert.equal(sirius.quote, 'I do not seek truth. I calibrate until the signal is clean.')
})

test('extracts cleaned metadata fields for lineages', () => {
  for (const lineage of lineages) {
    assert.ok(lineage.starOrigin.length > 0, `${lineage.name} should have starOrigin`)
    assert.ok(lineage.functions.length > 0, `${lineage.name} should have functions`)
    assert.ok(lineage.crystals.length > 0, `${lineage.name} should have crystals`)
    assert.ok(lineage.closing.length > 0, `${lineage.name} should have closing`)
    assert.ok(!lineage.starOrigin.includes('*'), `${lineage.name} starOrigin should strip markdown stars`)
    assert.ok(!lineage.mantra.includes('"'), `${lineage.name} mantra should strip double quotes`)
  }

  const sirius = lineages[0]
  assert.match(sirius.starOrigin, /^Sirius A\/B/)
  assert.match(sirius.mantra, /^I build what must outlast me\./)
  assert.match(sirius.crystals, /Lapis Lazuli/)
  assert.match(sirius.closing, /^Sirius does not dazzle\./)
})

test('extracts glyph echoes with seat numbers and outer court stations', () => {
  for (const lineage of lineages) {
    assert.ok(lineage.echoes.length > 0, `${lineage.name} should have glyph echoes`)
    const seated = lineage.echoes.filter(echo => echo.seat !== null)
    assert.ok(seated.length > 0, `${lineage.name} should have at least one seated glyph echo`)

    for (const echo of lineage.echoes) {
      assert.ok(echo.body.length > 0 && echo.body !== 'Body', `${lineage.name} echo should have a valid body name`)
      assert.ok(echo.cat.length > 0, `${lineage.name} echo ${echo.body} should have a catalogue number`)
      assert.ok(echo.station.length > 0, `${lineage.name} echo ${echo.body} should have a station`)
      assert.ok(echo.office.length > 0, `${lineage.name} echo ${echo.body} should have an office description`)
      if (echo.seat !== null) {
        assert.ok(Number.isInteger(echo.seat) && echo.seat >= 1 && echo.seat <= 108, `invalid seat ${echo.seat}`)
      }
    }
  }

  const sirius = lineages[0]
  const pallas = sirius.echoes.find(echo => echo.body === 'Pallas Athene')
  assert.deepEqual(pallas, {
    body: 'Pallas Athene',
    cat: '2',
    station: 'VI.46',
    office: "Strategic intelligence, pattern recognition — the architect's eye",
    seat: 46,
  })

  const imhotep = sirius.echoes.find(echo => echo.body === 'Imhotep')
  assert.equal(imhotep.station, 'Outer Court')
  assert.equal(imhotep.seat, null)
})

test('phone bundle parseLineages matches canonical src/lineages.js output', () => {
  assert.deepEqual(parseLineagesPhone(markdown), lineages)
})
