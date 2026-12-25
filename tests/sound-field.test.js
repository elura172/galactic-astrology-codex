import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHAMBER_MAP,
  seatAcousticProfile,
  deriveSoundFieldPrescription,
  playSeatBell,
  playChordInterval,
  playFiveChordArpeggio,
  playGateWalkTone,
  createChamberDrone,
  playCalibrationAttunementTicks,
  playThermalPrinterSound,
  createSoundFieldPlayer,
  renderSoundFieldWav,
} from '../src/sound-field.js'
import { withMockWebAudio } from './helpers/browser-mocks.js'

test('seatAcousticProfile returns default Om\'Mir profile when glyph is null', () => {
  const fallback = seatAcousticProfile(null)
  assert.equal(fallback.chamber, "Om'Mir")
  assert.equal(fallback.lineage, 'Pleiades')
  assert.equal(fallback.rootHz, 107.0)
  assert.equal(fallback.seatHz, 214.0)
})

test('deriveSoundFieldPrescription handles null reading, braid, populatedNodes, and populatedCourts', () => {
  const defaultRx = deriveSoundFieldPrescription(null)
  assert.equal(defaultRx.chamber, "Om'Mir")
  assert.equal(defaultRx.signatureCode, 'OM-107-783')
  assert.equal(defaultRx.overtones.length, 4)

  const braidRx = deriveSoundFieldPrescription(
    {
      braid: [{ lineage: 'Sirius' }],
      chordFamilies: new Map([
        ['Step', [{}]],
        ['Vow', [{}]],
        ['Mirror', [{}]],
      ]),
    },
    [
      { name: 'Sun', symbol: '☉', longitude: 15 },
      { name: 'Moon', symbol: '☽', longitude: 45 },
    ]
  )
  assert.equal(braidRx.lineage, 'Sirius')
  assert.equal(braidRx.chamber, CHAMBER_MAP.Sirius.chamber)
  assert.equal(braidRx.overtones.length, 4)
  assert.equal(braidRx.planetaryBells.length, 2)

  const nodeRx = deriveSoundFieldPrescription({
    populatedNodes: [{ node: { lineage: 'Vega' } }],
    chordFamilies: new Map(),
  })
  assert.equal(nodeRx.lineage, 'Vega')
  assert.equal(nodeRx.overtones.length, 4) // falls back to Gift, Vow, Mirror

  const courtRx = deriveSoundFieldPrescription({
    populatedCourts: [{ contacts: [{ glyph: { groupIndex: 3 } }] }],
    chordFamilies: new Map(),
  })
  assert.equal(courtRx.lineage, 'Orion')
})

test('playSeatBell, playChordInterval, and playGateWalkTone schedule oscillators via Web Audio mock', async () => {
  await withMockWebAudio(async ({ audioInstances }) => {
    // Starts suspended -> getAstrolabeAudioContext should call resume()
    playSeatBell(
      { seatHz: 321, rootHz: 160.5 },
      { isSeam: true, counterpartHz: 428 }
    )
    assert.equal(audioInstances.length, 1)
    const ctx = audioInstances[0]
    assert.equal(ctx.resumeCalls, 1)
    // 3 bell strikes (seat + root underneath + seam echo) * 3 oscillators each = 9
    assert.equal(ctx.oscillators.length, 9)
    assert.equal(ctx.panners.length, 3)

    // Null profile is a safe no-op
    playSeatBell(null)
    assert.equal(ctx.oscillators.length, 9)

    playChordInterval(107, 'Gift')
    assert.equal(ctx.oscillators.length, 15) // +2 strikes * 3 osc

    // Silent gate whisper
    playGateWalkTone({ silent: true })
    assert.equal(ctx.oscillators.length, 18) // +1 strike * 3 osc

    // Upper-course speaking gate with >1 contacts triggers fourth echo
    playGateWalkTone({ silent: false, lineage: 'Vega', course: 'upper', contacts: [{}, {}] })
    assert.equal(ctx.oscillators.length, 24) // +2 strikes * 3 osc
  }, { initialState: 'suspended', withStereoPanner: true })

  // Without StereoPanner support (fallback connect to destination) and webkitAudioContext
  await withMockWebAudio(async ({ audioInstances }) => {
    playSeatBell({ seatHz: 214, rootHz: 214 })
    assert.equal(audioInstances.length, 1)
    assert.equal(audioInstances[0].panners.length, 0)
    assert.equal(audioInstances[0].oscillators.length, 3)
  }, { withStereoPanner: false, useWebkitPrefix: true })

  // Without window defined -> safe no-op
  await withMockWebAudio(async () => {
    playSeatBell({ seatHz: 214, rootHz: 107 })
    playChordInterval(214, 'Vow')
    playGateWalkTone({ silent: false, lineage: 'Lyra' })
  }, { omitWindow: true })
})

test('playFiveChordArpeggio steps through chords, invokes callbacks, and supports cancellation', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })

  await withMockWebAudio(async ({ audioInstances }) => {
    const steps = []
    let completed = false

    const cancel = playFiveChordArpeggio(107, {
      stepDelayMs: 50,
      onStep: (name, idx) => steps.push([name, idx]),
      onComplete: () => {
        completed = true
      },
    })

    assert.deepEqual(steps, [['Root', -1]])
    t.mock.timers.tick(50 * 7)
    assert.equal(steps.length, 6)
    assert.equal(completed, true)
    assert.equal(audioInstances[0].oscillators.length, 18) // 6 strikes * 3 osc
    cancel()

    // Test cancellation mid-arpeggio
    const cancelSteps = []
    let cancelCompleted = false
    const stopEarly = playFiveChordArpeggio(214, {
      stepDelayMs: 50,
      onStep: (name) => cancelSteps.push(name),
      onComplete: () => {
        cancelCompleted = true
      },
    })
    t.mock.timers.tick(60)
    stopEarly()
    t.mock.timers.tick(500)
    assert.deepEqual(cancelSteps, ['Root', 'Step'])
    assert.equal(cancelCompleted, false)
  })
})

