import React, { useState, useRef, useCallback } from 'react'
import { useCodex } from '../../context/CodexContext'
import useFocusTrap from '../../hooks/useFocusTrap'
import { LINEAGE_PLATES } from '../../assets/plates'
import { Sparkles, ArrowRight, X, Gem, Compass } from 'lucide-react'

const FACE_COLORS = [
  '#456d63', '#3f6a82', '#7a5272', '#9e4733', '#996f24',
  '#3e5c82', '#644a75', '#3e7369', '#944a5a', '#6d6b34',
  '#4d4069', '#8f671e',
]

export default function LineageGrid() {
  const { lineages, groups, setSelectedSeat, setActiveTab } = useCodex()
  const [activeLineage, setActiveLineage] = useState(null)
  const dialogRef = useRef(null)
  const skipRestoreFocusRef = useRef(false)

  const closeLineageDialog = useCallback(() => {
    setActiveLineage(null)
  }, [])

  useFocusTrap(dialogRef, {
    isOpen: Boolean(activeLineage),
    onClose: closeLineageDialog,
    shouldRestoreFocus: () => !skipRestoreFocusRef.current,
  })

  return (
    <div className="space-y-7">
      {/* Intro Header */}
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-block text-[10px] font-mono uppercase tracking-widest px-3 py-1 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
          The Twelve Star Lineages
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#141413] mt-3 tracking-tight">
          The Braid &amp; The Echoes
        </h2>
        <p className="font-serif italic text-sm sm:text-base text-[#5e606e] mt-2">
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
          const pigment = FACE_COLORS[index] || '#0037b0'
          const plate = LINEAGE_PLATES[index] || null
          const originShort = (lineage.starOrigin || '').split('·')[0].trim()
          return (
            <button
              key={groupMeta.short || index}
              type="button"
              onClick={() => {
                skipRestoreFocusRef.current = false
                setActiveLineage({ ...lineage, groupMeta, pigment, plate })
              }}
              className="rounded-md border border-[#c9c6be] bg-white hover:border-[#0037b0] hover:shadow-[0_6px_22px_rgba(20,20,19,0.06)] transition-all cursor-pointer group flex flex-col justify-between text-left overflow-hidden"
            >
              {plate && (
                <div className="w-full aspect-[4/3] bg-[#f7f6f1] border-b border-[#dfdcd4] overflow-hidden p-1.5">
                  <img
                    src={plate.src}
                    alt={plate.alt}
                    width={plate.width}
                    height={plate.height}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain object-center group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                  />
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-[#5e606e] mb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[#0037b0] font-semibold">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: pigment }} />
                      Face {groupMeta.short || index + 1} · {groupMeta.name}
                    </span>
                    <span className="shrink-0">{groupMeta.gate}</span>
                  </div>
                  <h3 className="font-serif text-2xl font-medium text-[#141413] group-hover:text-[#0037b0] transition-colors">
                    {lineage.name}
                  </h3>
                  {originShort && (
                    <p className="text-[11px] font-mono text-[#5e606e] mt-1 line-clamp-1">
                      {originShort}
                    </p>
                  )}
                  <p className="text-xs sm:text-sm font-sans text-[#343438] leading-relaxed mt-2.5 line-clamp-2">
                    {lineage.essence || lineage.subtitle}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#dfdcd4] flex items-center justify-between text-xs font-mono text-[#5e606e]">
                  <span>{lineage.echoes?.length || 0} Glyph Echoes</span>
                  <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition-transform text-[#0037b0] font-medium">
                    Inspect <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Lineage Detail Sanctuary Dialog */}
      {activeLineage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#141413]/45 backdrop-blur-xs"
          onClick={() => setActiveLineage(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lineage-dialog-title"
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-md border border-[#c9c6be] bg-white p-6 sm:p-8 shadow-[0_24px_60px_rgba(20,20,19,0.22)] space-y-6 focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveLineage(null)}
              className="absolute top-5 right-5 p-2 rounded text-[#5e606e] hover:text-[#141413] hover:bg-[#f3f0ea] transition-colors cursor-pointer"
              aria-label="Close lineage details"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center pr-6">
              {activeLineage.plate && (
                <figure className="sm:col-span-5 rounded border border-[#dfdcd4] bg-[#f7f6f1] overflow-hidden">
                  <img
                    src={activeLineage.plate.src}
                    alt={activeLineage.plate.alt}
                    width={activeLineage.plate.width}
                    height={activeLineage.plate.height}
                    decoding="async"
                    className="w-full aspect-[4/3] object-contain block"
                  />
                  <figcaption className="px-2.5 py-1.5 border-t border-[#dfdcd4] bg-[#faf8f4] text-[10px] font-mono uppercase tracking-wider text-[#5e606e]">
                    {activeLineage.plate.caption}
                  </figcaption>
                </figure>
              )}

              <div className={activeLineage.plate ? 'sm:col-span-7' : 'sm:col-span-12'}>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeLineage.pigment }} />
                  Star Lineage Sanctuary · Face {activeLineage.groupMeta?.short}
                </span>
                <h2 id="lineage-dialog-title" className="font-serif text-3xl sm:text-4xl font-medium text-[#141413] mt-2">
                  {activeLineage.name}
                </h2>
                <p className="text-xs font-mono text-[#5e606e] mt-1">
                  Origin: <span className="text-[#141413] font-medium">{activeLineage.starOrigin}</span>
                </p>
              </div>
            </div>

            {activeLineage.quote && (
              <blockquote className="p-4 rounded border border-[#dfdcd4] bg-[#faf8f4] font-serif italic text-base sm:text-lg text-[#141413] leading-relaxed">
                “{activeLineage.quote}”
              </blockquote>
            )}

            {activeLineage.functions && (
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#5e606e] block mb-1">
                  Core Functions &amp; Office
                </span>
                <p className="text-sm font-sans text-[#343438] leading-relaxed">
                  {activeLineage.functions}
                </p>
              </div>
            )}

            {activeLineage.mantra && (
              <div className="p-4 rounded border border-[#b8c8ef] bg-[#e9eefb]/55">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Ritual Mantra
                </span>
                <p className="font-serif italic text-base text-[#141413]">
                  “{activeLineage.mantra}”
                </p>
              </div>
            )}

            {activeLineage.crystals && (
              <div className="flex items-start gap-2.5 text-xs font-mono text-[#5e606e]">
                <Gem className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                <div>
                  <span className="text-[#5e606e] block uppercase text-[10px]">Crystal Allies</span>
                  <span className="text-[#141413] font-medium">{activeLineage.crystals}</span>
                </div>
              </div>
            )}

            {/* Glyph Echoes */}
            {activeLineage.echoes && activeLineage.echoes.length > 0 && (
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold mb-2.5 flex items-center gap-1.5">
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
                          skipRestoreFocusRef.current = true
                          setSelectedSeat(echo.seat)
                          setActiveTab('mandala')
                          setActiveLineage(null)
                        }
                      }}
                      className="p-2.5 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:bg-white hover:border-[#0037b0] text-left transition-colors cursor-pointer"
                    >
                      <div className="font-serif text-sm text-[#141413] font-medium flex items-center justify-between gap-2">
                        <span>{echo.body}</span>
                        {echo.seat && (
                          <span className="text-[10.5px] font-mono text-[#0037b0] font-semibold">
                            Seat #{echo.seat}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-sans text-[#5e606e] line-clamp-1 mt-0.5">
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
