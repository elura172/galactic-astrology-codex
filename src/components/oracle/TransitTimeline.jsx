import { useState, useMemo, useEffect } from 'react'
import { useCodex } from '../../context/CodexContext'
import {
  evaluateTransitMoment,
  scanLifeYearTimeline,
  turningPointsForSubject,
} from '../../transit-timeline'
import {
  Activity,
  Calendar,
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  Sparkles,
  Zap,
  RotateCcw,
} from 'lucide-react'

function shiftIsoDate(isoDateStr, { years = 0, months = 0, days = 0 }) {
  const base = new Date(`${isoDateStr}T12:00:00.000Z`)
  if (!Number.isFinite(base.getTime())) return new Date().toISOString().slice(0, 10)
  if (years) base.setUTCFullYear(base.getUTCFullYear() + years)
  if (months) base.setUTCMonth(base.getUTCMonth() + months)
  if (days) base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}

export default function TransitTimeline({ onInspectSeat }) {
  const {
    glyphs,
    skyPlacements,
    majorPlacements,
    skyTimestamp,
    skyMode,
    perspective,
    activeHistoricalId,
    activeHistoricalSubject,
    activeTurningPointId,
    setActiveTurningPointId,
  } = useCodex()

  const [isOpen, setIsOpen] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)
  const activeTpId = activeTurningPointId
  const setActiveTpId = setActiveTurningPointId

  const documentedTurningPoints = useMemo(
    () => turningPointsForSubject(activeHistoricalId),
    [activeHistoricalId],
  )

  const birthYear = useMemo(() => {
    const d = new Date(skyTimestamp)
    return Number.isFinite(d.getTime()) ? d.getUTCFullYear() : 2000
  }, [skyTimestamp])

  // Default transit date: requested/first documented turning point if historical, else today
  const [transitDate, setTransitDate] = useState(() => new Date().toISOString().slice(0, 10))

  // Scan the 85-year life timeline (~4ms offline) whenever the natal chart or frame changes
  const timeline = useMemo(() => {
    if (skyMode === 'live' || !skyPlacements?.size || !majorPlacements?.length) {
      return { years: [], peakYears: [], maxIntensity: 0 }
    }
    return scanLifeYearTimeline({
      glyphs,
      natalPlacements: skyPlacements,
      natalPlanets: majorPlacements,
      birthIso: skyTimestamp,
      perspective,
      startAge: 0,
      endAge: 84,
    })
  }, [glyphs, skyPlacements, majorPlacements, skyTimestamp, skyMode, perspective])

  // Reset transit date cleanly when switching charts (honoring deep-linked ?tp= if present)
  useEffect(() => {
    setIsPlaying(false)
    if (documentedTurningPoints.length) {
      const requested = activeTurningPointId
        ? documentedTurningPoints.find((tp) => tp.id === activeTurningPointId)
        : null
      const chosen = requested || documentedTurningPoints[0]
      setTransitDate(chosen.date)
      if (chosen.id !== activeTurningPointId) {
        setActiveTurningPointId(chosen.id)
      }
      return
    }
    if (activeTurningPointId !== null) setActiveTurningPointId(null)
    if (birthYear < 1945) {
      setTransitDate(`${birthYear + 30}-06-15`)
    } else {
      setTransitDate(new Date().toISOString().slice(0, 10))
    }
  }, [skyTimestamp, activeHistoricalId, documentedTurningPoints, birthYear])

  // Gentle play/scrub loop (steps +1 month every 220ms)
  useEffect(() => {
    if (!isPlaying) return undefined
    const timer = setInterval(() => {
      setActiveTpId(null)
      setTransitDate((prev) => shiftIsoDate(prev, { months: 1 }))
    }, 220)
    return () => clearInterval(timer)
  }, [isPlaying, setActiveTpId])

  const activeTurningPoint = useMemo(
    () => (activeTpId ? documentedTurningPoints.find((tp) => tp.id === activeTpId) || null : null),
    [activeTpId, documentedTurningPoints],
  )

  // Evaluate the exact selected transit instant (<1ms offline), preserving full UTC timestamp for documented turning points
  const evaluation = useMemo(() => {
    if (skyMode === 'live' || !skyPlacements?.size || !majorPlacements?.length) return null
    const transitInstant = activeTurningPoint?.timestamp || `${transitDate}T12:00:00.000Z`
    return evaluateTransitMoment({
      glyphs,
      natalPlacements: skyPlacements,
      natalPlanets: majorPlacements,
      transitInstant,
      perspective,
    })
  }, [
    glyphs,
    skyPlacements,
    majorPlacements,
    transitDate,
    activeTurningPoint,
    skyMode,
    perspective,
  ])

  if (skyMode === 'live' || !evaluation) return null

  const currentYear = Number(transitDate.slice(0, 4))
  const currentAge = Number.isFinite(currentYear) ? currentYear - birthYear : null
  const isHelio = perspective === 'heliocentric'
  const accentText = isHelio ? 'text-[#5800c0]' : 'text-[#0037b0]'
  const accentBar = isHelio ? 'bg-[#5800c0]' : 'bg-[#0037b0]'

  const jumpToNextPeak = () => {
    if (!timeline.peakYears.length) return
    setIsPlaying(false)
    setActiveTpId(null)
    const next = timeline.peakYears.find((p) => p.year > currentYear) || timeline.peakYears[0]
    setTransitDate(next.date)
  }

  return (
    <section
      id="transit-timeline-panel"
      className="rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="min-w-0 flex-1 flex items-center gap-2.5 flex-wrap">
          <Activity className={`w-4 h-4 shrink-0 ${accentText}`} />
          <h3 className="font-serif text-xl font-medium text-[#141413]">
            Life-Year Transit Scrubber &amp; Turning Points
          </h3>
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]">
            {transitDate}
            {currentAge !== null && currentAge >= 0 ? ` · Age ${currentAge}` : ''}
          </span>
          {evaluation.summary.intensity >= 5 && (
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#e0c389] bg-[#fdf6e7] text-[#8f671e] font-semibold">
              High Activation · {evaluation.summary.intensity.toFixed(1)}
            </span>
          )}
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 shrink-0 text-[#5e606e]" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0 text-[#5e606e]" />
        )}
      </button>

      {isOpen && (
        <div className="mt-4 pt-4 border-t border-[#dfdcd4] space-y-4">
          {/* Documented Historical Turning Points (when viewing a verified figure with turning points) */}
          {documentedTurningPoints.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e]">
                Documented Turning Points · {activeHistoricalSubject?.name}
              </div>
              <div className="flex flex-wrap gap-2">
                {documentedTurningPoints.map((tp) => {
                  const selected = activeTpId === tp.id
                  return (
                    <button
                      key={tp.id}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false)
                        setActiveTpId(tp.id)
                        setTransitDate(tp.date)
                      }}
                      className={`px-2.5 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0]'
                          : 'border-[#dfdcd4] bg-[#faf8f4] text-[#141413] hover:border-[#0037b0]/60'
                      }`}
                    >
                      <span className="block text-[11px] font-serif font-medium leading-tight">
                        {tp.title}
                      </span>
                      <span className="block text-[10px] font-mono text-[#5e606e] mt-0.5">
                        {tp.date} · {tp.category}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 85-Year Life Activation Sparkline */}
          {timeline.years.length > 0 && (
            <div className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e]">
                  85-Year Outer-Planet &amp; Lattice Intensity (click any year)
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {timeline.peakYears.map((pk) => (
                    <button
                      key={pk.year}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false)
                        setActiveTpId(null)
                        setTransitDate(pk.date)
                      }}
                      title={`Age ${pk.age} (${pk.year}): ${pk.headline}`}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border cursor-pointer transition-colors ${
                        currentYear === pk.year
                          ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0] font-semibold'
                          : 'border-[#dfdcd4] bg-white text-[#5e606e] hover:border-[#0037b0] hover:text-[#141413]'
                      }`}
                    >
                      {pk.year} (a{pk.age})
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="flex items-end gap-[2px] h-16 pt-1"
                role="list"
                aria-label="Life year transit intensity"
              >
                {timeline.years.map((y) => {
                  const pct =
                    timeline.maxIntensity > 0
                      ? Math.max(8, Math.round((y.intensity / timeline.maxIntensity) * 100))
                      : 8
                  const isSelected = y.year === currentYear
                  const isPeak = timeline.peakYears.some((p) => p.year === y.year)
                  return (
                    <button
                      key={y.year}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false)
                        setActiveTpId(null)
                        setTransitDate(y.date)
                      }}
                      title={`${y.year} (Age ${y.age}) · Intensity ${y.intensity.toFixed(1)} · ${y.headline}`}
                      className="flex-1 h-full flex items-end group cursor-pointer focus:outline-none"
                    >
                      <span
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t-[1px] transition-all ${
                          isSelected
                            ? 'bg-[#c2410c]'
                            : isPeak
                              ? `${accentBar} opacity-85 group-hover:opacity-100`
                              : 'bg-[#94a3b8]/55 group-hover:bg-[#0037b0]/70'
                        }`}
                      />
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-[#5e606e] whitespace-nowrap">
                <span>
                  {birthYear} <span className="hidden sm:inline">(Age 0)</span>
                </span>
                <span>
                  {birthYear + 28} <span className="hidden sm:inline">(Saturn Return)</span>
                  <span className="sm:hidden">· a28</span>
                </span>
                <span>
                  {birthYear + 56} <span className="hidden sm:inline">(Age 56)</span>
                  <span className="sm:hidden">· a56</span>
                </span>
                <span>
                  {birthYear + 84} <span className="hidden sm:inline">(Uranus Return)</span>
                  <span className="sm:hidden">· a84</span>
                </span>
              </div>
            </div>
          )}

          {/* Scrubber Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#c9c6be] bg-white text-xs font-mono text-[#141413]">
                <Calendar className="w-3.5 h-3.5 text-[#5e606e]" />
                <input
                  type="date"
                  value={transitDate}
                  onChange={(e) => {
                    if (!e.target.value) return
                    setIsPlaying(false)
                    setActiveTpId(null)
                    setTransitDate(e.target.value)
                  }}
                  className="bg-transparent focus:outline-none text-xs font-mono"
                />
              </label>

              <div className="inline-flex items-center gap-1.5">
                {[
                  { label: '-1y', delta: { years: -1 } },
                  { label: '-1m', delta: { months: -1 } },
                  { label: '+1m', delta: { months: 1 } },
                  { label: '+1y', delta: { years: 1 } },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false)
                      setActiveTpId(null)
                      setTransitDate((prev) => shiftIsoDate(prev, btn.delta))
                    }}
                    className="px-2 py-1 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] text-[11px] font-mono text-[#141413] cursor-pointer transition-colors"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#b8c8ef] bg-[#e9eefb] hover:bg-[#dce5f9] text-[11px] font-mono text-[#0037b0] font-medium cursor-pointer transition-colors"
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isPlaying ? 'Pause' : 'Scrub'}</span>
              </button>

              {timeline.peakYears.length > 0 && (
                <button
                  type="button"
                  onClick={jumpToNextPeak}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#e0c389] bg-[#fdf6e7] hover:bg-[#faeccd] text-[11px] font-mono text-[#8f671e] font-medium cursor-pointer transition-colors"
                >
                  <Zap className="w-3 h-3" />
                  <span>Next Peak</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false)
                  setActiveTpId(null)
                  setTransitDate(new Date().toISOString().slice(0, 10))
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] text-[11px] font-mono text-[#5e606e] hover:text-[#141413] cursor-pointer transition-colors"
                title="Jump to today"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Today</span>
              </button>
            </div>
          </div>

          {/* Calibrated Activation Synthesis Transmission */}
          <div className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                className={`text-[10px] font-mono uppercase tracking-wider font-semibold flex items-center gap-1.5 ${accentText}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Transit Activation Transmission · {evaluation.summary.headline}
              </span>
              <span className="text-[10px] font-mono text-[#5e606e]">
                {evaluation.summary.latticeCount} lattice chords ·{' '}
                {evaluation.summary.outerGlyphCount} outer-planet glyph hits
              </span>
            </div>
            <div className="space-y-1.5">
              {evaluation.transmission.passages.map((passage, idx) => (
                <p key={idx} className="font-serif text-[13.5px] leading-relaxed text-[#141413]">
                  {passage}
                </p>
              ))}
            </div>
            <p className="text-[11px] font-mono text-[#5e606e] italic">
              {evaluation.transmission.closing}
            </p>
          </div>

          {/* Detailed Lattice Chords & Glyph Contacts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Planetary Lattice Chords */}
            <div className="rounded border border-[#dfdcd4] bg-white p-3 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e] font-semibold">
                Cross-Chart Planetary Chords ({evaluation.activations.planetaryChords.length})
              </div>
              {evaluation.topChords.length > 0 ? (
                <div className="space-y-1.5">
                  {evaluation.topChords.slice(0, 6).map((ch, idx) => (
                    <div
                      key={`${ch.live.name}-${ch.natal.name}-${ch.aspect}-${idx}`}
                      className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-[#faf8f4] border border-[#ebe8e0]"
                    >
                      <span className="font-serif text-[#141413]">
                        <strong className={ch.isOuter ? accentText : ''}>
                          {ch.live.symbol} {ch.live.name}
                        </strong>{' '}
                        <span className="font-mono text-[10px] uppercase text-[#5e606e]">
                          {ch.aspect}
                        </span>{' '}
                        Natal {ch.natal.symbol} {ch.natal.name}
                      </span>
                      <span
                        className={`font-mono text-[10px] ${ch.tier === 'lattice' ? 'text-[#8f671e] font-semibold' : 'text-[#5e606e]'}`}
                      >
                        {ch.orb.toFixed(2)}° · {ch.tier}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-mono text-[#5e606e]">
                  No decagonal planetary chords within orb.
                </p>
              )}
            </div>

            {/* Activated Natal Glyph Seats */}
            <div className="rounded border border-[#dfdcd4] bg-white p-3 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e] font-semibold">
                Activated Natal Glyph Seats ({evaluation.activations.glyphContacts.length})
              </div>
              {evaluation.topGlyphHits.length > 0 ? (
                <div className="space-y-1.5">
                  {evaluation.topGlyphHits.slice(0, 6).map((hit, idx) => (
                    <button
                      key={`${hit.live.name}-${hit.natal.glyph.number}-${idx}`}
                      type="button"
                      onClick={() => onInspectSeat?.(hit.natal.glyph.number)}
                      className="w-full flex items-center justify-between text-left text-xs px-2 py-1.5 rounded bg-[#faf8f4] border border-[#ebe8e0] hover:border-[#0037b0] transition-colors cursor-pointer"
                    >
                      <span className="font-serif text-[#141413]">
                        <strong className={hit.isOuter ? accentText : ''}>
                          {hit.live.symbol} {hit.live.name}
                        </strong>
                        {' ☌ '}#{String(hit.natal.glyph.number).padStart(3, '0')}{' '}
                        {hit.natal.glyph.name}
                        <span className="text-[10px] font-mono text-[#5e606e] ml-1.5">
                          ({hit.lineage})
                        </span>
                      </span>
                      <span
                        className={`font-mono text-[10px] ${hit.tier === 'exact' ? 'text-[#8f671e] font-semibold' : 'text-[#5e606e]'}`}
                      >
                        {hit.orb.toFixed(2)}° · {hit.tier}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-mono text-[#5e606e]">
                  No natal glyph conjunctions within orb.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
