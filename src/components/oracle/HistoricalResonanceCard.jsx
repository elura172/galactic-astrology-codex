import React, { useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { Users, ChevronDown, ChevronUp, Sparkles, ArrowRight, Orbit, GitCompareArrows } from 'lucide-react'

function roddenPillClasses(rating) {
  if (rating === 'AA' || rating === 'A') {
    return 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
  }
  if (rating === 'B' || rating === 'C') {
    return 'border-[var(--gold-border)] bg-[var(--paper-card)] text-[var(--gold-ink)]'
  }
  return 'border-[var(--rule)] bg-[var(--paper)] text-[var(--quiet)]'
}

export default function HistoricalResonanceCard({ onInspectSeat, onCompareSubject }) {
  const {
    historicalResonances,
    activeHistoricalSubject,
    loadHistoricalChart,
    perspective,
    skyMode,
  } = useCodex()

  const [isOpen, setIsOpen] = useState(true)

  if (!historicalResonances?.matches?.length) return null

  const isHelio = perspective === 'heliocentric'
  const accentText = isHelio ? 'text-[var(--violet)]' : 'text-[var(--gold-ink)]'
  const accentPill = isHelio
    ? 'border-[var(--violet)]/40 bg-[var(--violet-soft)] text-[var(--violet)]'
    : 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)]'

  const heading = activeHistoricalSubject
    ? `Historical Sky Kin to ${activeHistoricalSubject.name}`
    : skyMode === 'live'
      ? 'Historical Resonances with Today’s Sky'
      : 'Who Shares Your Sky?'

  const subheading = activeHistoricalSubject
    ? `Closest geometric matches across the other ${historicalResonances.evaluatedCount} verified Horizons figures (${isHelio ? 'Solar' : 'Earth'} frame)`
    : `Top 3 geometric matches across all ${historicalResonances.evaluatedCount} verified NASA/JPL Horizons charts (${isHelio ? 'Solar Root' : 'Earth Vessel'})`

  return (
    <section
      aria-label="Historical Sky Resonances"
      className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
    >
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between text-left cursor-pointer gap-2"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Users className={`w-4 h-4 ${accentText} shrink-0`} />
            <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
              {heading}
            </h3>
            <span className={`text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border font-semibold ${accentPill}`}>
              Top {historicalResonances.matches.length} of {historicalResonances.evaluatedCount}
            </span>
          </div>
          <p className="text-[11px] font-mono text-[var(--quiet)] mt-1">
            {subheading}
          </p>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 text-[var(--quiet)] shrink-0" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)] shrink-0" />}
      </button>

      {isOpen && (
        <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-3">
          <p className="text-[11px] font-mono text-[var(--quiet)] leading-relaxed">
            Ranked by shared personal-planet courts, dual-frame Earth/Solar invariants, and exact ≤1° synastry locks — down-weighting slow generational outer planets so eras don’t artificially cluster.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {historicalResonances.matches.map((match, idx) => {
              const { subject, sharedCourts, sharedInvariants, synastryLocks, sharedLineages } = match
              return (
                <div
                  key={subject.id}
                  className="rounded-md border border-[var(--rule-soft)] bg-[var(--paper)] p-3.5 flex flex-col justify-between gap-3 hover:border-[var(--gold-border)] transition-colors"
                >
                  <div className="space-y-2.5">
                    {/* Rank + Name + Rodden */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[11px] font-mono font-bold ${accentText}`}>
                            #{idx + 1}
                          </span>
                          <h4 className="font-serif text-base font-medium text-[var(--ink)] leading-snug truncate">
                            {subject.name}
                          </h4>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--quiet)] mt-0.5">
                          {subject.lifespan} · <span className="text-[var(--gold-ink)]">{subject.domain}</span>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono px-1.5 py-0.5 rounded border shrink-0 leading-none ${roddenPillClasses(subject.roddenRating)}`}
                        title={`Rodden Rating ${subject.roddenRating}`}
                      >
                        {subject.roddenRating}
                      </span>
                    </div>

                    {/* Shared Cross-Frame Invariants */}
                    {sharedInvariants.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold flex items-center gap-1">
                          <Orbit className="w-3 h-3" />
                          Shared Earth + Solar Invariant
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {sharedInvariants.slice(0, 2).map(inv => (
                            <button
                              key={`inv-${inv.planetName}-${inv.seatNumber}`}
                              type="button"
                              onClick={() => onInspectSeat?.(inv.seatNumber)}
                              className="px-2 py-0.5 rounded border border-[var(--gold-border)] bg-[var(--paper-card)] text-[11px] font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] cursor-pointer"
                            >
                              {inv.glyphName} ☌ {inv.planetName}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Shared Planetary Courts */}
                    {sharedCourts.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          Shared Planetary Courts
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {sharedCourts.slice(0, 3).map(court => (
                            <button
                              key={`sc-${court.planetName}-${court.seatNumber}`}
                              type="button"
                              onClick={() => onInspectSeat?.(court.seatNumber)}
                              className="px-2 py-0.5 rounded border border-[var(--rule-soft)] bg-white text-[11px] font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] cursor-pointer"
                              title={`Your orb ${court.userOrb.toFixed(2)}° · ${subject.name} orb ${court.historicalOrb.toFixed(2)}°`}
                            >
                              {court.planetName} ☌ <span className="font-serif font-semibold">{court.glyphName}</span>{' '}
                              <span className="text-[var(--quiet)]">({court.userOrb.toFixed(1)}°/{court.historicalOrb.toFixed(1)}°)</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Exact Personal-Planet Synastry Locks */}
                    {synastryLocks.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] font-semibold">
                          Exact Synastry Locks (≤1°)
                        </div>
                        <ul className="space-y-0.5 text-[11px] font-mono text-[var(--ink-soft)]">
                          {synastryLocks.slice(0, 2).map((lock, lIdx) => (
                            <li key={lIdx} className="truncate" title={lock.detail}>
                              • {lock.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Shared Dominant Lineages */}
                    {sharedLineages.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {sharedLineages.map(lineage => (
                          <span
                            key={lineage}
                            className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white border border-[var(--rule-soft)] text-[var(--quiet)]"
                          >
                            ✦ {lineage}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action CTAs */}
                  <div className="flex items-center gap-1.5">
                    {onCompareSubject && (
                      <button
                        type="button"
                        onClick={() => onCompareSubject(subject.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[11px] font-mono text-[var(--gold-ink)] font-medium hover:bg-[var(--paper-mid)] transition-colors cursor-pointer"
                        title={`Compare side-by-side with ${subject.name}`}
                      >
                        <GitCompareArrows className="w-3 h-3 shrink-0" />
                        <span>Compare</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => loadHistoricalChart(subject.id, perspective)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded border border-[var(--rule)] bg-white text-[11px] font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
                      title={`Load ${subject.name}’s full chart`}
                    >
                      <span className="truncate">{subject.name.split(' ').slice(-1)[0]}</span>
                      <ArrowRight className="w-3 h-3 shrink-0" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
