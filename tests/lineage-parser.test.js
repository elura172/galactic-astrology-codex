import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseLineages } from '../src/lineage-parser.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const markdown = readFileSync(join(root, 'star_lineage_companion_codex.md'), 'utf8')
const phoneEngine = await import('../dist-phone/codex-data.js')

const EXPECTED_KEYS = [
  'index', 'name', 'essence', 'subtitle', 'quote', 'starOrigin',
  'functions', 'mantra', 'crystals', 'closing', 'echoes',
]

const VALID_STATION_RE = /^(?:Outer Court|(?:[IVX]+|Nadir|Crown)\.\d{1,3}(?:\s*\/\s*(?:[IVX]+|Nadir|Crown)\.\d{1,3})?(?:\s*\(seam\))?)$/

test('parses all 12 star lineages with non-empty core fields including Polaris mantra', () => {
  const lineages = parseLineages(markdown)
  assert.equal(lineages.length, 12, 'expected all 12 star lineages')

  for (const [idx, lineage] of lineages.entries()) {
    assert.deepEqual(Object.keys(lineage), EXPECTED_KEYS, `unexpected object shape for ${lineage.name}`)
    assert.equal(lineage.index, idx)
    for (const field of ['name', 'essence', 'subtitle', 'quote', 'starOrigin', 'functions', 'mantra', 'crystals', 'closing']) {
      assert.equal(typeof lineage[field], 'string', `${lineage.name}.${field} must be a string`)
      assert.ok(lineage[field].length > 0, `${lineage.name}.${field} must be non-empty`)
    }
    assert.ok(Array.isArray(lineage.echoes) && lineage.echoes.length > 0, `${lineage.name}.echoes must be non-empty`)
  }

  const polaris = lineages.find(l => l.name === 'Polaris')
  assert.ok(polaris, 'Polaris lineage must be present')
  assert.match(polaris.mantra, /I remember the axis\./)
  assert.match(polaris.mantra, /You are Polaris-seeded\./)
})

test('bounds Galactic Core echoes to its 9 canonical entries without appendix bleed', () => {
  const lineages = parseLineages(markdown)
  const galacticCore = lineages.find(l => l.name === 'Galactic Core')
  assert.ok(galacticCore, 'Galactic Core lineage must be present')
  assert.equal(galacticCore.echoes.length, 9, 'Galactic Core must have exactly 9 canonical echoes')

  const bodies = galacticCore.echoes.map(e => e.body)
  assert.equal(new Set(bodies).size, 9, 'Galactic Core echoes must have unique bodies')
  assert.deepEqual(bodies, [
    'Orcus', 'Varuna', 'Altjira', 'Chaos', 'Protogeneia', 'Nyx', 'Karma', 'Siva', 'Tara',
  ])

  for (const echo of galacticCore.echoes) {
    assert.match(
      echo.station,
      VALID_STATION_RE,
      `unexpected station "${echo.station}" for ${echo.body} in Galactic Core`,
    )
  }

  const seats = galacticCore.echoes.map(e => e.seat)
  assert.deepEqual(seats, [91, 92, 93, null, null, null, null, null, 100])
})

test('dist-phone/codex-data.js parseLineages matches src/lineage-parser.js exactly', () => {
  const fromSrc = parseLineages(markdown)
  const fromPhone = phoneEngine.parseLineages(markdown)
  assert.deepEqual(fromPhone, fromSrc)
})

test('handles CRLF line endings identically to LF and stops after the first echo table', () => {
  const fromLf = parseLineages(markdown)
  const fromCrlf = parseLineages(markdown.replace(/\n/g, '\r\n'))
  assert.deepEqual(fromCrlf, fromLf)

  const synthetic = [
    '| 1 | Test Star | Test essence |',
    '',
    '## ✧ LINEAGE ONE: TEST STAR',
    '*The Test Subtitle*',
    '',
    '> *"Test quote."*',
    '',
    '**Star Origin:** Test origin',
    '',
    '**Functions:** Test functions',
    '',
    '### ✦ Glyph Echoes of Test Star',
    '| Body | Cat. # | Station | Office |',
    '|---|---|---|---|',
    '| Orcus | (90482) | Nadir.91 | First table echo |',
    '',
    'Trailing prose before a second table.',
    '',
    '| Body | Cat. # | Station | Office |',
    '|---|---|---|---|',
    '| Astraea | (5) | Outer Court | Second table should be ignored |',
    '',
    '**Ritual Transmission Prompt:**',
    'First prompt line.',
    'Second prompt line.',
    '',
    '**Crystal Allies:** Quartz',
    '',
    '**Closing Thought:** Closing line.',
  ].join('\r\n')

  const parsed = parseLineages(synthetic)
  assert.equal(parsed.length, 1)
  assert.equal(parsed[0].echoes.length, 1)
  assert.equal(parsed[0].echoes[0].body, 'Orcus')
  assert.equal(parsed[0].mantra, 'First prompt line. Second prompt line.')
})
