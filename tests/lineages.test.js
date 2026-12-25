import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cleanText, parseLineages } from '../src/lineages.js'

const lineageMarkdown = readFileSync(
  fileURLToPath(new URL('../star_lineage_companion_codex.md', import.meta.url)),
  'utf8'
)

test('cleanText strips markdown emphasis and collapses whitespace', () => {
  assert.equal(cleanText('  **Hello**   *World*\n  Line  '), 'Hello World Line')
  assert.equal(cleanText(null), '')
  assert.equal(cleanText(undefined), '')
  assert.equal(cleanText(''), '')
})

test('parseLineages parses all 12 star lineages from companion codex', () => {
  const lineages = parseLineages(lineageMarkdown)
  assert.equal(lineages.length, 12)

  lineages.forEach((lineage, idx) => {
    assert.equal(lineage.index, idx)
    assert.ok(lineage.name.length > 0, `lineage ${idx} should have a name`)
    assert.ok(lineage.essence.length > 0, `lineage ${lineage.name} should have an essence`)
    assert.ok(lineage.starOrigin.length > 0, `lineage ${lineage.name} should have a starOrigin`)
    assert.ok(Array.isArray(lineage.echoes), `lineage ${lineage.name} should have an echoes array`)
    assert.ok(lineage.echoes.length > 0, `lineage ${lineage.name} should have at least one echo`)
    for (const echo of lineage.echoes) {
      assert.ok(echo.body)
      assert.ok(echo.cat)
      assert.ok(echo.station)
      assert.ok(echo.office)
      if (echo.seat !== null) {
        assert.ok(Number.isInteger(echo.seat) && echo.seat >= 1 && echo.seat <= 108)
      }
    }
  })
})

test('parseLineages handles empty or malformed input gracefully', () => {
  assert.deepEqual(parseLineages(''), [])
  assert.deepEqual(parseLineages(null), [])
  assert.deepEqual(parseLineages('# No lineage headings here'), [])
})

test('parseLineages parses a minimal synthetic lineage section with echoes', () => {
  const sample = `
| 1 | Vega | Luminous Vow |

## ✧ LINEAGE I: VEGA
*The Star of the Harp*

> *First quote line*

**Star Origin:** Lyra constellation

**Functions:** Harmonic anchoring

**Ritual Mantra:** "Sound the vow"

**Crystal Allies:** Clear Quartz

**Closing Thought:** Keep the tone.

### ✦ Glyph Echoes
| Body | Cat | Station | Office |
| --- | --- | --- | --- |
| Mnemosyne | (57) | Face I.1 | Memory Keeper |
`
  const [vega] = parseLineages(sample)
  assert.equal(vega.name, 'Vega')
  assert.equal(vega.essence, 'Luminous Vow')
  assert.equal(vega.subtitle, 'The Star of the Harp')
  assert.equal(vega.quote, 'First quote line')
  assert.equal(vega.starOrigin, 'Lyra constellation')
  assert.equal(vega.functions, 'Harmonic anchoring')
  assert.equal(vega.mantra, 'Sound the vow')
  assert.equal(vega.crystals, 'Clear Quartz')
  assert.equal(vega.closing, 'Keep the tone.')
  assert.deepEqual(vega.echoes, [
    {
      body: 'Mnemosyne',
      cat: '57',
      station: 'Face I.1',
      office: 'Memory Keeper',
      seat: 1,
    },
  ])
})
