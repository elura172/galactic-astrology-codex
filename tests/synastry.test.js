import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseCodex } from '../src/codex.js'
import { resolveHistoricalSky } from '../src/historical-skies.js'
import { compareCharts, resolveComparisonTarget } from '../src/synastry.js'

const glyphs = parseCodex(
  await readFile(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8'),
)

test('compareCharts detects shared personal courts and synastry between historical figures (Lennon ↔ Picasso)', () => {
  const lennon = resolveHistoricalSky('lennon', glyphs, 'geocentric')
  const picasso = resolveComparisonTarget({
    glyphs,
    mode: 'historical',
    historicalId: 'picasso',
    perspective: 'geocentric',
  })
  assert.ok(picasso)
  assert.equal(picasso.label, 'Pablo Picasso')

  const result = compareCharts({
    glyphs,
    chartA: {
      label: lennon.subject.name,
      glyphPlacements: lennon.glyphPlacements,
      majorPlacements: lennon.majorPlacements,
      companionGlyphPlacements: lennon.companionGlyphPlacements,
      companionMajorPlacements: lennon.companionMajorPlacements,
    },
    chartB: picasso,
    perspective: 'geocentric',
  })

  assert.ok(result)
  assert.equal(result.perspective, 'geocentric')
  assert.ok(
    result.sharedCourts.some((sc) => sc.planetName === 'Mercury' && sc.glyphName === 'Sappho'),
    'Expected Lennon and Picasso to share the Mercury ☌ Sappho court',
  )
  assert.ok(result.summaryLine.length > 0)
  assert.ok(result.lineageComparison.lineagesA.length > 0)
  assert.ok(result.lineageComparison.lineagesB.length > 0)
})

test('resolveComparisonTarget casts custom second birth charts offline in both frames and compares cleanly', () => {
  for (const perspective of ['geocentric', 'heliocentric']) {
    const customA = resolveComparisonTarget({
      glyphs,
      mode: 'custom',
      customTimestamp: '1988-07-14T16:30:00.000Z',
      customLabel: 'Chart Alpha',
      perspective,
    })
    const customB = resolveComparisonTarget({
      glyphs,
      mode: 'custom',
      customTimestamp: '1991-03-22T09:15:00.000Z',
      customLabel: 'Chart Beta',
      perspective,
    })

    assert.ok(customA && customB)
    assert.equal(customA.majorPlacements.length, perspective === 'heliocentric' ? 9 : 10)
    assert.equal(customB.majorPlacements.length, perspective === 'heliocentric' ? 9 : 10)

    const cmp = compareCharts({ glyphs, chartA: customA, chartB: customB, perspective })
    assert.ok(cmp)
    assert.equal(cmp.chartA.label, 'Chart Alpha')
    assert.equal(cmp.chartB.label, 'Chart Beta')
    assert.ok(Array.isArray(cmp.sharedCourts))
    assert.ok(Array.isArray(cmp.sharedInvariants))
    assert.ok(Array.isArray(cmp.planetConjunctions))
    assert.ok(Array.isArray(cmp.planetaryLatticeChords))
    assert.ok(Array.isArray(cmp.mutualCourtActivations.aIntoB))
    assert.ok(Array.isArray(cmp.mutualCourtActivations.bIntoA))
  }
})

test('resolveComparisonTarget and compareCharts guard invalid inputs cleanly', () => {
  assert.equal(
    resolveComparisonTarget({ glyphs, mode: 'historical', historicalId: 'does-not-exist' }),
    null,
  )
  assert.equal(
    resolveComparisonTarget({ glyphs, mode: 'custom', customTimestamp: 'not-a-date' }),
    null,
  )
  assert.equal(compareCharts({ glyphs, chartA: null, chartB: null }), null)
})
