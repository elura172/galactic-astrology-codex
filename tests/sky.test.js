import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchEphemerisInBatches, placementsBySeat, technicalRecord, uniqueMeasuredBodies, zodiacLabel } from '../src/sky.js'

const glyphs = [
  { number: 1, name: 'First face', catalogueId: { horizonsCommand: '57;' } },
  { number: 2, name: 'Seam face', catalogueId: { horizonsCommand: '57;' } },
  { number: 3, name: 'Invoked', catalogueId: null },
]

test('deduplicates ephemeris work while restoring every canonical seat', () => {
  assert.deepEqual(uniqueMeasuredBodies(glyphs), [{ command: '57;', name: 'First face' }])
  const placements = placementsBySeat([{ command: '57;', longitude: 359.5 }], glyphs)
  assert.equal(placements.size, 2)
  assert.equal(placements.get(1).name, 'First face')
  assert.equal(placements.get(2).name, 'Seam face')
})

test('formats measured longitude as degree within zodiac sign', () => {
  assert.equal(zodiacLabel(0), '0.00° Aries')
  assert.equal(zodiacLabel(359.5), '29.50° Pisces')
  assert.equal(zodiacLabel(-1), '29.00° Pisces')
})

test('fetches ephemeris batches in order and reports cumulative progress', async () => {
  const calls = []
  const progress = []
  const fetcher = async (_url, options) => {
    const request = JSON.parse(options.body)
    calls.push(request.bodies.map(body => body.command))
    return { ok: true, json: async () => ({ placements: request.bodies.map(body => ({ ...body, longitude: 1 })) }) }
  }
  const result = await fetchEphemerisInBatches({
    timestamp: '2000-01-01T12:00:00.000Z', bodies: [{ command: '1;' }, { command: '2;' }, { command: '3;' }],
    batchSize: 2, fetcher, onProgress: state => progress.push([state.completed, state.total]),
  })
  assert.deepEqual(calls, [['1;', '2;'], ['3;']])
  assert.deepEqual(progress, [[2, 3], [3, 3]])
  assert.equal(result.placements.length, 3)
})

test('honors cancellation before requesting another batch', async () => {
  const controller = new AbortController()
  const fetcher = async (_url, options) => {
    controller.abort()
    const request = JSON.parse(options.body)
    return { ok: true, json: async () => ({ placements: request.bodies }) }
  }
  await assert.rejects(fetchEphemerisInBatches({
    timestamp: '2000-01-01T12:00:00.000Z', bodies: [{ command: '1;' }, { command: '2;' }],
    batchSize: 1, signal: controller.signal, fetcher,
  }), error => error.name === 'AbortError')
})

test('builds an explicit technical record without birthplace or reader identity', () => {
  const record = technicalRecord({
    timestamp: '2000-01-01T12:00:00Z', mode: 'birth',
    placements: new Map([[1, { command: '1;', seat: 1, name: 'Ceres', longitude: 1, latitude: 2 }]]),
    planets: [], angles: null, houses: null, angleConfidence: null,
  })
  assert.equal(record.schema, 'celestial-glyphs/technical-record/v1')
  assert.equal(record.glyphPlacements.length, 1)
  assert.ok(!JSON.stringify(record).includes('birthplace'))
  assert.ok(!JSON.stringify(record).includes('reader'))
})

test('retries transient HTTP 504 HTML responses without throwing SyntaxError', async () => {
  let calls = 0
  const fetcher = async (_url, options) => {
    calls += 1
    assert.ok(options.signal instanceof AbortSignal, 'default timeout signal is attached when caller passes no signal')
    if (calls === 1) {
      return {
        ok: false,
        status: 504,
        json: async () => { throw new SyntaxError('Unexpected token < in JSON at position 0') },
      }
    }
    const request = JSON.parse(options.body)
    return { ok: true, status: 200, json: async () => ({ placements: request.bodies.map(b => ({ ...b, longitude: 42 })) }) }
  }
  const result = await fetchEphemerisInBatches({
    timestamp: '2000-01-01T12:00:00.000Z',
    bodies: [{ command: '1;' }],
    fetcher,
    baseDelayMs: 1,
  })
  assert.equal(calls, 2)
  assert.equal(result.placements[0].longitude, 42)
})

test('does not throw SyntaxError when HTML 504 persists across all retries', async () => {
  let calls = 0
  const fetcher = async () => {
    calls += 1
    return {
      ok: false,
      status: 504,
      json: async () => { throw new SyntaxError('Unexpected token < in JSON at position 0') },
    }
  }
  await assert.rejects(
    fetchEphemerisInBatches({
      timestamp: '2000-01-01T12:00:00.000Z',
      bodies: [{ command: '1;' }],
      fetcher,
      attempts: 3,
      baseDelayMs: 1,
    }),
    error => {
      assert.ok(!(error instanceof SyntaxError), 'must not surface SyntaxError on HTML gateway error')
      assert.match(error.message, /504/)
      return true
    },
  )
  assert.equal(calls, 3)
})

test('retries thrown network TypeError and TimeoutError failures', async () => {
  let calls = 0
  const fetcher = async (_url, options) => {
    calls += 1
    if (calls === 1) throw new TypeError('fetch failed')
    if (calls === 2) throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    const request = JSON.parse(options.body)
    return { ok: true, status: 200, json: async () => ({ placements: request.bodies.map(b => ({ ...b, longitude: 12 })) }) }
  }
  const result = await fetchEphemerisInBatches({
    timestamp: '2000-01-01T12:00:00.000Z',
    bodies: [{ command: '1;' }],
    fetcher,
    attempts: 3,
    baseDelayMs: 1,
  })
  assert.equal(calls, 3)
  assert.equal(result.placements[0].longitude, 12)
})

test('does not retry HTTP 400 validation errors', async () => {
  let calls = 0
  const fetcher = async () => {
    calls += 1
    return {
      ok: false,
      status: 400,
      json: async () => ({ error: 'A valid ISO timestamp is required.' }),
    }
  }
  await assert.rejects(
    fetchEphemerisInBatches({
      timestamp: 'invalid',
      bodies: [{ command: '1;' }],
      fetcher,
      attempts: 3,
      baseDelayMs: 1,
    }),
    /valid ISO timestamp/,
  )
  assert.equal(calls, 1)
})

test('does not retry caller-initiated AbortError during a batch request', async () => {
  const controller = new AbortController()
  let calls = 0
  const fetcher = async () => {
    calls += 1
    controller.abort()
    throw new DOMException('Aborted', 'AbortError')
  }
  await assert.rejects(
    fetchEphemerisInBatches({
      timestamp: '2000-01-01T12:00:00.000Z',
      bodies: [{ command: '1;' }],
      signal: controller.signal,
      fetcher,
      attempts: 3,
      baseDelayMs: 1,
    }),
    error => error.name === 'AbortError',
  )
  assert.equal(calls, 1)
})
