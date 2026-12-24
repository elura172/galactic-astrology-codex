import React, { useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { chordDestinations, seamCounterpart } from '../../codex'
import { seatAcousticProfile, playSeatBell, playChordInterval } from '../../sound-field'
import { X, ArrowRight, Compass, ArrowUpRight, Volume2 } from 'lucide-react'

export default function SeatInspector({ onClose }) {
  const {
    glyphs,
    setSelectedSeat,
    selectedGlyph,
    groups,
    setActiveTab,
    soundingEnabled,
  } = useCodex()

  const acoustic = useMemo(
    () => seatAcousticProfile(selectedGlyph, groups),
    [selectedGlyph, groups]
  )

  if (!selectedGlyph) return null

  const face = groups[selectedGlyph.groupIndex]
  const seamSeat = selectedGlyph.seam ? seamCounterpart(selectedGlyph, glyphs) : null
  const destinations = chordDestinations(selectedGlyph, glyphs)

  const handleStrikeSeat = () => {
    const counterpartHz = seamSeat ? seatAcousticProfile(seamSeat, groups).seatHz : null
    playSeatBell(acoustic, { isSeam: selectedGlyph.seam, counterpartHz })
  }

  return (
    <aside
      aria-label="Glyph Seat Inspector"
      className="w-full lg:w-96 rounded-md border border-rule bg-paper-card p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] flex flex-col max-h-[82vh] overflow-y-auto"
    >
      {/* Top Header */}
      <div className="flex items-start justify-between gap-3 border-b border-rule-soft pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-[#cfa95d] bg-[#efe4ca] text-gold-deep font-semibold">
              Seat {String(selectedGlyph.number).padStart(3, '0')}
            </span>
            {selectedGlyph.seam && (
              <span className="text-[10px] font-mono tracking-wider uppercase px-1.5 py-0.5 rounded border border-[#d6ada2] bg-[#f5e6e2] text-oxide-red font-medium">
                Seam Voice
              </span>
            )}
          </div>
          <h2 className="font-serif text-2xl font-medium text-ink mt-2 leading-tight">
            {selectedGlyph.name}
          </h2>
          <p className="text-xs font-mono text-quiet mt-1">
            {selectedGlyph.catalogue}
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-quiet hover:text-ink hover:bg-paper transition-colors cursor-pointer"
            aria-label="Close seat inspection"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Face, Gate Axis & Chamber Frequency */}
      <div className="py-3.5 border-b border-rule-soft space-y-2.5 text-xs font-mono">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-quiet block text-[10px] uppercase tracking-wider">Lineage Face</span>
            <span className="text-ink font-medium block truncate">
              {face?.name} ({face?.lineage})
            </span>
          </div>
          <div className="text-right shrink-0">
            <span className="text-quiet block text-[10px] uppercase tracking-wider">Gate Axis</span>
            <span className="text-gold-deep font-semibold">{face?.gate}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleStrikeSeat}
          className="w-full px-2.5 py-1.5 rounded border border-rule-soft bg-paper hover:border-gold-vow hover:bg-[#efe4ca] text-[11px] font-mono text-ink-soft hover:text-gold-deep flex items-center justify-between transition-colors cursor-pointer"
          title="Strike this seat's chamber resonance bell"
        >
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-teal-vow" />
            <span>{acoustic.chamber} · {acoustic.rootHz} Hz</span>
          </span>
          <span className="text-[10px] text-quiet">
            {acoustic.seatHz} Hz ({acoustic.ratioLabel.split('·')[0].trim()})
          </span>
        </button>
      </div>

      {/* Seam Counterpart Notice */}
      {seamSeat && (
        <div className="mt-3.5 p-3 rounded border border-[#d6ada2] bg-[#f5e6e2] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-oxide-red font-semibold block">
              Seam Counterpart
            </span>
            <span className="text-xs font-serif text-ink block truncate mt-0.5">
              Seat {String(seamSeat.number).padStart(3, '0')} · {seamSeat.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedSeat(seamSeat.number)
              if (soundingEnabled) {
                playSeatBell(seatAcousticProfile(seamSeat, groups), {
                  isSeam: true,
                  counterpartHz: acoustic.seatHz,
                })
              }
            }}
            className="p-1.5 rounded border border-[#d6ada2] bg-paper-card hover:bg-oxide-red text-oxide-red hover:text-paper-card transition-colors cursor-pointer shrink-0"
            title="Jump to seam counterpart"
            aria-label="Jump to seam counterpart"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Prose & Function */}
      <div className="py-4 space-y-3.5">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-quiet block">
            Office &amp; Function
          </span>
          <p className="text-sm font-sans text-ink leading-relaxed mt-1">
            {selectedGlyph.function}
          </p>
        </div>

        {selectedGlyph.craft && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-quiet block">
              Craft Thread
            </span>
            <p className="text-xs font-sans text-ink-soft leading-relaxed mt-1">
              {selectedGlyph.craft}
            </p>
          </div>
        )}

        {selectedGlyph.mirror && (
          <blockquote className="p-3.5 rounded border border-rule-soft bg-paper italic font-serif text-sm text-ink leading-relaxed">
            “{selectedGlyph.mirror.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('chamber')}
          className="w-full min-h-[38px] px-3 py-2 rounded border border-rule bg-paper hover:border-gold-vow hover:bg-[#efe4ca] hover:text-gold-deep text-xs font-mono text-ink flex items-center justify-between transition-colors cursor-pointer"
        >
          <span>Enter Astral Chamber</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Five Decagonal Chords */}
      {destinations.length > 0 && (
        <div className="mt-auto pt-3.5 border-t border-rule-soft">
          <span className="text-[10px] font-mono uppercase tracking-wider text-teal-vow font-semibold mb-2.5 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-gold-vow" />
            Decagonal Chord Gateways (36°–180°)
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {destinations.map(({ chord, glyph }) => {
              const isVow = chord.name === 'Vow'
              const badgeClass =
                isVow
                  ? 'bg-gold-vow text-paper-card border-ochre-gold'
                  : chord.name === 'Mirror'
                  ? 'bg-[#f5e6e2] text-oxide-red border-[#d6ada2]'
                  : chord.name === 'Spiral'
                  ? 'bg-[#ebe6f0] text-violet-axial border-[#c9bed6]'
                  : chord.name === 'Gift'
                  ? 'bg-[#e3ebef] text-teal-vow border-[#b6cad5]'
                  : 'bg-[#e5dfd0] text-ink border-[#c5baa0]'

              return (
                <button
                  key={`${chord.name}-${glyph.number}`}
                  type="button"
                  onClick={() => {
                    if (soundingEnabled) playChordInterval(acoustic.rootHz, chord.name)
                    setSelectedSeat(glyph.number)
                  }}
                  className={`flex items-center justify-between gap-2 p-2 rounded border transition-colors text-left group cursor-pointer ${
                    isVow
                      ? 'border-[#cfa95d] bg-[#efe4ca] hover:border-gold-vow'
                      : 'border-rule-soft bg-paper hover:bg-paper-card hover:border-gold-vow'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border shrink-0 ${badgeClass}`}>
                      {chord.name} {chord.angle}
                    </span>
                    <span className="text-xs font-serif text-ink group-hover:text-gold-deep transition-colors truncate">
                      {glyph.name}
                    </span>
                  </div>
                  <span className={`text-[10px] font-mono shrink-0 ${isVow ? 'text-gold-deep font-semibold' : 'text-quiet'}`}>
                    #{String(glyph.number).padStart(3, '0')}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </aside>
  )
}
