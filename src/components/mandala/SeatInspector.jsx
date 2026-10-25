import React from 'react'
import { useCodex } from '../../context/CodexContext'
import { chordDestinations, seamCounterpart } from '../../codex'
import { X, ArrowRight, Sparkles, Compass } from 'lucide-react'

export default function SeatInspector({ onClose }) {
  const {
    glyphs,
    selectedSeat,
    setSelectedSeat,
    selectedGlyph,
    groups,
    chords,
  } = useCodex()

  if (!selectedGlyph) return null

  const face = groups[selectedGlyph.groupIndex]
  const seamSeat = selectedGlyph.seam ? seamCounterpart(selectedGlyph, glyphs) : null
  const destinations = chordDestinations(selectedGlyph, glyphs)

  return (
    <aside
      aria-label="Glyph Seat Inspector"
      className="w-full lg:w-96 rounded-2xl border border-white/[0.12] bg-[#0c0f17]/90 backdrop-blur-xl p-5 shadow-[0_16px_50px_rgba(0,0,0,0.7)] flex flex-col max-h-[85vh] overflow-y-auto animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      {/* Top Header */}
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono px-2 py-0.5 rounded-full border border-gold-vow/40 bg-gold-vow/10 text-gold-vow font-semibold">
              Seat {String(selectedGlyph.number).padStart(3, '0')}
            </span>
            {selectedGlyph.seam && (
              <span className="text-[10px] font-mono tracking-widest uppercase px-1.5 py-0.5 rounded border border-rose-invoked/40 bg-rose-invoked/10 text-rose-invoked">
                Seam Voice
              </span>
            )}
          </div>
          <h2 className="font-serif text-2xl font-light text-[#f5f2ea] mt-1.5">
            {selectedGlyph.name}
          </h2>
          <p className="text-xs font-mono text-[#8f897d] mt-0.5">
            {selectedGlyph.catalogue}
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-[#8f897d] hover:text-[#f1ede2] hover:bg-white/[0.06] transition"
            aria-label="Close seat inspection"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Face & Lineage Station */}
      <div className="py-3.5 border-b border-white/[0.08] flex items-center justify-between text-xs font-mono">
        <div>
          <span className="text-[#8f897d] block text-[10px] uppercase tracking-wider">Lineage Face</span>
          <span className="text-[#f1ede2] font-medium">{face?.name} ({face?.lineage})</span>
        </div>
        <div className="text-right">
          <span className="text-[#8f897d] block text-[10px] uppercase tracking-wider">Gate Axis</span>
          <span className="text-gold-vow">{face?.gate}</span>
        </div>
      </div>

      {/* Seam Counterpart Notice */}
      {seamSeat && (
        <div className="my-3 p-3 rounded-lg border border-rose-invoked/30 bg-rose-invoked/5 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-rose-invoked block">
              Seam Counterpart
            </span>
            <span className="text-xs font-serif text-[#f1ede2]">
              Seat {String(seamSeat.number).padStart(3, '0')} · {seamSeat.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSeat(seamSeat.number)}
            className="p-1.5 rounded-full hover:bg-rose-invoked/20 text-rose-invoked transition"
            title="Jump to seam counterpart"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Prose & Function */}
      <div className="py-3.5 space-y-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#8f897d] block">
            Office & Function
          </span>
          <p className="text-sm font-sans text-[#cfcbbf] leading-relaxed mt-1">
            {selectedGlyph.function}
          </p>
        </div>

        {selectedGlyph.craft && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#8f897d] block">
              Craft Thread
            </span>
            <p className="text-xs font-sans text-[#a7a296] leading-relaxed mt-1">
              {selectedGlyph.craft}
            </p>
          </div>
        )}

        {selectedGlyph.mirror && (
          <blockquote className="p-3 rounded-lg border-l-2 border-gold-vow bg-gold-vow/5 italic font-serif text-sm text-[#f5e6b8] leading-snug">
            “{selectedGlyph.mirror}”
          </blockquote>
        )}
      </div>

      {/* Five Decagonal Chords */}
      {destinations.length > 0 && (
        <div className="mt-auto pt-3 border-t border-white/[0.08]">
          <span className="text-[10px] font-mono uppercase tracking-wider text-gold-vow block mb-2 flex items-center gap-1.5">
            <Compass className="w-3 h-3" />
            Decagonal Chord Gateways (36°–180°)
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {destinations.map(({ chord, glyph }) => (
              <button
                key={`${chord.name}-${glyph.number}`}
                type="button"
                onClick={() => setSelectedSeat(glyph.number)}
                className="flex items-center justify-between p-2 rounded-lg border border-white/[0.05] bg-white/[0.02] hover:bg-gold-vow/10 hover:border-gold-vow/30 transition text-left group"
              >
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                    chord.name === 'Vow' ? 'bg-gold-vow/20 text-gold-vow' :
                    chord.name === 'Mirror' ? 'bg-rose-invoked/20 text-rose-invoked' :
                    'bg-white/10 text-[#d1d5db]'
                  }`}>
                    {chord.name} {chord.angle}
                  </span>
                  <span className="text-xs font-serif text-[#f1ede2] group-hover:text-gold-vow transition">
                    {glyph.name}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-[#8f897d]">
                  #{String(glyph.number).padStart(3, '0')}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  )
}
