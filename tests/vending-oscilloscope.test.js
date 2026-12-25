import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sampleIdleHarmonicPoints,
  drawIdleHarmonicWave,
  drawLiveAnalyserWave,
} from '../src/components/vending/oscilloscope.js'

function createMockCanvasContext() {
  const ops = []
  return {
    ops,
    strokeStyle: '',
    lineWidth: 1,
    shadowColor: '',
    shadowBlur: 0,
    clearRect(x, y, w, h) {
      ops.push(['clearRect', x, y, w, h])
    },
    save() {
      ops.push(['save'])
    },
    restore() {
      ops.push(['restore'])
    },
    beginPath() {
      ops.push(['beginPath'])
    },
    moveTo(x, y) {
      ops.push(['moveTo', x, y])
    },
    lineTo(x, y) {
      ops.push(['lineTo', x, y])
    },
    stroke() {
      ops.push(['stroke', this.strokeStyle])
    },
  }
}

test('sampleIdleHarmonicPoints produces deterministic finite standing wave derived from rootHz', () => {
  const a1 = sampleIdleHarmonicPoints(176, 56, { rootHz: 144, binauralHz: 4.5, phase: 0 })
  const a2 = sampleIdleHarmonicPoints(176, 56, { rootHz: 144, binauralHz: 4.5, phase: 0 })
  const b = sampleIdleHarmonicPoints(176, 56, { rootHz: 214, binauralHz: 7.83, phase: 0 })

  assert.equal(a1.length, 176)
  assert.deepEqual(a1, a2)
  assert.ok(a1.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && p.y >= 0 && p.y <= 56))

  // Different rootHz/binauralHz should produce a distinct harmonic curve
  const maxDiff = Math.max(...a1.map((p, i) => Math.abs(p.y - b[i].y)))
  assert.ok(maxDiff > 4, `expected distinct standing curves, maxDiff=${maxDiff}`)
})

test('drawIdleHarmonicWave draws calibrated graticule and phosphor gold standing trace', () => {
  const ctx = createMockCanvasContext()
  drawIdleHarmonicWave(ctx, 176, 56, { rootHz: 160.5, binauralHz: 6.4, phase: 0 })

  const strokes = ctx.ops.filter(op => op[0] === 'stroke')
  assert.ok(strokes.length >= 10, `expected graticule + wave strokes, got ${strokes.length}`)
  assert.equal(strokes[strokes.length - 1][1], '#F2B84B')
})

test('drawLiveAnalyserWave draws graticule and live analyser time-domain trace', () => {
  const ctx = createMockCanvasContext()
  const mockAnalyser = {
    frequencyBinCount: 32,
    getByteTimeDomainData(buf) {
      for (let i = 0; i < buf.length; i += 1) {
        buf[i] = 128 + Math.round(Math.sin(i * 0.5) * 40)
      }
    },
  }
  drawLiveAnalyserWave(ctx, 176, 56, mockAnalyser)

  const strokes = ctx.ops.filter(op => op[0] === 'stroke')
  assert.ok(strokes.length >= 10)
  assert.equal(strokes[strokes.length - 1][1], '#F2B84B')
})
