import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createOrreryFrameScheduler,
  createThrottledPlaybackClock,
  DEFAULT_PLAYBACK_INTERVAL_MS,
} from '../src/components/orrery/orrery-scheduler.js'

function createFakeRaf() {
  let nextId = 1
  const pending = new Map()
  let scheduledCount = 0
  let cancelledCount = 0

  return {
    scheduleFrame(cb) {
      const id = nextId++
      scheduledCount += 1
      pending.set(id, cb)
      return id
    },
    cancelFrame(id) {
      if (pending.delete(id)) {
        cancelledCount += 1
      }
    },
    flushNext(timestamp) {
      const first = pending.entries().next()
      if (first.done) return false
      const [id, cb] = first.value
      pending.delete(id)
      cb(timestamp)
      return true
    },
    get pendingCount() {
      return pending.size
    },
    get scheduledCount() {
      return scheduledCount
    },
    get cancelledCount() {
      return cancelledCount
    },
  }
}

test('demand-driven scheduler draws one frame when idle and schedules zero further RAFs', () => {
  const raf = createFakeRaf()
  const frames = []
  let continuous = false

  const scheduler = createOrreryFrameScheduler({
    onFrame: (dtSec, ts) => frames.push({ dtSec, ts }),
    isContinuous: () => continuous,
    isHidden: () => false,
    scheduleFrame: raf.scheduleFrame,
    cancelFrame: raf.cancelFrame,
  })

  // Multiple demand requests coalesce into a single scheduled frame
  scheduler.requestFrame()
  scheduler.requestFrame()
  scheduler.requestFrame()
  assert.equal(raf.scheduledCount, 1)
  assert.equal(raf.pendingCount, 1)

  // Flushing that single frame renders once and schedules nothing further
  assert.equal(raf.flushNext(100), true)
  assert.equal(frames.length, 1)
  assert.equal(frames[0].dtSec, 0)
  assert.equal(raf.pendingCount, 0)
  assert.equal(raf.scheduledCount, 1)
  assert.equal(scheduler.isScheduled(), false)

  // Another static toggle triggers exactly one more frame
  scheduler.requestFrame()
  assert.equal(raf.scheduledCount, 2)
  assert.equal(raf.flushNext(500), true)
  assert.equal(frames.length, 2)
  assert.equal(frames[1].dtSec, 0)
  assert.equal(raf.pendingCount, 0)

  scheduler.dispose()
})

test('demand-driven scheduler loops continuously only while autoOrbit, playback, or drag is active', () => {
  const raf = createFakeRaf()
  const dts = []
  let autoOrbit = false
  let isPlayingTime = false
  let dragging = false

  const scheduler = createOrreryFrameScheduler({
    onFrame: (dtSec) => dts.push(dtSec),
    isContinuous: () => autoOrbit || isPlayingTime || dragging,
    isHidden: () => false,
    scheduleFrame: raf.scheduleFrame,
    cancelFrame: raf.cancelFrame,
  })

  // Enable autoOrbit -> continuous loop starts
  autoOrbit = true
  scheduler.syncContinuous()
  assert.equal(raf.pendingCount, 1)

  raf.flushNext(1000)
  raf.flushNext(1016)
  raf.flushNext(1032)
  assert.equal(dts.length, 3)
  assert.equal(dts[0], 0)
  assert.ok(Math.abs(dts[1] - 0.016) < 1e-6)
  assert.ok(Math.abs(dts[2] - 0.016) < 1e-6)
  assert.equal(raf.pendingCount, 1)

  // Disable autoOrbit -> next frame completes and stops rescheduling
  autoOrbit = false
  scheduler.syncContinuous()
  raf.flushNext(1048)
  assert.equal(raf.pendingCount, 0)

  // Active drag resumes continuous loop and stops on pointer up
  dragging = true
  scheduler.syncContinuous()
  assert.equal(raf.pendingCount, 1)
  raf.flushNext(2000)
  assert.equal(dts[dts.length - 1], 0) // clean restart without jump
  assert.equal(raf.pendingCount, 1)

  dragging = false
  scheduler.syncContinuous()
  raf.flushNext(2016)
  assert.equal(raf.pendingCount, 0)

  // Time playback also runs continuously
  isPlayingTime = true
  scheduler.syncContinuous()
  assert.equal(raf.pendingCount, 1)
  raf.flushNext(3000)
  assert.equal(raf.pendingCount, 1)

  scheduler.dispose()
  assert.equal(raf.pendingCount, 0)
})