test('createChamberDrone builds stereo binaural drone and stops cleanly', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })

  await withMockWebAudio(async ({ audioInstances }) => {
    // Null profile returns noop stop
    const emptyDrone = createChamberDrone(null)
    emptyDrone.stop()

    const drone = createChamberDrone({ rootHz: 160.5, binauralHz: 6.4 })
    const ctx = audioInstances[0]
    assert.equal(ctx.oscillators.length, 3)
    assert.equal(ctx.panners.length, 2)
    assert.equal(ctx.oscillators[0].frequency.value, 160.5)
    assert.equal(ctx.oscillators[1].frequency.value, 166.9)
    assert.equal(ctx.oscillators[2].frequency.value, 240.75)

    drone.stop()
    t.mock.timers.tick(700)
    assert.ok(ctx.oscillators.every(o => o.stoppedAt !== null))
  }, { withStereoPanner: true })

  // Fallback without stereo panner
  await withMockWebAudio(async ({ audioInstances }) => {
    const drone = createChamberDrone({ rootHz: 107 })
    assert.equal(audioInstances[0].panners.length, 0)
    drone.stop()
    t.mock.timers.tick(700)
  }, { withStereoPanner: false })
})

test('playCalibrationAttunementTicks and playThermalPrinterSound schedule audio and clean up', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })

  await withMockWebAudio(async ({ audioInstances }) => {
    // Muted calls create no AudioContext
    const noop1 = playCalibrationAttunementTicks({ muted: true })
    const noop2 = playThermalPrinterSound({ muted: true })
    noop1()
    noop2()
    assert.equal(audioInstances.length, 0)

    const stopCalib = playCalibrationAttunementTicks({ rootHz: 214, durationMs: 600 })
    assert.equal(audioInstances.length, 1)
    assert.ok(audioInstances[0].oscillators.length >= 3)
    stopCalib()
    assert.equal(audioInstances[0].closeCalls, 1)

    const stopPrinter = playThermalPrinterSound({ durationMs: 400 })
    assert.equal(audioInstances.length, 2)
    assert.ok(audioInstances[1].oscillators.length >= 5)
    t.mock.timers.tick(1200)
    assert.ok(audioInstances[1].closeCalls >= 1)
    stopPrinter()
  })
})

test('createSoundFieldPlayer builds binaural carrier, LFO overtones, bell pings, and stops cleanly', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const prescription = deriveSoundFieldPrescription(null)

  await withMockWebAudio(async ({ audioInstances }) => {
    const player = createSoundFieldPlayer(prescription)
    const ctx = audioInstances[0]
    assert.ok(player.analyser)
    assert.equal(player.analyser.fftSize, 256)
    // 2 root + 3 overtones * 2 (osc + lfo) + 1 initial bell = 9 oscillators
    assert.equal(ctx.oscillators.length, 9)

    // Trigger another periodic bell
    t.mock.timers.tick(4200)
    assert.equal(ctx.oscillators.length, 10)

    player.stop()
    t.mock.timers.tick(500)
    assert.equal(ctx.closeCalls, 1)
  }, { withStereoPanner: true })

  // Without stereo panner
  await withMockWebAudio(async ({ audioInstances }) => {
    const player = createSoundFieldPlayer(prescription)
    assert.equal(audioInstances[0].panners.length, 0)
    player.stop()
    t.mock.timers.tick(500)
  }, { withStereoPanner: false })
})

test('renderSoundFieldWav renders a valid 16-bit stereo PCM WAV Blob via OfflineAudioContext mock', async () => {
  const prescription = deriveSoundFieldPrescription(null)

  await withMockWebAudio(async ({ offlineInstances }) => {
    const durationSeconds = 2
    const blob = await renderSoundFieldWav(prescription, durationSeconds)
    assert.ok(blob instanceof Blob)
    assert.equal(blob.type, 'audio/wav')
    assert.equal(offlineInstances.length, 1)
    assert.ok(offlineInstances[0].oscillators.length >= 5)

    const arrayBuffer = await blob.arrayBuffer()
    const view = new DataView(arrayBuffer)
    const readStr = (offset, len) =>
      String.fromCharCode(...new Uint8Array(arrayBuffer, offset, len))

    const expectedSamples = 44100 * durationSeconds
    const expectedDataSize = expectedSamples * 2 * 2 // stereo * 16-bit

    assert.equal(readStr(0, 4), 'RIFF')
    assert.equal(view.getUint32(4, true), 36 + expectedDataSize)
    assert.equal(readStr(8, 4), 'WAVE')
    assert.equal(readStr(12, 4), 'fmt ')
    assert.equal(view.getUint32(16, true), 16) // PCM chunk size
    assert.equal(view.getUint16(20, true), 1)  // PCM format
    assert.equal(view.getUint16(22, true), 2)  // stereo
    assert.equal(view.getUint32(24, true), 44100) // sample rate
    assert.equal(view.getUint32(28, true), 44100 * 4) // byte rate
    assert.equal(view.getUint16(32, true), 4)  // block align
    assert.equal(view.getUint16(34, true), 16) // bit depth
    assert.equal(readStr(36, 4), 'data')
    assert.equal(view.getUint32(40, true), expectedDataSize)
    assert.equal(arrayBuffer.byteLength, 44 + expectedDataSize)
  })
})
