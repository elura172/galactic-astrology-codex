import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  deriveSoundFieldPrescription,
  playCalibrationAttunementTicks,
  playThermalPrinterSound,
  createSoundFieldPlayer,
  renderSoundFieldWav,
} from '../src/sound-field.js'

function createMockAudioEnv({ initialState = 'running' } = {}) {
  const contexts = []

  class FakeAudioParam {
    constructor(initialValue = 0) {
      this.value = initialValue
      this.events = []
    }
    setValueAtTime(v, t) {
      this.value = v
      this.events.push(['setValueAtTime', v, t])
      return this
    }
    linearRampToValueAtTime(v, t) {
      this.value = v
      this.events.push(['linearRampToValueAtTime', v, t])
      return this
    }
    exponentialRampToValueAtTime(v, t) {
      this.value = v
      this.events.push(['exponentialRampToValueAtTime', v, t])
      return this
    }
    cancelScheduledValues(t) {
      this.events.push(['cancelScheduledValues', t])
      return this
    }
  }

  class FakeNode {
    constructor(kind) {
      this.kind = kind
      this.connectedTo = []
      this.disconnectCalls = 0
    }
    connect(target) {
      this.connectedTo.push(target)
      return target
    }
    disconnect() {
      this.disconnectCalls += 1
    }
  }

  class FakeOscillator extends FakeNode {
    constructor() {
      super('oscillator')
      this.type = 'sine'
      this.frequency = new FakeAudioParam(440)
      this.startedAt = null
      this.stopCalls = 0
      this.onended = null
    }
    start(t = 0) {
      this.startedAt = t
    }
    stop() {
      this.stopCalls += 1
    }
  }

  class FakeGain extends FakeNode {
    constructor() {
      super('gain')
      this.gain = new FakeAudioParam(1)
    }
  }

  class FakeFilter extends FakeNode {
    constructor() {
      super('filter')
      this.type = 'lowpass'
      this.frequency = new FakeAudioParam(1000)
    }
  }

  class FakePanner extends FakeNode {
    constructor() {
      super('panner')
      this.pan = new FakeAudioParam(0)
    }
  }

  class FakeAnalyser extends FakeNode {
    constructor() {
      super('analyser')
      this.fftSize = 256
      this.timeDomainCalls = []
    }
    get frequencyBinCount() {
      return this.fftSize / 2
    }
    getByteTimeDomainData(arr) {
      this.timeDomainCalls.push(arr)
      arr.fill(128)
    }
  }

  class MockAudioContext {
    constructor() {
      this.state = initialState
      this.currentTime = 0
      this.destination = { kind: 'destination' }
      this.resumeCalls = 0
      this.closeCalls = 0
      this.oscillators = []
      this.nodes = []
      contexts.push(this)
    }
    resume() {
      this.resumeCalls += 1
      this.state = 'running'
      return Promise.resolve()
    }
    close() {
      this.closeCalls += 1
      this.state = 'closed'
      return Promise.resolve()
    }
    createOscillator() {
      const osc = new FakeOscillator()
      this.oscillators.push(osc)
      this.nodes.push(osc)
      return osc
    }
    createGain() {
      const g = new FakeGain()
      this.nodes.push(g)
      return g
    }
    createBiquadFilter() {
      const f = new FakeFilter()
      this.nodes.push(f)
      return f
    }
    createStereoPanner() {
      const p = new FakePanner()
      this.nodes.push(p)
      return p
    }
    createAnalyser() {
      const a = new FakeAnalyser()
      this.nodes.push(a)
      return a
    }
  }

  return { MockAudioContext, contexts }
}

function withMockWindow(MockAudioContext, fn) {
  const prevWindow = globalThis.window
  globalThis.window = { AudioContext: MockAudioContext }
  try {
    return fn()
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window
    } else {
      globalThis.window = prevWindow
    }
  }
}

test('3 preset dispenses plus 2 follow-up thread clicks keep at most 1 open shared AudioContext', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { MockAudioContext, contexts } = createMockAudioEnv()
  const prescription = deriveSoundFieldPrescription(null)

  withMockWindow(MockAudioContext, () => {
    let activePlayer = null
    let stopTicks = null
    let stopPrinter = null

    // Simulate 3 preset dispenses (sound field + calibration ticks + thermal printer feed)
    for (let i = 0; i < 3; i += 1) {
      if (activePlayer) activePlayer.stop()
      activePlayer = createSoundFieldPlayer(prescription)

      if (stopTicks) stopTicks()
      stopTicks = playCalibrationAttunementTicks({ rootHz: prescription.rootHz, durationMs: 6500 })

      if (stopPrinter) stopPrinter()
      stopPrinter = playThermalPrinterSound({ durationMs: 2100 })
    }

    // Simulate 2 follow-up thread clicks
    for (let i = 0; i < 2; i += 1) {
      if (stopPrinter) stopPrinter()
      stopPrinter = playThermalPrinterSound({ durationMs: 750 })
    }

    assert.equal(contexts.length, 1, 'should allocate only 1 shared AudioContext')
    const openContexts = contexts.filter(c => c.state !== 'closed')
    assert.equal(openContexts.length, 1, 'at most 1 AudioContext should remain open')
    assert.equal(contexts[0].closeCalls, 0, 'shared AudioContext must never be closed by helper cleanup')

    // Cleanup all active handles and advance timers to confirm everything settles cleanly
    if (activePlayer) activePlayer.stop()
    if (stopTicks) stopTicks()
    if (stopPrinter) stopPrinter()
    t.mock.timers.tick(500)

    assert.equal(contexts.length, 1)
    assert.equal(contexts[0].closeCalls, 0)
  })
})