test('visibilitychange pauses active loops when hidden and resumes cleanly when visible', () => {
  const raf = createFakeRaf()
  const dts = []
  let hidden = false
  let continuous = true

  const scheduler = createOrreryFrameScheduler({
    onFrame: (dtSec) => dts.push(dtSec),
    isContinuous: () => continuous,
    isHidden: () => hidden,
    scheduleFrame: raf.scheduleFrame,
    cancelFrame: raf.cancelFrame,
  })

  scheduler.syncContinuous()
  raf.flushNext(100)
  raf.flushNext(116)
  assert.equal(raf.pendingCount, 1)

  // Hide the tab -> cancels pending RAF and ignores new requests while hidden
  hidden = true
  scheduler.handleVisibilityChange()
  assert.equal(raf.pendingCount, 0)
  assert.equal(raf.cancelledCount, 1)

  const scheduledBeforeHiddenRequests = raf.scheduledCount
  scheduler.requestFrame()
  scheduler.syncContinuous()
  assert.equal(raf.scheduledCount, scheduledBeforeHiddenRequests)
  assert.equal(raf.pendingCount, 0)

  // Return to foreground 10 seconds later -> resumes with dtSec = 0 (no 10s jump)
  hidden = false
  scheduler.handleVisibilityChange()
  assert.equal(raf.pendingCount, 1)
  raf.flushNext(10116)
  assert.equal(dts[dts.length - 1], 0)
  assert.equal(raf.pendingCount, 1)

  // When paused while hidden, a queued requestFrame flushes once upon becoming visible
  continuous = false
  raf.flushNext(10132)
  assert.equal(raf.pendingCount, 0)

  hidden = true
  scheduler.handleVisibilityChange()
  scheduler.requestFrame() // queued dirty frame while hidden
  assert.equal(raf.pendingCount, 0)

  hidden = false
  scheduler.handleVisibilityChange()
  assert.equal(raf.pendingCount, 1)
  raf.flushNext(11000)
  assert.equal(raf.pendingCount, 0)

  scheduler.dispose()
})

test('throttled playback clock invokes onAdvance at 10-15 Hz while preserving exact elapsed time', () => {
  const advances = []
  const clock = createThrottledPlaybackClock({
    intervalMs: DEFAULT_PLAYBACK_INTERVAL_MS,
    onAdvance: (elapsedDtSec) => advances.push(elapsedDtSec),
  })

  // Simulate 5 seconds at 60fps (300 frames of 1/60s each)
  const frameDt = 1 / 60
  for (let i = 0; i < 300; i += 1) {
    clock.step(frameDt)
  }

  const callsPerSec = advances.length / 5
  assert.ok(
    callsPerSec >= 10 && callsPerSec <= 15,
    `Expected 10-15 calls/sec, got ${callsPerSec.toFixed(2)} (${advances.length} calls in 5s)`
  )

  const totalAdvancedSec = advances.reduce((sum, dt) => sum + dt, 0) + clock.getPendingDtSec()
  assert.ok(
    Math.abs(totalAdvancedSec - 5.0) < 1e-6,
    `Expected total simulated time ~5.0s, got ${totalAdvancedSec}`
  )

  // reset() clears pending remainder
  clock.step(0.02)
  assert.ok(clock.getPendingDtSec() > 0)
  clock.reset()
  assert.equal(clock.getPendingDtSec(), 0)
})

test('HeliocentricOrrery3D regression guard prevents unconditional RAF, camera React state, and per-frame layout reads', () => {
  const source = readFileSync(
    new URL('../src/components/orrery/HeliocentricOrrery3D.jsx', import.meta.url),
    'utf8'
  )

  // Must not store camera in React state
  assert.equal(
    /useState\s*\(\s*\{\s*yaw:/.test(source),
    false,
    'camera should live in cameraRef rather than React useState'
  )
  assert.equal(
    /\bsetCamera\s*\(/.test(source),
    false,
    'setCamera must not be called in HeliocentricOrrery3D.jsx'
  )

  // Must not unconditionally reschedule requestAnimationFrame(renderScene)
  assert.equal(
    /requestAnimationFrame\s*\(\s*renderScene\s*\)/.test(source),
    false,
    'unconditional requestAnimationFrame(renderScene) must not return'
  )

  // Must not call container.getBoundingClientRect() per frame
  assert.equal(
    /container\.getBoundingClientRect\s*\(/.test(source),
    false,
    'container.getBoundingClientRect() must not be called inside renderScene'
  )

  // Must wire demand-driven scheduler, ResizeObserver, and visibilitychange
  assert.match(source, /createOrreryFrameScheduler/)
  assert.match(source, /createThrottledPlaybackClock/)
  assert.match(source, /new ResizeObserver/)
  assert.match(source, /visibilitychange/)
})
