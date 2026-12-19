import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCodex } from '../src/codex.js'
import { computeInstantSky, hasCompleteHorizonsAnchor } from '../src/instant-ephemeris.js'

const codexMarkdown = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const codexGlyphs = parseCodex(codexMarkdown)

test('anchored 1990 geocentric epoch resolves all 105 seats and 10 major planets with zero network fetches', () => {
  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = () => {
    fetchCalls += 1
    throw new Error('Unexpected network fetch for bundled JPL anchor epoch')
  }

  try {
    const instant = '1990-05-20T04:56:00.000Z'
    assert.equal(
      hasCompleteHorizonsAnchor({ glyphs: codexGlyphs, instant, perspective: 'geocentric' }),
      true,
    )

    const result = computeInstantSky({ glyphs: codexGlyphs, instant, perspective: 'geocentric' })
    assert.equal(result.glyphPlacements.size, 105)
    assert.equal(result.majorPlacements.length, 10)
    assert.equal(fetchCalls, 0)

    for (const placement of result.glyphPlacements.values()) {
      assert.ok(Number.isFinite(placement.longitude))
      assert.ok(Number.isFinite(placement.latitude))
    }
    for (const major of result.majorPlacements) {
      assert.ok(Number.isFinite(major.longitude))
      assert.ok(Number.isFinite(major.latitude))
    }
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('recognizes all bundled geocentric and heliocentric JPL anchor epochs', () => {
  const anchoredCases = [
    ['2000-01-01T12:00:00.000Z', 'geocentric', 10],
    ['1990-05-20T04:56:00.000Z', 'geocentric', 10],
    ['2026-09-28T04:31:00.000Z', 'geocentric', 10],
    ['2026-09-29T07:24:00.000Z', 'heliocentric', 9],
    ['1990-06-27T01:32:00.000Z', 'heliocentric', 9],
  ]

  for (const [instant, perspective, expectedMajors] of anchoredCases) {
    assert.equal(
      hasCompleteHorizonsAnchor({ glyphs: codexGlyphs, instant, perspective }),
      true,
      `Expected ${instant} (${perspective}) to have complete bundled anchors`,
    )
    const result = computeInstantSky({ glyphs: codexGlyphs, instant, perspective })
    assert.equal(result.glyphPlacements.size, 105)
    assert.equal(result.majorPlacements.length, expectedMajors)
  }
})

test('returns false for unanchored timestamps, perspective mismatches, and invalid dates', () => {
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs: codexGlyphs, instant: '2024-06-15T12:00:00.000Z', perspective: 'geocentric' }),
    false,
  )
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs: codexGlyphs, instant: '2024-06-15T12:00:00.000Z', perspective: 'heliocentric' }),
    false,
  )
  // Perspective mismatches on otherwise anchored timestamps
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs: codexGlyphs, instant: '1990-05-20T04:56:00.000Z', perspective: 'heliocentric' }),
    false,
  )
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs: codexGlyphs, instant: '1990-06-27T01:32:00.000Z', perspective: 'geocentric' }),
    false,
  )
  assert.equal(
    hasCompleteHorizonsAnchor({ glyphs: codexGlyphs, instant: 'not-a-valid-date', perspective: 'geocentric' }),
    false,
  )
})

test('returns false when any measured glyph body is missing from ephemeris-anchors.js', () => {
  const glyphsWithUnanchoredBody = [
    ...codexGlyphs,
    { number: 999, name: 'Unanchored Test Body', catalogueId: { horizonsCommand: '999999;' } },
  ]

  assert.equal(
    hasCompleteHorizonsAnchor({
      glyphs: glyphsWithUnanchoredBody,
      instant: '1990-05-20T04:56:00.000Z',
      perspective: 'geocentric',
    }),
    false,
  )
})
