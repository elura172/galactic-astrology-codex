import test from 'node:test'
import assert from 'node:assert/strict'
import {
  _resetAudioBusForTesting,
  createChamberDrone,
  createSoundFieldPlayer,
  deriveSoundFieldPrescription,
  getActiveAudioCount,
  getMasterVolume,
  isMasterMuted,
  playCalibrationAttunementTicks,
  playChordInterval,
  playFiveChordArpeggio,
  playGateWalkTone,
  playSeatBell,
  playThermalPrinterSound,
  renderSoundFieldWav,
  setMasterMuted,
  setMasterVolume,
  stopAllAudio,
  subscribeActiveAudio,
} from '../src/sound-field.js'
import {
  REDUCED_MOTION_QUERY,
  getPrefersReducedMotion,
  subscribeReducedMotion,
} from '../src/reduced-motion.js'

function createAudioParam(initial = 0) {
  const calls = []
  return {
    value: initial,
    calls,
    setValueAtTime(val, t) {
      this.value = val
      calls.push(['setValueAtTime', val, t])
    },
    linearRampToValueAtTime(val, t) {
      this.value = val
      calls.push(['linearRampToValueAtTime', val, t])
    },
    exponentialRampToValueAtTime(val, t) {
      this.value = val
      calls.push(['exponentialRampToValueAtTime', val, t])
    },
    setTargetAtTime(val, t, tc) {
      this.value = val
      calls.push(['setTargetAtTime', val, t, tc])
    },
    cancelScheduledValues(t) {
      calls.push(['cancelScheduledValues', t])
    },
  }
}

function installMockWebAudio() {
  const contexts = []
  const offlineContexts = []

  class MockAudioNode {
    constructor(type) {
      this.nodeType = type
      this.connections = []
      this.disconnected = false
    }
    connect(target) {
      this.connections.push(target)
      return target
    }
    disconnect() {
      this.disconnected = true
    }
  }

  class MockAudioContext {
    constructor() {
      this.state = 'running'
      this.currentTime = 0
      this.destination = new MockAudioNode('destination')
      this.gainNodes = []
      this.oscillators = []
      this.closedCount = 0
      contexts.push(this)
    }
    createGain() {
      const node = new MockAudioNode('gain')
      node.gain = createAudioParam(1)
      this.gainNodes.push(node)
      return node
    }
    createOscillator() {
      const node = new MockAudioNode('oscillator')
      node.type = 'sine'
      node.frequency = createAudioParam(440)
      node.started = false
      node.stopped = false
      node.start = () => { node.started = true }
      node.stop = () => { node.stopped = true }
      this.oscillators.push(node)
      return node
    }
    createBiquadFilter() {
      const node = new MockAudioNode('filter')
      node.type = 'lowpass'
      node.frequency = createAudioParam(1000)
      return node
    }
    createStereoPanner() {
      const node = new MockAudioNode('panner')
      node.pan = createAudioParam(0)
      return node
    }
    createAnalyser() {
      const node = new MockAudioNode('analyser')
      node.fftSize = 256
      node.frequencyBinCount = 128
      node.getByteTimeDomainData = (arr) => arr.fill(128)
      return node
    }
    resume() {
      this.state = 'running'
      return Promise.resolve()
    }
    close() {
      this.state = 'closed'
      this.closedCount += 1
      return Promise.resolve()
    }
  }

  class MockOfflineAudioContext extends MockAudioContext {
    constructor(channels, length, sampleRate) {
      super()
      // Remove from live contexts list; track separately as offline
      contexts.pop()
      this.channels = channels
      this.length = length
      this.sampleRate = sampleRate
      offlineContexts.push(this)
    }
    async startRendering() {
      const data = [new Float32Array(this.length), new Float32Array(this.length)]
      return {
        numberOfChannels: this.channels,
        sampleRate: this.sampleRate,
        length: this.length,
        getChannelData: (c) => data[c],
      }
    }
  }

  const prevWindow = globalThis.window
  const prevOffline = globalThis.OfflineAudioContext
  globalThis.window = { AudioContext: MockAudioContext }
  globalThis.OfflineAudioContext = MockOfflineAudioContext

  return {
    contexts,
    offlineContexts,
    restore() {
      _resetAudioBusForTesting()
      if (prevWindow === undefined) delete globalThis.window
      else globalThis.window = prevWindow
      if (prevOffline === undefined) delete globalThis.OfflineAudioContext
      else globalThis.OfflineAudioContext = prevOffline
    },
  }
}

test('all live audio functions share a single AudioContext and masterGain node', () => {
  const mock = installMockWebAudio()
  try {
    const profile = { seatHz: 321, rootHz: 160.5, binauralHz: 6.4 }
    const prescription = deriveSoundFieldPrescription(null)

    playSeatBell(profile, { isSeam: true, counterpartHz: 428 })
    playChordInterval(160.5, 'Vow')
    const cancelArp = playFiveChordArpeggio(160.5, { stepDelayMs: 5000 })
    playGateWalkTone({ lineage: 'Vega', course: 'upper', silent: false, contacts: [1, 2] })
    const drone = createChamberDrone(profile)
    const stopTicks = playCalibrationAttunementTicks({ rootHz: 214, durationMs: 2000 })
    const stopPrinter = playThermalPrinterSound({ durationMs: 1200 })
    const player = createSoundFieldPlayer(prescription)

    // Exactly one live AudioContext allocated across all 8 audio entry points
    assert.equal(mock.contexts.length, 1)
    const ctx = mock.contexts[0]
    const masterGain = ctx.gainNodes[0]
    assert.ok(masterGain.connections.includes(ctx.destination))

    // No other node connects directly to ctx.destination
    const directToDest = ctx.gainNodes.filter(n => n.connections.includes(ctx.destination))
    assert.equal(directToDest.length, 1)
    assert.equal(directToDest[0], masterGain)

    // Stopping individual voices never closes the shared AudioContext
    cancelArp()
    drone.stop()
    stopTicks()
    stopPrinter()
    player.stop()
    assert.equal(ctx.closedCount, 0)
    assert.equal(ctx.state, 'running')
  } finally {
    mock.restore()
  }
})

