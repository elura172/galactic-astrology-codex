import React, { useState, useMemo, useEffect } from 'react'
import { useCodex } from '../../context/CodexContext'
import { compareCharts, resolveComparisonTarget } from '../../synastry'
import {
  GitCompareArrows,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Orbit,
  Layers,
  ArrowRight,
  Calendar,
  BookOpen,
} from 'lucide-react'

export default function ChartComparison({
  onInspectSeat,
  requestedTargetId = null,
  onClearRequest = null,
}) {
  const {
    glyphs,
    skyPlacements,
    majorPlacements,
    readingData,
    historicalCohort,
    historicalResonances,
    activeHistoricalId,
    activeHistoricalSubject,
    birthParams,
    skyMode,
    perspective,
    loadHistoricalChart,
  } = useCodex()

  const [isOpen, setIsOpen] = useState(false)
  const [targetMode, setTargetMode] = useState('historical') // 'historical' | 'custom'
  const [selectedHistoricalId, setSelectedHistoricalId] = useState(() => {
    const firstKin = historicalResonances?.matches?.[0]?.subject?.id
    if (firstKin && firstKin !== activeHistoricalId) return firstKin
    return activeHistoricalId === 'vangogh' ? 'chopin' : 'vangogh'
  })
  const [customDate, setCustomDate] = useState('1990-06-21')
  const [customTime, setCustomTime] = useState('12:00')
  const [customLabel, setCustomLabel] = useState('Partner / Second Sky')

  // Sync cleanly when triggered from HistoricalResonanceCard ("Compare Side-by-Side")
  useEffect(() => {
    if (!requestedTargetId) return
    setTargetMode('historical')
    setSelectedHistoricalId(requestedTargetId)
    setIsOpen(true)
    onClearRequest?.()
  }, [requestedTargetId, onClearRequest])

  // Prevent comparing a figure against itself when Chart A switches
  useEffect(() => {
    if (targetMode !== 'historical') return
    if (selectedHistoricalId && selectedHistoricalId === activeHistoricalId) {
      const nextKin = historicalResonances?.matches?.[0]?.subject?.id
      const fallback = historicalCohort.find(s => s.id !== activeHistoricalId)?.id || 'chopin'
      setSelectedHistoricalId(nextKin && nextKin !== activeHistoricalId ? nextKin : fallback)
    }
  }, [activeHistoricalId, selectedHistoricalId, targetMode, historicalResonances, historicalCohort])

  const sortedOptions = useMemo(() => {
    return [...historicalCohort]
      .filter(s => s.id !== activeHistoricalId)
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [historicalCohort, activeHistoricalId])

  const chartALabel = activeHistoricalSubject
    ? activeHistoricalSubject.name
    : skyMode === 'live'
      ? 'Live Sky'
      : birthParams.city
        ? `Your Sky (${birthParams.city.split(',')[0]})`
        : 'Your Natal Sky'

  const chartASubtitle = activeHistoricalSubject
    ? `${activeHistoricalSubject.lifespan} · Rodden ${activeHistoricalSubject.roddenRating}`
    : skyMode === 'live'
      ? 'Current Celestial Field'
      : `${birthParams.moment || ''} · ${birthParams.timezone || 'UTC'}`

  const targetChartB = useMemo(() => {
    if (!isOpen) return null
    if (targetMode === 'historical') {
      return resolveComparisonTarget({
        glyphs,
        mode: 'historical',
        historicalId: selectedHistoricalId,
        perspective,
      })
    }
    const iso = `${customDate}T${customTime || '12:00'}:00.000Z`
    return resolveComparisonTarget({
      glyphs,
      mode: 'custom',
      customTimestamp: iso,
      customLabel: customLabel.trim() || 'Second Sky',
      perspective,
    })
  }, [isOpen, glyphs, targetMode, selectedHistoricalId, customDate, customTime, customLabel, perspective])

  const comparison = useMemo(() => {
    if (!isOpen || !targetChartB || !skyPlacements?.size || !majorPlacements?.length) return null
    return compareCharts({
      glyphs,
      chartA: {
        label: chartALabel,
        subtitle: chartASubtitle,
        glyphPlacements: skyPlacements,
        majorPlacements,
        companionGlyphPlacements: readingData?.companionSky?.glyphPlacements || null,
        companionMajorPlacements: readingData?.companionSky?.majorPlacements || null,
      },
      chartB: targetChartB,
      perspective,
    })
  }, [isOpen, glyphs, chartALabel, chartASubtitle, skyPlacements, majorPlacements, readingData?.companionSky, targetChartB, perspective])

  const isHelio = perspective === 'heliocentric'
  const accentText = isHelio ? 'text-[var(--violet)]' : 'text-[var(--gold-ink)]'
  const accentPill = isHelio
    ? 'border-[var(--violet)]/40 bg-[var(--violet-soft)] text-[var(--violet)]'
    : 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)]'

  return (
    <section
      id="chart-comparison-panel"
      aria-label="Side-by-Side Synastry Comparison"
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
            <GitCompareArrows className={`w-4 h-4 shrink-0 ${accentText}`} />
            <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
              Side-by-Side Synastry &amp; Chart Comparison
            </h3>
            <span className={`text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border font-semibold ${accentPill}`}>
              {isHelio ? '☉ Solar Frame' : '⊕ Earth Frame'} · Instant
            </span>
          </div>
          <p className="text-[11px] font-mono text-[var(--quiet)] mt-1">
            Compare {chartALabel} against any of the 40 verified Horizons figures or a custom second birth chart
          </p>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 shrink-0 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 shrink-0 text-[var(--quiet)]" />}
      </button>

      {isOpen && (
        <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-4">
          {/* Chart B Target Mode Switcher & Selector */}
          <div className="rounded-md border border-[var(--rule-soft)] bg-[var(--paper-card)] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1 p-0.5 rounded border border-[var(--rule)] bg-white">
                <button
                  type="button"
                  onClick={() => setTargetMode('historical')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xs text-[11px] font-mono cursor-pointer transition-colors ${
                    targetMode === 'historical'
                      ? 'bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold'
                      : 'text-[var(--quiet)] hover:text-[var(--ink)]'
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
                  <span>40-Figure Archive</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode('custom')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xs text-[11px] font-mono cursor-pointer transition-colors ${
                    targetMode === 'custom'
                      ? 'bg-[var(--violet-soft)] text-[var(--violet)] font-semibold'
                      : 'text-[var(--quiet)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  <span>Custom Second Chart</span>
                </button>
              </div>

              {targetMode === 'historical' && targetChartB?.subject && (
                <button
                  type="button"
                  onClick={() => loadHistoricalChart(targetChartB.subject.id, perspective)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--rule)] bg-white text-[11px] font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
                >
                  <span>Load {targetChartB.subject.name.split(' ').slice(-1)[0]} as Main Chart</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {targetMode === 'historical' ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <label htmlFor="compare-historical-select" className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)]">
                    Chart B:
                  </label>
                  <select
                    id="compare-historical-select"
                    value={selectedHistoricalId}
                    onChange={(e) => setSelectedHistoricalId(e.target.value)}
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded border border-[var(--rule)] bg-white text-xs font-mono text-[var(--ink)] focus:border-[var(--gold-ink)]"
                  >
                    {sortedOptions.map(subject => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name} ({subject.lifespan}) · {subject.domain} [{subject.roddenRating}]
                      </option>
                    ))}
                  </select>
                </div>

                {historicalResonances?.matches?.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-mono text-[var(--quiet)]">Top Kin:</span>
                    {historicalResonances.matches.map(m => (
                      <button
                        key={m.subject.id}
                        type="button"
                        onClick={() => setSelectedHistoricalId(m.subject.id)}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                          selectedHistoricalId === m.subject.id
                            ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold'
                            : 'border-[var(--rule-soft)] bg-white text-[var(--quiet)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {m.subject.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="compare-custom-label" className="block text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] mb-1">
                    Label
                  </label>
                  <input
                    id="compare-custom-label"
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    maxLength={40}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--rule)] bg-white text-xs font-mono text-[var(--ink)] focus:border-[var(--violet)]"
                  />
                </div>
                <div>
                  <label htmlFor="compare-custom-date" className="block text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] mb-1">
                    Date (UTC)
                  </label>
                  <input
                    id="compare-custom-date"
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--rule)] bg-white text-xs font-mono text-[var(--ink)] focus:border-[var(--violet)]"
                  />
                </div>
                <div>
                  <label htmlFor="compare-custom-time" className="block text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] mb-1">
                    Time (UTC)
                  </label>
                  <input
                    id="compare-custom-time"
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--rule)] bg-white text-xs font-mono text-[var(--ink)] focus:border-[var(--violet)]"
                  />
                </div>
              </div>
            )}
          </div>

          {comparison && (
            <div className="space-y-4">
              {/* Side-by-Side Header Summary */}
              <div className="rounded-md border border-[var(--gold-border)] bg-[var(--paper-card)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-serif text-[var(--ink)]">
                  <span className="font-semibold">{comparison.chartA.label}</span>
                  <span className="mx-2 font-mono text-[var(--gold-ink)]">↔</span>
                  <span className="font-semibold">{comparison.chartB.label}</span>
                </div>
                <span className="text-[11px] font-mono text-[var(--gold-ink)]">
                  {comparison.summaryLine}
                </span>
              </div>

              {/* Shared Dual-Frame Invariants */}
              {comparison.sharedInvariants.length > 0 && (
                <div className="rounded border border-[var(--gold-border)] bg-[var(--paper-card)] p-3 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold flex items-center gap-1.5">
                    <Orbit className="w-3.5 h-3.5" />
                    Shared Earth + Solar Cross-Frame Invariants ({comparison.sharedInvariants.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {comparison.sharedInvariants.map(inv => (
                      <button
                        key={`cmp-inv-${inv.planetName}-${inv.seatNumber}`}
                        type="button"
                        onClick={() => onInspectSeat?.(inv.seatNumber)}
                        className="px-2.5 py-1 rounded border border-[var(--gold-border)] bg-white hover:border-[var(--gold-ink)] text-xs font-mono text-[var(--ink)] cursor-pointer"
                      >
                        <span className="font-serif font-semibold">{inv.glyphName}</span>{' '}
                        <span className="text-[var(--gold-ink)]">☌ {inv.planetName}</span>{' '}
                        <span className="text-[11px] text-[var(--quiet)]">
                          (A {inv.aGeoOrb.toFixed(1)}°/{inv.aHelioOrb.toFixed(1)}° · B {inv.bGeoOrb.toFixed(1)}°/{inv.bHelioOrb.toFixed(1)}°)
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Shared Planetary Courts & Planet Lattice Chords */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Shared Courts */}
                <div className="rounded border border-[var(--rule-soft)] bg-[var(--paper-card)] p-3.5 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Shared Planetary Courts ({comparison.sharedCourts.length})
                  </div>
                  {comparison.sharedCourts.length === 0 ? (
                    <p className="text-[11px] font-mono text-[var(--quiet)]">
                      No identical planet-glyph courts in this frame — explore cross-chart planet locks and court activations below.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {comparison.sharedCourts.slice(0, 6).map(sc => (
                        <button
                          key={`sc-${sc.planetName}-${sc.seatNumber}`}
                          type="button"
                          onClick={() => onInspectSeat?.(sc.seatNumber)}
                          className="w-full text-left px-2.5 py-1.5 rounded border border-[var(--rule-soft)] bg-white hover:border-[var(--gold-ink)] transition-colors cursor-pointer flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-mono text-[var(--ink)]">
                            {sc.planetSymbol} {sc.planetName} ☌{' '}
                            <span className="font-serif font-semibold">{sc.glyphName}</span>
                            {sc.anyCazimi && (
                              <span className="ml-1 text-[11px] px-1 py-0.5 rounded bg-[var(--paper-card)] border border-[var(--gold-border)] text-[var(--gold-ink)]">
                                Cazimi
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--quiet)] shrink-0">
                            A {sc.orbA.toFixed(2)}° · B {sc.orbB.toFixed(2)}°
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Planetary Lattice & Planet Conjunctions */}
                <div className="rounded border border-[var(--rule-soft)] bg-[var(--paper-card)] p-3.5 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--violet)] font-semibold flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    Inter-Chart Planet Locks &amp; Lattice (≤0.25°)
                  </div>
                  {comparison.planetConjunctions.length === 0 && comparison.planetaryLatticeChords.length === 0 ? (
                    <p className="text-[11px] font-mono text-[var(--quiet)]">
                      No tight planet-to-planet conjunctions or exact decagonal lattice chords in this frame.
                    </p>
                  ) : (
                    <div className="space-y-1.5 text-[11px] font-mono">
                      {comparison.planetConjunctions.slice(0, 4).map((c, idx) => (
                        <div
                          key={`pc-${idx}`}
                          className="px-2.5 py-1 rounded border border-[var(--rule-soft)] bg-white flex items-center justify-between gap-2"
                        >
                          <span className="text-[var(--ink)]">
                            A {c.symbolA} {c.planetA} <strong className="text-[var(--gold-ink)]">☌</strong> B {c.symbolB} {c.planetB}
                          </span>
                          <span className="text-[11px] text-[var(--quiet)]">{c.orb.toFixed(2)}°</span>
                        </div>
                      ))}
                      {comparison.planetaryLatticeChords.slice(0, 4).map((ch, idx) => (
                        <div
                          key={`pl-${idx}`}
                          className="px-2.5 py-1 rounded border border-[var(--violet)]/30 bg-[var(--violet-soft)] flex items-center justify-between gap-2"
                        >
                          <span className="text-[var(--ink)]">
                            A {ch.planetA} <strong className="text-[var(--violet)]">{ch.aspect}</strong> ({ch.angle}°) B {ch.planetB}
                          </span>
                          <span className="text-[11px] text-[var(--violet)]">{ch.orb.toFixed(3)}°</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Mutual Court Seat Activations */}
              {(comparison.mutualCourtActivations.aIntoB.length > 0 || comparison.mutualCourtActivations.bIntoA.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded border border-[var(--rule-soft)] bg-white p-3 space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] font-semibold">
                      {comparison.chartA.label} activates {comparison.chartB.label}’s Courts (≤1°)
                    </div>
                    {comparison.mutualCourtActivations.aIntoB.length === 0 ? (
                      <p className="text-[11px] font-mono text-[var(--quiet)]">None within 1.0°</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {comparison.mutualCourtActivations.aIntoB.slice(0, 5).map((hit, idx) => (
                          <button
                            key={`ab-${idx}`}
                            type="button"
                            onClick={() => onInspectSeat?.(hit.seatNumber)}
                            className="px-2 py-1 rounded border border-[var(--rule-soft)] bg-[var(--paper-card)] hover:border-[var(--gold-ink)] text-[11px] font-mono text-[var(--ink)] cursor-pointer"
                            title={`${hit.glyphName} (${hit.glyphFunction}) sits in ${comparison.chartB.label}'s ${hit.targetCourtPlanet} court`}
                          >
                            {hit.sourcePlanet} ☌ <span className="font-serif font-semibold">{hit.glyphName}</span>{' '}
                            <span className="text-[var(--quiet)]">({hit.targetCourtPlanet} · {hit.orb.toFixed(2)}°)</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded border border-[var(--rule-soft)] bg-white p-3 space-y-1.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] font-semibold">
                      {comparison.chartB.label} activates {comparison.chartA.label}’s Courts (≤1°)
                    </div>
                    {comparison.mutualCourtActivations.bIntoA.length === 0 ? (
                      <p className="text-[11px] font-mono text-[var(--quiet)]">None within 1.0°</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {comparison.mutualCourtActivations.bIntoA.slice(0, 5).map((hit, idx) => (
                          <button
                            key={`ba-${idx}`}
                            type="button"
                            onClick={() => onInspectSeat?.(hit.seatNumber)}
                            className="px-2 py-1 rounded border border-[var(--rule-soft)] bg-[var(--paper-card)] hover:border-[var(--violet)] text-[11px] font-mono text-[var(--ink)] cursor-pointer"
                            title={`${hit.glyphName} (${hit.glyphFunction}) sits in ${comparison.chartA.label}'s ${hit.targetCourtPlanet} court`}
                          >
                            {hit.sourcePlanet} ☌ <span className="font-serif font-semibold">{hit.glyphName}</span>{' '}
                            <span className="text-[var(--quiet)]">({hit.targetCourtPlanet} · {hit.orb.toFixed(2)}°)</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Starline Lineage Bridge */}
              <div className="rounded border border-[var(--rule-soft)] bg-[var(--paper-card)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <div className="text-[var(--quiet)]">
                  <strong className="text-[var(--ink)]">A:</strong> {comparison.lineageComparison.lineagesA.join(' · ') || '—'}
                </div>
                {comparison.lineageComparison.sharedLineages.length > 0 && (
                  <span className="px-2 py-0.5 rounded border border-[#b9dfc7] bg-[#eef7f1] text-[#166534] font-semibold">
                    ✦ Shared Bridge: {comparison.lineageComparison.sharedLineages.join(' & ')}
                  </span>
                )}
                <div className="text-[var(--quiet)]">
                  <strong className="text-[var(--ink)]">B:</strong> {comparison.lineageComparison.lineagesB.join(' · ') || '—'}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
