import React, { useEffect, useRef, useState, useCallback } from 'react'

export const THRESHOLD_SESSION_KEY = 'codex:threshold-dismissed'

export function isThresholdDismissedInSession() {
  try {
    return typeof window !== 'undefined' && window.sessionStorage?.getItem(THRESHOLD_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function markThresholdDismissedInSession() {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage?.setItem(THRESHOLD_SESSION_KEY, '1')
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function ThresholdOverlay({ open, onDismiss }) {
  const [departing, setDeparting] = useState(false)
  const enterButtonRef = useRef(null)
  const dismissTimerRef = useRef(null)

  const handleDismiss = useCallback(() => {
    if (departing) return
    markThresholdDismissedInSession()

    if (prefersReducedMotion()) {
      onDismiss()
      return
    }

    setDeparting(true)
    dismissTimerRef.current = window.setTimeout(() => {
      setDeparting(false)
      onDismiss()
    }, 520)
  }, [departing, onDismiss])

  useEffect(() => {
    if (!open) {
      setDeparting(false)
      return undefined
    }

    const focusFrame = window.requestAnimationFrame(() => {
      enterButtonRef.current?.focus()
    })

    const onKeyDown = (event) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault()
        handleDismiss()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(focusFrame)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, handleDismiss])

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current)
      }
    }
  }, [])

  if (!open) return null

  return (
    <div
      className={`codex-threshold ${departing ? 'is-departing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="codex-threshold-title"
      aria-describedby="codex-threshold-census"
      data-testid="codex-threshold"
    >
      <div className="codex-threshold-inner">
        {/* Circular Gold Geometric Seal */}
        <div className="codex-threshold-seal" aria-hidden="true">
          <svg viewBox="0 0 128 128" fill="none" className="w-full h-full">
            <circle cx="64" cy="64" r="61" stroke="currentColor" strokeWidth="1" />
            <circle
              cx="64"
              cy="64"
              r="49"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.75"
            />
            <rect
              x="36"
              y="36"
              width="56"
              height="56"
              stroke="currentColor"
              strokeWidth="1"
              transform="rotate(45 64 64)"
              opacity="0.85"
            />
            <line x1="64" y1="3" x2="64" y2="16" stroke="currentColor" strokeWidth="1" opacity="0.6" />
            <line x1="64" y1="112" x2="64" y2="125" stroke="currentColor" strokeWidth="1" opacity="0.6" />
            <line x1="3" y1="64" x2="16" y2="64" stroke="currentColor" strokeWidth="1" opacity="0.6" />
            <line x1="112" y1="64" x2="125" y2="64" stroke="currentColor" strokeWidth="1" opacity="0.6" />
          </svg>
          <span className="codex-threshold-numeral">108</span>
        </div>

        {/* Census Summary */}
        <p id="codex-threshold-census" className="codex-threshold-eyebrow">
          <span>108 SEATS</span>
          <span aria-hidden="true">·</span>
          <span>12 FACES</span>
          <span aria-hidden="true">·</span>
          <span>99 VOICES</span>
          <span aria-hidden="true">·</span>
          <span>9 SEAMS</span>
        </p>

        {/* Codex Title */}
        <h1 id="codex-threshold-title" className="codex-threshold-title">
          The Codex of <em>Celestial Glyphs</em>
        </h1>

        <p className="codex-threshold-lede">
          A working celestial instrument housed inside an archival manuscript. Enter to inspect
          the wheel, the twelve star lineages, and the canonical reading folio.
        </p>

        {/* Single Deliberate Entry Action */}
        <button
          ref={enterButtonRef}
          type="button"
          onClick={handleDismiss}
          className="codex-threshold-enter"
        >
          <span>Enter the Codex</span>
          <span className="codex-threshold-enter-glyph" aria-hidden="true">→</span>
        </button>

        <p className="codex-threshold-hint">
          Press Enter or Escape to enter
        </p>
      </div>
    </div>
  )
}
