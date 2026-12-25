import React, { useState, useEffect } from 'react'
import { useCodex } from '../../context/CodexContext'
import { ArrowRight, X } from 'lucide-react'
import LineageEmblem, { FACE_COLORS } from './LineageEmblem'

export default function LineageGrid({ onOpenThreshold }) {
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
    <div className="space-y-9">
      {/* Intro Header */}
      <section className="relative text-center pt-2">
        {onOpenThreshold && (
          <div className="flex justify-end mb-3 sm:mb-0 sm:absolute sm:right-0 sm:top-0">
            <button
              type="button"
              onClick={onOpenThreshold}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 font-mono text-[11px] tracking-[0.12em] uppercase text-[#5c5850] hover:text-[#1c1b18] border-b border-[rgba(28,27,24,0.22)] hover:border-[#1c1b18] transition-colors cursor-pointer"
            >
              <span>View Threshold</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        )}

        <div className="eyebrow-rule font-mono text-[11px] tracking-[0.22em] uppercase text-[#5c5850] mb-3">
          The Twelve Star Lineages
        </div>
        <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1c1b18] tracking-tight">
          The Braid &amp; The Echoes
        </h2>
        <p className="font-serif italic text-base sm:text-lg text-[#5c5850] mt-2 max-w-xl mx-auto">
          The braid is where a lineage stands; the echoes are where it sings.
        </p>
      </section>

      {/* Grid of 12 Lineages — Archival Paper Plates ordered Face I through Face Z */}
      <section
        aria-label="Twelve Star Lineage Plates"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {groups.map((groupMeta, index) => {
          const lineage =
            lineages.find(l => l.name.toLowerCase() === (groupMeta.lineage || '').toLowerCase()) ||
            lineages[index] ||
            { name: groupMeta.lineage, essence: '', echoes: [] }
          const pigment = FACE_COLORS[index] || '#1c1b18'
          const originShort = (lineage.starOrigin || '').split('·')[0].trim()

          return (
            <button
              key={groupMeta.short || index}
              type="button"
              onClick={() => setActiveLineage({ ...lineage, groupMeta, pigment, faceIndex: index })}
              style={{ '--plate-pigment': pigment }}
              className="archival-plate p-6 flex flex-col justify-between min-h-[252px] text-left cursor-pointer group"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="min-w-0">
                    <p
                      className="font-mono text-[11px] tracking-[0.12em] uppercase font-medium"
                      style={{ color: pigment }}
                    >
                      Face {groupMeta.short || index + 1} · {groupMeta.name}
                    </p>
                    <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#5c5850] mt-0.5">
                      {groupMeta.gate}
                    </p>
                  </div>
                  <LineageEmblem index={index} pigment={pigment} className="w-8 h-8 shrink-0" />
                </div>

                <h3 className="font-serif text-3xl font-semibold text-[#1c1b18] tracking-tight leading-none">
                  {lineage.name}
                </h3>

                {originShort && (
                  <p className="font-mono text-xs text-[#5c5850] mt-2 line-clamp-1">
                    {originShort}
                  </p>
                )}

                <p className="font-sans text-sm text-[#1c1b18] leading-relaxed mt-3 line-clamp-2">
                  {lineage.essence || lineage.subtitle}
                </p>
              </div>

              <div className="pt-4 mt-6 border-t border-[rgba(28,27,24,0.18)] flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#5c5850]">
                  {lineage.echoes?.length || 0} Glyph Echoes
                </span>
                <span className="font-mono text-[11px] tracking-[0.1em] uppercase text-[#1c1b18] inline-flex items-center gap-1 group-hover:underline underline-offset-4">
                  Inspect Plate <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          )
        })}
      </section>

      {/* Lineage Detail Sanctuary Dialog */}
      {activeLineage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#090a0a]/60 backdrop-blur-xs"
          onClick={() => setActiveLineage(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lineage-dialog-title"
        >
          <div
            style={{ '--plate-pigment': activeLineage.pigment }}
            className="archival-plate relative w-full max-w-2xl max-h-[86vh] overflow-y-auto p-6 sm:p-8 shadow-[0_24px_60px_rgba(9,10,10,0.35)] space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button (44px min hit target) */}
            <button
              type="button"
              onClick={() => setActiveLineage(null)}
              className="absolute top-4 right-4 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5c5850] hover:text-[#1c1b18] hover:bg-[#f4f0e6] border border-transparent hover:border-[rgba(28,27,24,0.22)] transition-colors cursor-pointer"
              aria-label="Close lineage details"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-4 pr-12 pb-5 border-b border-[rgba(28,27,24,0.18)]">
              <LineageEmblem
                index={activeLineage.faceIndex ?? 0}
                pigment={activeLineage.pigment}
                className="w-11 h-11 shrink-0 mt-0.5"
              />
              <div className="min-w-0">
                <p
                  className="font-mono text-[11px] uppercase tracking-[0.14em] font-medium"
                  style={{ color: activeLineage.pigment }}
                >
                  Star Lineage Sanctuary · Face {activeLineage.groupMeta?.short} · {activeLineage.groupMeta?.gate}
                </p>
                <h2
                  id="lineage-dialog-title"
                  className="font-serif text-3xl sm:text-4xl font-semibold text-[#1c1b18] mt-1 tracking-tight"
                >
                  {activeLineage.name}
                </h2>
                {activeLineage.starOrigin && (
                  <p className="text-xs font-mono text-[#5c5850] mt-1.5">
                    Origin: <span className="text-[#1c1b18]">{activeLineage.starOrigin}</span>
                  </p>
                )}
              </div>
            </div>

            {activeLineage.quote && (
              <blockquote
                className="pl-4 py-2 border-l-2 bg-[#f4f0e6]/70 font-serif italic text-base sm:text-lg text-[#1c1b18] leading-relaxed"
                style={{ borderColor: activeLineage.pigment }}
              >
                “{activeLineage.quote}”
              </blockquote>
            )}

            {activeLineage.functions && (
              <div className="pt-1">
                <h3 className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#5c5850] mb-1.5">
                  Core Functions &amp; Office
                </h3>
                <p className="text-sm font-sans text-[#1c1b18] leading-relaxed">
                  {activeLineage.functions}
                </p>
              </div>
            )}

            {activeLineage.mantra && (
              <div className="p-4 border border-[rgba(28,27,24,0.18)] bg-[#f4f0e6]">
                <span
                  className="text-[10px] font-mono uppercase tracking-[0.16em] font-medium block mb-1.5"
                  style={{ color: activeLineage.pigment }}
                >
                  Ritual Mantra
                </span>
                <p className="font-serif italic text-base text-[#1c1b18] leading-relaxed">
                  “{activeLineage.mantra}”
                </p>
              </div>
            )}

            {activeLineage.crystals && (
              <div className="pt-2 border-t border-[rgba(28,27,24,0.16)] flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 text-xs font-mono">
                <span className="uppercase tracking-[0.12em] text-[#5c5850] text-[10px]">
                  Crystal Allies
                </span>
                <span className="text-[#1c1b18]">{activeLineage.crystals}</span>
              </div>
            )}

            {/* Glyph Echoes */}
            {activeLineage.echoes && activeLineage.echoes.length > 0 && (
              <div className="pt-4 border-t border-[rgba(28,27,24,0.18)]">
                <h3
                  className="text-[11px] font-mono uppercase tracking-[0.14em] font-medium mb-3"
                  style={{ color: activeLineage.pigment }}
                >
                  Glyph Echoes · {activeLineage.echoes.length} Stations
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                      className="min-h-[48px] p-3 border border-[rgba(28,27,24,0.18)] bg-[#f7f4ec] hover:bg-[#fcfbf7] hover:border-[#1c1b18] text-left transition-colors cursor-pointer"
                    >
                      <div className="font-serif text-sm text-[#1c1b18] font-semibold flex items-center justify-between gap-2">
                        <span>{echo.body}</span>
                        {echo.seat && (
                          <span
                            className="text-[10.5px] font-mono font-medium shrink-0"
                            style={{ color: activeLineage.pigment }}
                          >
                            Seat #{String(echo.seat).padStart(3, '0')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-sans text-[#5c5850] line-clamp-1 mt-0.5">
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
