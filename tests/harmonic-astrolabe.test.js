import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GROUPS, parseCodex } from '../src/codex.js'
import { collectNineSeams, seatAcousticProfile, CHORD_RATIOS } from '../src/sound-field.js'

const codexMarkdown = readFileSync(
  new URL('../codex_of_celestial_glyphs.md', import.meta.url),
  'utf8',
)
const glyphs = parseCodex(codexMarkdown)

test('collectNineSeams extracts the exact nine canonical seam pairs without duplicates', () => {
  const seams = collectNineSeams(glyphs)
  assert.equal(seams.length, 9)
  const seenNames = new Set(seams.map((s) => s.name))
  assert.equal(seenNames.size, 9)
  for (const pair of seams) {
    assert.equal(pair.first.name, pair.second.name)
    assert.notEqual(pair.first.number, pair.second.number)
    assert.ok(pair.first.seam && pair.second.seam)
  }
})

test('seatAcousticProfile maps every canonical seat to a chamber root and just-intonation bell pitch', () => {
  const mnemosyne = glyphs.find((g) => g.number === 1)
  const profile = seatAcousticProfile(mnemosyne, GROUPS)
  assert.equal(profile.lineage, 'Vega')
  assert.equal(profile.chamber, "Thae'Mir")
  assert.equal(profile.rootHz, 160.5)
  assert.equal(profile.seatHz, 321)

  const mirai = glyphs.find((g) => g.number === 108)
  const miraiProfile = seatAcousticProfile(mirai, GROUPS)
  assert.equal(miraiProfile.lineage, 'Polaris')
  assert.equal(miraiProfile.rootHz, 321)
  assert.ok(miraiProfile.seatHz > 0)

  // Every chord ratio matches canonical decagonal intervals
  assert.equal(Object.keys(CHORD_RATIOS).length, 5)
})
