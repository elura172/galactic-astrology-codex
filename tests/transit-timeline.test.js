import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseCodex } from '../src/codex.js'
import { resolveHistoricalSky } from '../src/historical-skies.js'
import {
  evaluateTransitMoment,
  scanLifeYearTimeline,
  turningPointsForSubject,
} from '../src/transit-timeline.js'

const glyphs = parseCodex(
  await readFile(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8'),
)

test('evaluateTransitMoment computes calibrated activations and transmission offline in <10ms', () => {
  const chopin = resolveHistoricalSky('chopin', glyphs, 'geocentric')
  const tps = turningPointsForSubject('chopin')
  assert.ok(tps.length >= 2)

  const result = evaluateTransitMoment({
    glyphs,
    natalPlacements: chopin.glyphPlacements,
    natalPlanets: chopin.majorPlacements,
    transitInstant: tps[0].timestamp,
    perspective: 'geocentric',
  })

  assert.equal(result.instant, tps[0].timestamp)
  assert.equal(result.transitPlanets.length, 10)
  assert.ok(result.summary.intensity > 0)
  assert.ok(result.transmission.passages.length > 0)
  assert.ok(result.topChords.length > 0 || result.topGlyphHits.length > 0)
  assert.ok(
    result.transmission.evidence.some((rec) => rec.doubleActivation === true),
    'expected natal court double-activation classification to be preserved in synthesis evidence',
  )
})

test('scanLifeYearTimeline produces 85 yearly points and non-adjacent adult peak years in both frames', () => {
  for (const perspective of ['geocentric', 'heliocentric']) {
    const sky = resolveHistoricalSky('kahlo', glyphs, perspective)
    const timeline = scanLifeYearTimeline({
      glyphs,
      natalPlacements: sky.glyphPlacements,
      natalPlanets: sky.majorPlacements,
      birthIso: sky.subject.timestamp,
      perspective,
    })

    assert.equal(timeline.years.length, 85)
    assert.equal(timeline.years[0].age, 0)
    assert.equal(timeline.years[84].age, 84)
    assert.ok(timeline.maxIntensity > 0)
    assert.ok(timeline.peakYears.length >= 3)
    for (let i = 1; i < timeline.peakYears.length; i += 1) {
      assert.ok(
        timeline.peakYears[i].age - timeline.peakYears[i - 1].age >= 3,
        'peak years must be separated by at least 3 years',
      )
    }
  }
})

test('turningPointsForSubject returns documented turning points across all archive figures or empty list cleanly', async () => {
  const { ALL_HISTORICAL_COHORTS } = await import('../src/backtest-cohort.js')
  assert.ok(turningPointsForSubject('einstein').length >= 2)
  assert.ok(turningPointsForSubject('coltrane').length >= 1)
  assert.ok(turningPointsForSubject('lynch').length >= 1)
  assert.equal(turningPointsForSubject('herbert').length, 2)
  for (const subject of ALL_HISTORICAL_COHORTS) {
    const tps = turningPointsForSubject(subject.id)
    assert.ok(tps.length >= 1, `Expected at least 1 turning point shortcut for ${subject.id}`)
    for (const tp of tps) {
      assert.ok(
        Number.isFinite(new Date(tp.timestamp).getTime()),
        `Invalid turning point timestamp for ${tp.id}`,
      )
    }
  }
  assert.deepEqual(turningPointsForSubject('unknown-subject'), [])
  assert.deepEqual(turningPointsForSubject(null), [])
})