test('shared AudioContext resumes automatically when browser leaves it suspended', () => {
  const { MockAudioContext, contexts } = createMockAudioEnv({ initialState: 'suspended' })

  withMockWindow(MockAudioContext, () => {
    const stopTicks = playCalibrationAttunementTicks({ rootHz: 214, durationMs: 1000 })
    assert.equal(contexts.length, 1)
    assert.equal(contexts[0].resumeCalls, 1)
    assert.equal(contexts[0].state, 'running')
    stopTicks()
  })
})

test('cleanup callbacks clear all timers, stop and disconnect nodes, and are idempotent', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { MockAudioContext, contexts } = createMockAudioEnv()
  const prescription = deriveSoundFieldPrescription(null)

  withMockWindow(MockAudioContext, () => {
    // 1. Calibration ticks cleanup
    const stopTicks = playCalibrationAttunementTicks({ rootHz: 214, durationMs: 2000 })
    const ctx = contexts[0]
    const tickOscCount = ctx.oscillators.length
    const tickNodeCount = ctx.nodes.length
    assert.ok(tickOscCount > 1)

    stopTicks()
    const stopCountsAfterFirst = ctx.oscillators.map(o => o.stopCalls)
    const disconnectCountsAfterFirst = ctx.nodes.map(n => n.disconnectCalls)
    assert.ok(stopCountsAfterFirst.every(c => c >= 1), 'every calibration oscillator should be stopped')
    assert.ok(disconnectCountsAfterFirst.every(c => c === 1), 'every calibration node should be disconnected once')

    // Calling twice must be a safe no-op
    stopTicks()
    assert.deepEqual(ctx.oscillators.map(o => o.stopCalls), stopCountsAfterFirst)
    assert.deepEqual(ctx.nodes.map(n => n.disconnectCalls), disconnectCountsAfterFirst)
    assert.equal(ctx.closeCalls, 0)

    // 2. Thermal printer sound cleanup
    const beforePrinterOscs = ctx.oscillators.length
    const beforePrinterNodes = ctx.nodes.length
    const stopPrinter = playThermalPrinterSound({ durationMs: 1200 })
    const printerOscs = ctx.oscillators.slice(beforePrinterOscs)
    const printerNodes = ctx.nodes.slice(beforePrinterNodes)
    assert.ok(printerOscs.length > 2)

    stopPrinter()
    const printerStopCounts = printerOscs.map(o => o.stopCalls)
    const printerDisconnectCounts = printerNodes.map(n => n.disconnectCalls)
    assert.ok(printerStopCounts.every(c => c >= 1), 'every printer oscillator should be stopped')
    assert.ok(printerDisconnectCounts.every(c => c === 1), 'every printer node should be disconnected once')

    // Second call is a safe no-op; advancing timers should not re-disconnect or close context
    stopPrinter()
    t.mock.timers.tick(5000)
    assert.deepEqual(printerNodes.map(n => n.disconnectCalls), printerDisconnectCounts)
    assert.equal(ctx.closeCalls, 0)

    // 3. Sound field player cleanup
    const beforePlayerOscs = ctx.oscillators.length
    const beforePlayerNodes = ctx.nodes.length
    const player = createSoundFieldPlayer(prescription)
    const playerOscs = ctx.oscillators.slice(beforePlayerOscs)
    const playerNodes = ctx.nodes.slice(beforePlayerNodes)
    assert.ok(player.analyser)
    assert.ok(playerOscs.length >= 2)

    // Stop player twice (idempotent), advance past 400ms fade and 4200ms bell interval
    player.stop()
    player.stop()
    const oscCountAtStop = ctx.oscillators.length
    t.mock.timers.tick(450)
    assert.ok(playerOscs.every(o => o.stopCalls >= 1), 'every player oscillator should be stopped after fade')
    assert.ok(playerNodes.every(n => n.disconnectCalls >= 1), 'every player node should be disconnected after fade')

    // Advancing past bell interval must NOT spawn new bell oscillators
    t.mock.timers.tick(10000)
    assert.equal(ctx.oscillators.length, oscCountAtStop, 'bell interval must be cleared on stop')
    assert.equal(ctx.closeCalls, 0, 'shared AudioContext must remain open')
  })
})

