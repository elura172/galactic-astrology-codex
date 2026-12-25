import test from 'node:test'
import assert from 'node:assert/strict'
import { computeSightingPreview, formatCoordinates, formatSiderealTime } from '../src/sighting-preview.js'

const TORONTO = {
  moment: '1990-05-20T00:56',
  confidence: 'exact',
  city: 'Toronto, Ontario, Canada',
  latitude: 43.6479,
  longitude: -79.4001,
  timezone: 'America/Toronto',
}

test('computeSightingPreview returns 10 geocentric bodies and valid angles synchronously', () => {
  const preview = computeSightingPreview({
    skyMode: 'birth',
    birthParams: TORONTO,
    perspective: 'geocentric',
  })

  assert.equal(preview.isValid, true)
  assert.equal(preview.isHelio, false)
  assert.equal(preview.planets.length, 10)
  assert.equal(preview.planets[0].name, 'Sun')
  assert.equal(preview.planets[1].name, 'Moon')
  assert.equal(preview.anglesSilent, false)
  assert.ok(preview.angles)
  assert.ok(Number.isFinite(preview.angles.ascendant))
  assert.ok(Number.isFinite(preview.angles.midheaven))
  assert.ok(Number.isFinite(preview.angles.siderealTime))
  assert.match(preview.anglesSummary, /^ASC .+ · MC .+$/)
  assert.match(preview.siderealTimeLabel, /^\d{2}h \d{2}m · \d+\.\d°$/)
  assert.equal(preview.coordinatesLabel, '43.6479° N, 79.4001° W')
})

test('computeSightingPreview switches to 9 heliocentric bodies and suppresses terrestrial angles', () => {
  const preview = computeSightingPreview({
    skyMode: 'birth',
    birthParams: TORONTO,
    perspective: 'heliocentric',
  })

  assert.equal(preview.isHelio, true)
  assert.equal(preview.planets.length, 9)
  assert.equal(preview.planets[0].name, 'Earth')
  assert.equal(preview.planets.some(p => p.name === 'Sun' || p.name === 'Moon'), false)
  assert.equal(preview.angles, null)
  assert.match(preview.anglesSummary, /Solar frame/i)
})

test('computeSightingPreview silences angles and applies noon convention when time confidence is unknown', () => {
  const preview = computeSightingPreview({
    skyMode: 'birth',
    birthParams: { ...TORONTO, confidence: 'unknown' },
    perspective: 'geocentric',
  })

  assert.equal(preview.isUnknownTime, true)
  assert.equal(preview.angles, null)
  assert.equal(preview.anglesSilent, true)
  assert.equal(preview.effectiveLocalMoment, '1990-05-20T12:00')
  assert.match(preview.anglesSummary, /Silent/i)
  assert.match(preview.siderealTimeLabel, /Silent/i)
})

test('editing date, time, or coordinates immediately shifts preview planets and angles', () => {
  const base = computeSightingPreview({
    skyMode: 'birth',
    birthParams: TORONTO,
    perspective: 'geocentric',
  })
  const shiftedTime = computeSightingPreview({
    skyMode: 'birth',
    birthParams: { ...TORONTO, moment: '1990-05-20T06:56' },
    perspective: 'geocentric',
  })
  const shiftedCity = computeSightingPreview({
    skyMode: 'birth',
    birthParams: {
      ...TORONTO,
      city: 'Kyoto, Japan',
      latitude: 35.0116,
      longitude: 135.7681,
      timezone: 'Asia/Tokyo',
    },
    perspective: 'geocentric',
  })

  assert.notEqual(base.angles.ascendant, shiftedTime.angles.ascendant)
  assert.notEqual(base.angles.midheaven, shiftedTime.angles.midheaven)
  assert.notEqual(base.angles.ascendant, shiftedCity.angles.ascendant)
  assert.notEqual(base.draftSignature, shiftedTime.draftSignature)
  assert.notEqual(base.draftSignature, shiftedCity.draftSignature)
})

test('invalid or partial draft dates degrade gracefully without throwing', () => {
  const preview = computeSightingPreview({
    skyMode: 'birth',
    birthParams: { ...TORONTO, moment: '1990-05' },
    perspective: 'geocentric',
    nowDate: new Date('2026-09-28T04:31:00.000Z'),
  })

  assert.equal(preview.isValid, false)
  assert.equal(preview.planets.length, 10)
  assert.equal(formatSiderealTime(NaN), 'Silent')
  assert.equal(formatCoordinates('', ''), 'Coordinates not set')
})
