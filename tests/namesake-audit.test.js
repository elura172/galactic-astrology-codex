import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseCodex } from '../src/codex.js'
import {
  HORIZONS_SMALL_BODY_MIN_ISO,
  NAMESAKE_GLYPHS,
  auditNamesakeResonances,
} from '../src/namesake-audit.js'

const glyphs = parseCodex(
  await readFile(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8'),
)

test('NAMESAKE_GLYPHS match canonical Codex seats and catalogue commands', () => {
  const byNumber = new Map(glyphs.map((g) => [g.number, g]))
  assert.equal(NAMESAKE_GLYPHS.length, 7)
  assert.equal(HORIZONS_SMALL_BODY_MIN_ISO, '1599-12-11T00:00:00.000Z')

  for (const ng of NAMESAKE_GLYPHS) {
    for (const seat of ng.seats) {
      const glyph = byNumber.get(seat)
      assert.ok(glyph, `Missing seat ${seat} for ${ng.name}`)
      assert.equal(glyph.name, ng.name)
      assert.equal(glyph.catalogueId?.horizonsCommand, ng.command)
    }
  }
})

test('auditNamesakeResonances confirms self-resonance for Tesla, Goethe, and Chopin and cross-resonance across the cohort', () => {
  const audit = auditNamesakeResonances(glyphs)
  assert.equal(audit.cohortSize, 41)
  assert.equal(audit.selfResonance.length, 3)

  // All three post-1600 namesake figures activate their own namesake asteroid
  for (const item of audit.selfResonance) {
    assert.equal(item.activated, true, `Expected ${item.name} self-resonance hit`)
  }

  const goethe = audit.selfResonance.find((r) => r.selfId === 'goethe')
  assert.ok(
    goethe.frames.heliocentric.hits.some((h) => h.target === 'Mars' && h.orb < 0.6),
    'Expected Goethe Helio exact conjunction to Mars',
  )

  const chopin = audit.selfResonance.find((r) => r.selfId === 'chopin')
  assert.ok(
    chopin.frames.geocentric.hits.some(
      (h) => h.target === 'Pluto' && h.aspect === 'Gift' && h.orb < 0.05,
    ),
    'Expected Chopin Geo Gift lattice chord to Pluto',
  )

  const teslaCross = audit.crossResonance.find((r) => r.command === '2244;')
  assert.ok(
    teslaCross.matches.some((m) => m.subjectId === 'bowie' && m.target === 'Sun'),
    'Expected David Bowie Sun conjunction to 2244 Tesla',
  )

  const chopinCross = audit.crossResonance.find((r) => r.command === '3784;')
  assert.ok(
    chopinCross.matches.some((m) => m.subjectId === 'vangogh' && m.target === 'Sun' && m.orb < 0.2),
    'Expected Van Gogh exact Sun conjunction to 3784 Chopin',
  )
})
