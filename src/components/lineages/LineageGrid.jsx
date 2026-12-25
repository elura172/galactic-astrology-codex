import React, { useState, useEffect } from 'react'
import { useCodex } from '../../context/CodexContext'
import { Sparkles, ArrowRight, X, Gem, Compass } from 'lucide-react'

const FACE_COLORS = [
  '#456d63', '#3f6a82', '#7a5272', '#9e4733', '#996f24',
  '#3e5c82', '#644a75', '#3e7369', '#944a5a', '#6d6b34',
  '#4d4069', '#8f671e',
]

export default function LineageGrid() {
  const { lineages, groups, setSelectedSeat, setActiveTab } = useCodex()
  const [activeLineage, setActiveLineage] = useState(null)

  useEffect(() => {
    if (!activeLineage) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveLineage(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeLineage])

  return (
    <div className="space-y-7">
      {/* Intro Header */}
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-block text-[11px] font-mono uppercase tracking-widest px-3 py-1 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold">
          The Twelve Star Lineages
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[var(--ink)] mt-3 tracking-tight">
          The Braid &amp; The Echoes
        </h2>
        <p className="font-serif italic text-sm sm:text-base text-[var(--quiet)] mt-2">
          The braid is where a lineage stands; the echoes are where it sings.
        </p>
      </div>

      {/* Grid of 12 Lineages — ordered canonically Face I through Face XII */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((groupMeta, index) => {
          const lineage =
            lineages.find(l => l.name.toLowerCase() === (groupMeta.lineage || '').toLowerCase()) ||
            lineages[index] ||
            { name: groupMeta.lineage, essence: '', echoes: [] }
          const pigment = FACE_COLORS[index] || '#7a5514'
          const originShort = (lineage.starOrigin || '').split('·')[0].trim()
          return (
            <button
              key={groupMeta.short || index}
              type="button"
              onClick={() => setActiveLineage({ ...lineage, groupMeta, pigment })}
              className="p-5 rounded-md border border-[var(--rule)] bg-white hover:border-[var(--gold-ink)] hover:shadow-[0_6px_22px_rgba(20,20,19,0.06)] transition-all cursor-pointer group flex flex-col justify-between text-left"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-mono text-[var(--quiet)] mb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[var(--gold-ink)] font-semibold">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: pigment }} />
                    Face {groupMeta.short || index + 1} · {groupMeta.name}
                  </span>
                  <span className="shrink-0">{groupMeta.gate}</span>
                </div>
                <h3 className="font-serif text-2xl font-medium text-[var(--ink)] group-hover:text-[var(--gold-ink)] transition-colors">
                  {lineage.name}
                </h3>
                {originShort && (
                  <p className="text-[11px] font-mono text-[var(--quiet)] mt-1 line-clamp-1">
                    {originShort}
                  </p>
                )}
                <p className="text-xs sm:text-sm font-sans text-[var(--ink-soft)] leading-relaxed mt-2.5 line-clamp-2">
                  {lineage.essence || lineage.subtitle}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--rule-soft)] flex items-center justify-between text-xs font-mono text-[var(--quiet)]">
                <span>{lineage.echoes?.length || 0} Glyph Echoes</span>
                <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition-transform text-[var(--gold-ink)] font-medium">
                  Inspect <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Lineage Detail Sanctuary Dialog */}
      {activeLineage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[var(--ink)]/45 backdrop-blur-xs"
          onClick={() => setActiveLineage(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lineage-dialog-title"
        >
          <div
            className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-md border border-[var(--rule)] bg-white p-6 sm:p-8 shadow-[0_24px_60px_rgba(20,20,19,0.22)] space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveLineage(null)}
              className="absolute top-5 right-5 p-2 rounded text-[var(--quiet)] hover:text-[var(--ink)] hover:bg-[var(--paper-low)] transition-colors cursor-pointer"
              aria-label="Close lineage details"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pr-8">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeLineage.pigment }} />
                Star Lineage Sanctuary · Face {activeLineage.groupMeta?.short}
              </span>
              <h2 id="lineage-dialog-title" className="font-serif text-3xl sm:text-4xl font-medium text-[var(--ink)] mt-2">
                {activeLineage.name}
              </h2>
              <p className="text-xs font-mono text-[var(--quiet)] mt-1">
                Origin: <span className="text-[var(--ink)] font-medium">{activeLineage.starOrigin}</span>
              </p>
            </div>

            {activeLineage.quote && (
              <blockquote className="p-4 rounded border border-[var(--rule-soft)] bg-[var(--paper)] font-serif italic text-base sm:text-lg text-[var(--ink)] leading-relaxed">
                “{activeLineage.quote}”
              </blockquote>
            )}

            {activeLineage.functions && (
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] block mb-1">
                  Core Functions &amp; Office
                </span>
                <p className="text-sm font-sans text-[var(--ink-soft)] leading-relaxed">
                  {activeLineage.functions}
                </p>
              </div>
            )}

            {activeLineage.mantra && (
              <div className="p-4 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)]/55">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Ritual Mantra
                </span>
                <p className="font-serif italic text-base text-[var(--ink)]">
                  “{activeLineage.mantra}”
                </p>
              </div>
            )}

            {activeLineage.crystals && (
              <div className="flex items-start gap-2.5 text-xs font-mono text-[var(--quiet)]">
                <Gem className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[var(--quiet)] block uppercase text-[11px]">Crystal Allies</span>
                  <span className="text-[var(--ink)] font-medium">{activeLineage.crystals}</span>
                </div>
              </div>
            )}

            {/* Glyph Echoes */}
            {activeLineage.echoes && activeLineage.echoes.length > 0 && (
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold mb-2.5 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  Glyph Echoes ({activeLineage.echoes.length} Stations)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeLineage.echoes.map((echo, idx) => (
                    <button
                      key={`${echo.body}-${idx}`}
                      type="button"
                      onClick={() => {
                        if (echo.seat) {
                          setSelectedSeat(echo.seat)
                          setActiveTab('mandala')
                          setActiveLineage(null)
                        }
                      }}
                      className="p-2.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)] hover:bg-white hover:border-[var(--gold-ink)] text-left transition-colors cursor-pointer"
                    >
                      <div className="font-serif text-sm text-[var(--ink)] font-medium flex items-center justify-between gap-2">
                        <span>{echo.body}</span>
                        {echo.seat && (
                          <span className="text-[11px] font-mono text-[var(--gold-ink)] font-semibold">
                            Seat #{echo.seat}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-sans text-[var(--quiet)] line-clamp-1 mt-0.5">
                        {echo.office}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
