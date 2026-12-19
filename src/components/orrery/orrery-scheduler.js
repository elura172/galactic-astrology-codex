/**
 * Demand-driven animation frame scheduler and throttled playback clock
 * for HeliocentricOrrery3D. Keeps idle/hidden RAF callbacks at zero and
 * decouples playback ephemeris recomputation cadence from 60Hz rendering.
 */

export const DEFAULT_PLAYBACK_INTERVAL_MS = 80 // ~12.5 Hz (within 10-15 Hz target)

export function createThrottledPlaybackClock({
  intervalMs = DEFAULT_PLAYBACK_INTERVAL_MS,
  maxDtSec = 0.1,
  onAdvance,
} = {}) {
  let accumulatedDtSec = 0

  return {
    step(dtSec) {
      if (!Number.isFinite(dtSec) || dtSec <= 0) return false
      const clamped = Math.min(maxDtSec, dtSec)
      accumulatedDtSec += clamped
      if (accumulatedDtSec * 1000 >= intervalMs) {
        const elapsed = accumulatedDtSec
        accumulatedDtSec = 0
        if (typeof onAdvance === 'function') {
          onAdvance(elapsed)
        }
        return true
      }
      return false
    },
    reset() {
      accumulatedDtSec = 0
    },
    getPendingDtSec() {
      return accumulatedDtSec
    },
  }
}

export function createOrreryFrameScheduler({
  onFrame,
  isContinuous = () => false,
  isHidden = () => (typeof document !== 'undefined' ? Boolean(document.hidden) : false),
  scheduleFrame = (cb) => requestAnimationFrame(cb),
  cancelFrame = (id) => cancelAnimationFrame(id),
  now = () => performance.now(),
} = {}) {
  let rafId = null
  let disposed = false
  let dirtyWhileHidden = false
  let lastFrameTime = null

  const runFrame = (frameNow) => {
    rafId = null
    if (disposed) return

    if (isHidden()) {
      lastFrameTime = null
      dirtyWhileHidden = true
      return
    }

    const ts = Number.isFinite(frameNow) ? frameNow : now()
    const dtSec =
      lastFrameTime === null
        ? 0
        : Math.min(0.1, Math.max(0, (ts - lastFrameTime) / 1000))
    lastFrameTime = ts

    if (typeof onFrame === 'function') {
      onFrame(dtSec, ts)
    }

    if (!disposed && !isHidden() && isContinuous()) {
      scheduleNext()
    } else {
      lastFrameTime = null
    }
  }

  const scheduleNext = () => {
    if (disposed || rafId !== null || isHidden()) return
    rafId = scheduleFrame(runFrame)
  }

  return {
    requestFrame() {
      if (disposed) return
      if (isHidden()) {
        dirtyWhileHidden = true
        return
      }
      scheduleNext()
    },

    syncContinuous() {
      if (disposed) return
      if (isHidden()) {
        if (rafId !== null) {
          cancelFrame(rafId)
          rafId = null
        }
        lastFrameTime = null
        return
      }
      if (isContinuous()) {
        scheduleNext()
      }
    },

    handleVisibilityChange() {
      if (disposed) return
      if (isHidden()) {
        if (rafId !== null) {
          cancelFrame(rafId)
          rafId = null
          dirtyWhileHidden = true
        }
        lastFrameTime = null
        return
      }

      lastFrameTime = null
      if (isContinuous() || dirtyWhileHidden) {
        dirtyWhileHidden = false
        scheduleNext()
      }
    },

    isScheduled() {
      return rafId !== null
    },

    dispose() {
      disposed = true
      if (rafId !== null) {
        cancelFrame(rafId)
        rafId = null
      }
      lastFrameTime = null
      dirtyWhileHidden = false
    },
  }
}