test('repeated oscilloscope restarts keep at most 1 active RAF handle and reuse waveform buffer', () => {
  const { MockAudioContext } = createMockAudioEnv()
  const prescription = deriveSoundFieldPrescription(null)

  const activeRafs = new Map()
  let nextRafId = 1
  const mockRequestAnimationFrame = (cb) => {
    const id = nextRafId++
    activeRafs.set(id, cb)
    return id
  }
  const mockCancelAnimationFrame = (id) => {
    activeRafs.delete(id)
  }

  withMockWindow(MockAudioContext, () => {
    let animFrameId = null
    let scopeSession = 0
    let currentPlayer = null
    const drawnFrames = []

    const startScope = () => {
      scopeSession += 1
      const sessionId = scopeSession
      if (animFrameId) {
        mockCancelAnimationFrame(animFrameId)
        animFrameId = null
      }
      if (currentPlayer) {
        currentPlayer.stop()
        currentPlayer = null
      }
      const player = createSoundFieldPlayer(prescription)
      currentPlayer = player
      const dataArray = new Uint8Array(player.analyser.frequencyBinCount)

      const drawScope = () => {
        if (scopeSession !== sessionId || currentPlayer !== player) return
        player.analyser.getByteTimeDomainData(dataArray)
        drawnFrames.push({ sessionId, buffer: dataArray })
        animFrameId = mockRequestAnimationFrame(drawScope)
      }
      drawScope()
    }

    // Start 4 times in rapid succession (simulating repeated preset dispenses)
    startScope()
    startScope()
    startScope()
    startScope()

    assert.equal(activeRafs.size, 1, 'only 1 oscilloscope RAF handle should be active')

    // Pump 3 animation frames on the active session and verify buffer reuse
    for (let f = 0; f < 3; f += 1) {
      const [[id, cb]] = [...activeRafs.entries()]
      activeRafs.delete(id)
      cb()
    }
    assert.equal(activeRafs.size, 1)
    const latestFrames = drawnFrames.filter(f => f.sessionId === 4)
    assert.equal(latestFrames.length, 4)
    assert.ok(latestFrames.every(f => f.buffer === latestFrames[0].buffer), 'Uint8Array buffer should be reused across frames')

    // Cleanup
    scopeSession += 1
    mockCancelAnimationFrame(animFrameId)
    currentPlayer.stop()
    assert.equal(activeRafs.size, 0)
  })
})

test('VendingKiosk wires cleanup refs, session guard, and fresh isSynthesizingAiRef', () => {
  const kioskSrc = readFileSync(new URL('../src/components/vending/VendingKiosk.jsx', import.meta.url), 'utf8')

  // All tracked refs exist
  assert.match(kioskSrc, /const receiptFeedRafRef = useRef\(null\)/)
  assert.match(kioskSrc, /const stopPrinterSoundRef = useRef\(null\)/)
  assert.match(kioskSrc, /const stage2SafetyTimerRef = useRef\(null\)/)
  assert.match(kioskSrc, /const scopeSessionRef = useRef\(0\)/)
  assert.match(kioskSrc, /const isSynthesizingAiRef = useRef\(isSynthesizingAi\)/)

  // Stage-2 safety timeout reads the ref instead of stale closure state
  assert.match(kioskSrc, /stage2SafetyTimerRef\.current = setTimeout\(\(\) => \{[\s\S]*?!isSynthesizingAiRef\.current/)

  // Buffer allocated outside drawScope and session token guards drawScope
  assert.match(kioskSrc, /const dataArray = new Uint8Array\(bufferLength\)\s+const drawScope = \(\) => \{\s+if \(scopeSessionRef\.current !== sessionId \|\| playerRef\.current !== player\) return/)

  // Unmount cleanup cancels all tracked handles
  assert.match(kioskSrc, /cancelAnimationFrame\(animFrameRef\.current\)[\s\S]*?cancelAnimationFrame\(receiptFeedRafRef\.current\)[\s\S]*?clearTimeout\(stage2SafetyTimerRef\.current\)/)
})

test('renderSoundFieldWav preserves OfflineAudioContext rendering', async () => {
  const prevOffline = globalThis.OfflineAudioContext
  let offlineArgs = null

  globalThis.OfflineAudioContext = class MockOfflineAudioContext {
    constructor(channels, length, sampleRate) {
      offlineArgs = { channels, length, sampleRate }
      this.destination = {}
    }
    createGain() {
      return {
        gain: {
          value: 1,
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect(t) { return t },
      }
    }
    createOscillator() {
      return {
        type: 'sine',
        frequency: { value: 440, setValueAtTime() {} },
        connect(t) { return t },
        start() {},
        stop() {},
      }
    }
    createStereoPanner() {
      return {
        pan: { value: 0 },
        connect(t) { return t },
      }
    }
    async startRendering() {
      return {
        numberOfChannels: 2,
        sampleRate: 44100,
        length: 16,
        getChannelData: () => new Float32Array(16),
      }
    }
  }

  try {
    const prescription = deriveSoundFieldPrescription(null)
    const blob = await renderSoundFieldWav(prescription, 1)
    assert.deepEqual(offlineArgs, { channels: 2, length: 44100, sampleRate: 44100 })
    assert.ok(blob instanceof Blob)
    assert.equal(blob.type, 'audio/wav')
  } finally {
    if (prevOffline === undefined) {
      delete globalThis.OfflineAudioContext
    } else {
      globalThis.OfflineAudioContext = prevOffline
    }
  }
})
