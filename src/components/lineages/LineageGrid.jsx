import React, { useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { Sparkles, ArrowRight, X, Gem, Compass } from 'lucide-react'

export default function LineageGrid() {
  const { lineages, groups, setSelectedSeat, setActiveTab } = useCodex()
  const [activeLineage, setActiveLineage] = useState(null)

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-[10px] font-mono uppercase tracking-widest px-3 py-1 rounded-full border border-gold-vow/40 bg-gold-vow/10 text-gold-vow font-semibold">
          The Twelve Star Lineages
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#f5f2ea] mt-3">
          The Braid & The Echoes
        </h2>
        <p className="font-serif italic text-sm sm:text-base text-[#8f897d] mt-2">
          The braid is where a lineage stands; the echoes are where it sings.
        </p>
      </div>

      {/* Grid of 12 Lineages */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {lineages.map((lineage, index) => {
          const groupMeta = groups[index] || {}
          return (
            <div
              key={lineage.name || index}
              onClick={() => setActiveLineage(lineage)}
              className="p-5 rounded-2xl border border-white/[0.08] bg-[#0c0f17]/80 backdrop-blur-md hover:border-gold-vow/40 hover:bg-[#121622]/90 transition-all duration-300 cursor-pointer group flex flex-col justify-between shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-mono text-[#8f897d] mb-2">
                  <span className="text-gold-vow font-semibold">
                    Face {groupMeta.short || index + 1}
                  </span>
                  <span>{groupMeta.gate}</span>
                </div>
                <h3 className="font-serif text-2xl font-light text-[#f5f2ea] group-hover:text-gold-vow transition">
                  {lineage.name}
                </h3>
                <p className="text-xs font-mono text-gold-vow/80 mt-0.5">
                  {groupMeta.lineage} · {lineage.starOrigin}
                </p>
                <p className="text-xs font-sans text-[#a7a296] leading-relaxed mt-2.5 line-clamp-2">
                  {lineage.essence || lineage.subtitle}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-[#8f897d] group-hover:text-[#f1ede2]">
                <span>{lineage.echoes?.length || 0} Glyph Echoes</span>
                <span className="flex items-center gap-1 group-hover:translate-x-1 transition-transform text-gold-vow">
                  Enter <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          )
        })}
      </div>

      {/* Lineage Detail Modal */}
      {activeLineage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setActiveLineage(null)}
        >
          <div
            className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl border border-white/[0.14] bg-[#0c0f17] p-6 sm:p-8 shadow-2xl space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveLineage(null)}
              className="absolute top-5 right-5 p-2 rounded-full text-[#8f897d] hover:text-[#f1ede2] hover:bg-white/[0.08] transition"
              aria-label="Close lineage details"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-gold-vow block">
                Star Lineage Sanctuary
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-light text-[#f5f2ea] mt-1">
                {activeLineage.name}
              </h2>
              <p className="text-sm font-mono text-[#8f897d] mt-1">
                Origin: <span className="text-[#f1ede2]">{activeLineage.starOrigin}</span>
              </p>
            </div>

            {activeLineage.quote && (
              <blockquote className="p-4 rounded-xl border-l-2 border-gold-vow bg-gold-vow/5 font-serif italic text-base sm:text-lg text-[#f5e6b8] leading-relaxed">
                “{activeLineage.quote}”
              </blockquote>
            )}

            {activeLineage.functions && (
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#8f897d] block mb-1">
                  Core Functions & Office
                </span>
                <p className="text-sm font-sans text-[#cfcbbf] leading-relaxed">
                  {activeLineage.functions}
                </p>
              </div>
            )}

            {activeLineage.mantra && (
              <div className="p-4 rounded-xl border border-white/[0.08] bg-white/[0.02]">
                <span className="text-[10px] font-mono uppercase tracking-wider text-gold-vow block mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Ritual Mantra
                </span>
                <p className="font-serif italic text-base text-[#f5f2ea]">
                  “{activeLineage.mantra}”
                </p>
              </div>
            )}

            {activeLineage.crystals && (
              <div className="flex items-start gap-2.5 text-xs font-mono text-[#a7a296]">
                <Gem className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#8f897d] block uppercase text-[10px]">Crystal Allies</span>
                  <span className="text-[#f1ede2]">{activeLineage.crystals}</span>
                </div>
              </div>
            )}

            {/* Glyph Echoes */}
            {activeLineage.echoes && activeLineage.echoes.length > 0 && (
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-gold-vow block mb-2 flex items-center gap-1.5">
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
                      className="p-2.5 rounded-xl border border-white/[0.05] bg-white/[0.02] hover:bg-gold-vow/10 hover:border-gold-vow/30 text-left transition"
                    >
                      <div className="font-serif text-xs text-[#f1ede2] font-medium flex items-center justify-between">
                        <span>{echo.body}</span>
                        {echo.seat && <span className="text-[10px] font-mono text-gold-vow">Seat #{echo.seat}</span>}
                      </div>
                      <div className="text-[11px] font-sans text-[#8f897d] line-clamp-1 mt-0.5">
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
