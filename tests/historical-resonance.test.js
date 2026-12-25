import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseCodex } from '../src/codex.js'
import { resolveHistoricalSky } from '../src/historical-skies.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import { matchHistoricalResonances } from '../src/historical-resonance.js'

const glyphs = parseCodex(
  await readFile(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8'),
)

test('matchHistoricalResonances evaluates all 40 verified figures for a custom sky and ranks Top 3 cleanly', () => {
  const geo = computeInstantSky({
    glyphs,
    instant: '2000-01-01T12:00:00.000Z',
    perspective: 'geocentric',
  })
  const helio = computeInstantSky({
    glyphs,
    instant: '2000-01-01T12:00:00.000Z',
    perspective: 'heliocentric',
  })

  const res = matchHistoricalResonances({
    glyphs,
    glyphPlacements: geo.glyphPlacements,
    majorPlacements: geo.majorPlacements,
    companionGlyphPlacements: helio.glyphPlacements,
    companionMajorPlacements: helio.majorPlacements,
    perspective: 'geocentric',
    topN: 3,
  })

  assert.equal(res.evaluatedCount, 40)
  assert.equal(res.matches.length, 3)
  assert.ok(res.matches[0].score >= res.matches[1].score)
  assert.ok(res.matches[1].score >= res.matches[2].score)
  for (const match of res.matches) {
    assert.ok(match.subject?.id)
    assert.ok(match.summaryLine.length > 0)
    assert.ok(
      match.sharedCourts.length > 0 ||
        match.synastryLocks.length > 0 ||
        match.sharedInvariants.length > 0 ||
        match.sharedLineages.length > 0,
    )
  }
})

test('matchHistoricalResonances excludes the active historical figure itself and works in heliocentric frame', () => {
  for (const perspective of ['geocentric', 'heliocentric']) {
    const lennon = resolveHistoricalSky('lennon', glyphs, perspective)
    const res = matchHistoricalResonances({
      glyphs,
      glyphPlacements: lennon.glyphPlacements,
      majorPlacements: lennon.majorPlacements,
      companionGlyphPlacements: lennon.companionGlyphPlacements,
      companionMajorPlacements: lennon.companionMajorPlacements,
      perspective,
      excludeSubjectId: 'lennon',
      topN: 3,
    })

    assert.equal(res.evaluatedCount, 39)
    assert.equal(res.matches.length, 3)
    assert.ok(
      res.matches.every((m) => m.subject.id !== 'lennon'),
      'Must exclude active historical subject itself',
    )
  }
})

test('matchHistoricalResonances returns empty matches cleanly when placements are missing', () => {
  const empty = matchHistoricalResonances({
    glyphs,
    glyphPlacements: new Map(),
    majorPlacements: [],
    perspective: 'geocentric',
  })
  assert.equal(empty.evaluatedCount, 0)
  assert.deepEqual(empty.matches, [])
})
