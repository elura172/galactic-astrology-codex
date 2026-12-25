import React, { useMemo, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { analyzeUnmanifestedGifts } from '../../unmanifested-gifts'
import { Orbit, ChevronDown, ChevronUp, Sparkles, Compass } from 'lucide-react'

function profileBadgeClasses(mode) {
  if (mode === 'pure-divergence') return 'border-[var(--gold-border)] bg-[var(--paper-card)] text-[var(--gold-ink)]'
  if (mode === 'dual-locked') return 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
  return 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)]'
}

export default function UnmanifestedGiftsCard({ onInspectSeat }) {
  const {
    glyphs,
    skyPlacements,
    majorPlacements,
    readingData,
    perspective,
    switchPerspective,
  } = useCodex()

  const [isOpen, setIsOpen] = useState(true)

  const analysis = useMemo(() => {
    if (!readingData?.companionSky || !skyPlacements?.size || !majorPlacements?.length) return null
    const isHelio = perspective === 'heliocentric'
    const earthPlacements = isHelio ? readingData.companionSky.glyphPlacements : skyPlacements
    const earthMajors = isHelio ? readingData.companionSky.majorPlacements : majorPlacements
    const solarPlacements = isHelio ? skyPlacements : readingData.companionSky.glyphPlacements
    const solarMajors = isHelio ? majorPlacements : readingData.companionSky.majorPlacements

    return analyzeUnmanifestedGifts({
      glyphs,
      earthPlacements,
      earthMajors,
      solarPlacements,
      solarMajors,
      silentCourts: readingData.silentCourts || [],
      silentGates: readingData.silentGates || [],
      activePerspective: perspective,
    })
  }, [glyphs, skyPlacements, majorPlacements, readingData, perspective])

  if (!analysis) return null

  const isHelio = perspective === 'heliocentric'
  const oppositePerspective = isHelio ? 'geocentric' : 'heliocentric'
  const { frameProfile, solarOnlyGifts, earthOnlyGifts, counts, quietSpaces } = analysis

  return (
    <section
      id="unmanifested-gifts-panel"
      aria-label="Unmanifested Gifts and Dual-Frame Tension"
      className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
    >
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Orbit className={`w-4 h-4 shrink-0 ${isHelio ? 'text-[var(--violet)]' : 'text-[var(--gold-ink)]'}`} />
            <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
              Unmanifested Gifts &amp; Frame Tension
            </h3>
            <span className={`text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border font-semibold ${profileBadgeClasses(frameProfile.mode)}`}>
              {frameProfile.label}
            </span>
          </div>
          <p className="text-[11px] font-mono text-[var(--quiet)] mt-1">
            {counts.solarOnlyExact} ☉ Solar-only · {counts.earthOnlyExact} ⊕ Earth-only · {counts.anchors} Dual-Frame Lock{counts.anchors === 1 ? '' : 's'}
            {counts.quietGates > 0 ? ` · ${counts.quietGates} Quiet Gate${counts.quietGates === 1 ? '' : 's'}` : ''}
          </p>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 shrink-0 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 shrink-0 text-[var(--quiet)]" />}
      </button>

      {isOpen && (
        <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-4">
          {/* Context summary + one-click opposite-frame flip */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs text-[var(--quiet)]">
            <p className="leading-relaxed">
              {frameProfile.summary} Voices present in only one vantage point highlight latent gifts or apparent biographical incongruences between the Earth Vessel and Solar Root.
            </p>
            <button
              type="button"
              onClick={() => switchPerspective(oppositePerspective)}
              className={`self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-mono transition-colors cursor-pointer ${
                isHelio
                  ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] hover:bg-[var(--paper-mid)]'
                  : 'border-[var(--violet)]/40 bg-[var(--violet-soft)] text-[var(--violet)] hover:bg-[var(--paper-mid)]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{isHelio ? 'Flip to ⊕ Earth Vessel' : 'Flip to ☉ Solar Root'}</span>
            </button>
          </div>

          {/* 2-Column Split: Solar-Only Root Gifts vs Earth-Only Vessel Gifts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Solar-Only Root Gifts */}
            <div className="rounded border border-[var(--violet)]/30 bg-[var(--violet-soft)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--violet)] font-semibold">
                  ☉ Latent Solar Root Gifts
                </span>
                <span className="text-[11px] font-mono text-[var(--quiet)]">
                  {analysis.solarOnlyFallback ? 'Working ≤2°' : 'Exact ≤1° · Absent on Earth court'}
                </span>
              </div>

              {solarOnlyGifts.length > 0 ? (
                <div className="divide-y divide-[var(--rule-soft)]">
                  {solarOnlyGifts.slice(0, 5).map(gift => (
                    <div key={`solar-${gift.key}`} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectSeat?.(gift.seat)}
                          className="text-left font-serif text-sm font-medium text-[var(--ink)] hover:text-[var(--violet)] transition-colors cursor-pointer"
                          title={`Inspect Seat #${gift.seats.join('/')} ${gift.glyph} on Mandala`}
                        >
                          {gift.glyph} ☌ {gift.planet}{' '}
                          <span className="font-mono text-[11px] text-[var(--quiet)] font-normal">
                            {gift.orb.toFixed(2)}°
                          </span>
                        </button>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded-xs text-[11px] font-mono border ${
                            gift.absentFromOppositeFrame
                              ? 'border-[var(--violet)]/40 bg-white text-[var(--violet)]'
                              : 'border-[var(--rule-soft)] bg-white text-[var(--quiet)]'
                          }`}
                        >
                          {gift.absentFromOppositeFrame
                            ? 'Silent on Earth'
                            : `Earth: ${gift.oppositePlanets[0]}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--quiet)] leading-snug">
                        <span className="font-mono text-[11px] text-[var(--violet)]">{gift.lineage}</span>
                        {gift.office ? ` · ${gift.office}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-mono text-[var(--quiet)]">
                  No unshared Solar Root voices within 2°.
                </p>
              )}
            </div>

            {/* Earth-Only Vessel Gifts */}
            <div className="rounded border border-[var(--gold-border)] bg-[var(--paper-card)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold">
                  ⊕ Earth Vessel-Only Gifts
                </span>
                <span className="text-[11px] font-mono text-[var(--quiet)]">
                  {analysis.earthOnlyFallback ? 'Working ≤2°' : 'Exact ≤1° · Dissolves in Solar'}
                </span>
              </div>

              {earthOnlyGifts.length > 0 ? (
                <div className="divide-y divide-[var(--rule-soft)]">
                  {earthOnlyGifts.slice(0, 5).map(gift => (
                    <div key={`earth-${gift.key}`} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectSeat?.(gift.seat)}
                          className="text-left font-serif text-sm font-medium text-[var(--ink)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
                          title={`Inspect Seat #${gift.seats.join('/')} ${gift.glyph} on Mandala`}
                        >
                          {gift.glyph} ☌ {gift.planet}{' '}
                          <span className="font-mono text-[11px] text-[var(--quiet)] font-normal">
                            {gift.orb.toFixed(2)}°
                          </span>
                        </button>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded-xs text-[11px] font-mono border ${
                            gift.absentFromOppositeFrame
                              ? 'border-[var(--gold-border)] bg-white text-[var(--gold-ink)]'
                              : 'border-[var(--rule-soft)] bg-white text-[var(--quiet)]'
                          }`}
                        >
                          {gift.absentFromOppositeFrame
                            ? 'Silent in Solar'
                            : `Solar: ${gift.oppositePlanets[0]}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--quiet)] leading-snug">
                        <span className="font-mono text-[11px] text-[var(--gold-ink)]">{gift.lineage}</span>
                        {gift.office ? ` · ${gift.office}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs font-mono text-[var(--quiet)]">
                  No unshared Earth Vessel voices within 2°.
                </p>
              )}
            </div>
          </div>

          {/* Unscripted Spaciousness: Silent Planetary Courts & Quiet Decagonal Gates */}
          {(quietSpaces.silentPlanets.length > 0 || quietSpaces.quietGates.length > 0) && (
            <div className="rounded border border-[var(--rule-soft)] bg-[var(--paper-card)] px-3.5 py-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] font-semibold">
                <Compass className="w-3.5 h-3.5 text-[var(--gold-ink)]" />
                <span>Unscripted Spaciousness ({isHelio ? 'Solar' : 'Earth'} Frame)</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono text-[var(--ink)]">
                {quietSpaces.silentPlanets.length > 0 && (
                  <div>
                    <span className="text-[var(--quiet)]">Silent Courts: </span>
                    {quietSpaces.silentPlanets.map(p => `${p.symbol} ${p.name}`).join(' · ')}
                  </div>
                )}
                {quietSpaces.quietGates.length > 0 && (
                  <div>
                    <span className="text-[var(--quiet)]">Quiet Gates: </span>
                    {quietSpaces.quietGates.map(g => `Gate ${g.gate} (${g.name})`).join(' · ')}
                  </div>
                )}
              </div>
              <p className="text-[11px] text-[var(--quiet)]">
                Unpopulated courts and quiet gates mark open capacity — channels awakened by life-year transits or conscious practice rather than fixed natal habit.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
