import React from 'react'
import { AlertTriangle, RotateCcw, X } from 'lucide-react'

export default function EphemerisStatusBanner({
  ephemerisError,
  isOfflineFallback,
  anchoredCount = 0,
  isCalculating = false,
  onRetry,
  onDismiss,
}) {
  if (!ephemerisError) return null

  const fallbackDetail = isOfflineFallback
    ? anchoredCount > 0
      ? `Showing bundled offline JPL epoch anchors (${anchoredCount} anchored bodies + major planets).`
      : 'Showing offline Keplerian major planets only (no cached minor-body anchor for this epoch).'
    : 'Live NASA/JPL Horizons data could not be retrieved.'

  return (
    <div
      role="status"
      aria-live="polite"
      className="print:hidden mb-5 rounded-md border border-[#e0c389] bg-[#fdf6e7] px-4 py-3 text-[#5c4110] shadow-[0_2px_10px_rgba(20,20,19,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle className="w-4 h-4 text-[#8f671e] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11.5px] font-mono font-semibold uppercase tracking-[0.06em] text-[#734f12]">
            Offline Ephemeris Fallback Active
          </p>
          <p className="text-[12px] text-[#5c4110] leading-snug">
            {fallbackDetail}{' '}
            <span className="font-mono text-[11px] text-[#8f671e] break-words">
              ({ephemerisError})
            </span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          type="button"
          onClick={onRetry}
          disabled={isCalculating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#b8c8ef] bg-white hover:bg-[#e9eefb] text-[11px] font-mono font-semibold uppercase tracking-wider text-[#0037b0] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isCalculating ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isCalculating ? 'Retrying…' : 'Retry'}</span>
        </button>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss ephemeris status notice"
            className="inline-flex items-center justify-center p-1.5 rounded border border-transparent hover:border-[#e0c389] hover:bg-[#f6ead0] text-[#734f12] transition-colors cursor-pointer"
            title="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