test('setMasterMuted silences active voices, updates active-voice subscribers, and blocks future triggers', () => {
  const mock = installMockWebAudio()
  try {
    const observedCounts = []
    const unsubscribe = subscribeActiveAudio((count) => observedCounts.push(count))
    assert.equal(observedCounts[0], 0)

    let droneStopped = false
    let playerStopped = false
    const prescription = deriveSoundFieldPrescription(null)

    createChamberDrone({ rootHz: 160.5, binauralHz: 6.4 }, { onStop: () => { droneStopped = true } })
    createSoundFieldPlayer(prescription, { onStop: () => { playerStopped = true } })
    playCalibrationAttunementTicks({ rootHz: 214, durationMs: 4000 })
    playThermalPrinterSound({ durationMs: 1500 })

    assert.ok(getActiveAudioCount() >= 4)
    assert.ok(observedCounts[observedCounts.length - 1] >= 4)

    // Engage global mute
    setMasterMuted(true)
    assert.equal(isMasterMuted(), true)
    assert.equal(getActiveAudioCount(), 0)
    assert.equal(observedCounts[observedCounts.length - 1], 0)
    assert.equal(droneStopped, true)
    assert.equal(playerStopped, true)

    const masterGain = mock.contexts[0].gainNodes[0]
    assert.equal(masterGain.gain.value, 0)

    // Triggers while muted produce no active voices or oscillators
    const oscCountBefore = mock.contexts[0].oscillators.length
    playSeatBell({ seatHz: 321, rootHz: 160.5 })
    playChordInterval(160.5, 'Mirror')
    playFiveChordArpeggio(160.5)
    playGateWalkTone({ lineage: 'Vega', course: 'lower', silent: false })
    createChamberDrone({ rootHz: 160.5, binauralHz: 6.4 })
    playCalibrationAttunementTicks({ rootHz: 214, durationMs: 1000 })
    playThermalPrinterSound({ durationMs: 1000 })
    const mutedPlayer = createSoundFieldPlayer(prescription)

    assert.equal(mutedPlayer.analyser, null)
    assert.equal(getActiveAudioCount(), 0)
    assert.equal(mock.contexts[0].oscillators.length, oscCountBefore)

    // Unmuting restores masterVolume and allows new audio
    setMasterMuted(false)
    assert.equal(masterGain.gain.value, getMasterVolume())
    unsubscribe()
  } finally {
    mock.restore()
  }
})

test('setMasterVolume ramps gain smoothly without restarting active drones', () => {
  const mock = installMockWebAudio()
  try {
    createChamberDrone({ rootHz: 160.5, binauralHz: 6.4 })
    const ctx = mock.contexts[0]
    const masterGain = ctx.gainNodes[0]
    const oscCountBefore = ctx.oscillators.length

    setMasterVolume(0.35)
    assert.equal(getMasterVolume(), 0.35)
    assert.equal(masterGain.gain.value, 0.35)
    assert.equal(ctx.oscillators.length, oscCountBefore)
    assert.equal(getActiveAudioCount(), 1)

    // Clamping bounds
    setMasterVolume(1.8)
    assert.equal(getMasterVolume(), 1)
    setMasterVolume(-0.4)
    assert.equal(getMasterVolume(), 0)

    stopAllAudio()
    assert.equal(getActiveAudioCount(), 0)
  } finally {
    mock.restore()
  }
})

test('renderSoundFieldWav uses OfflineAudioContext and remains unaffected by masterMuted', async () => {
  const mock = installMockWebAudio()
  try {
    setMasterMuted(true)
    const prescription = deriveSoundFieldPrescription(null)
    const wavBlob = await renderSoundFieldWav(prescription, 1)

    assert.equal(mock.offlineContexts.length, 1)
    assert.equal(mock.contexts.length, 0)
    assert.equal(wavBlob.type, 'audio/wav')
    assert.ok(wavBlob.size > 44)
  } finally {
    mock.restore()
  }
})

test('reduced-motion helpers read initial matchMedia state and subscribe to live OS changes', () => {
  const prevWindow = globalThis.window
  const listeners = new Set()
  const mockMql = {
    matches: false,
    addEventListener(type, fn) {
      if (type === 'change') listeners.add(fn)
    },
    removeEventListener(type, fn) {
      if (type === 'change') listeners.delete(fn)
    },
  }

  globalThis.window = {
    matchMedia(query) {
      assert.equal(query, REDUCED_MOTION_QUERY)
      return mockMql
    },
  }

  try {
    assert.equal(getPrefersReducedMotion(), false)
    const updates = []
    const unsubscribe = subscribeReducedMotion((val) => updates.push(val))

    mockMql.matches = true
    for (const fn of listeners) fn({ matches: true })
    assert.deepEqual(updates, [true])
    assert.equal(getPrefersReducedMotion(), true)

    unsubscribe()
    assert.equal(listeners.size, 0)
  } finally {
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
  }
})
