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
      className="w-full lg:w-96 rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] flex flex-col max-h-[82vh] overflow-y-auto"
    >
      {/* Top Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[var(--rule-soft)] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold">
              Seat {String(selectedGlyph.number).padStart(3, '0')}
            </span>
            {selectedGlyph.seam && (
              <span className="text-[11px] font-mono tracking-wider uppercase px-1.5 py-0.5 rounded border border-[#e7b5ab] bg-[var(--coral-soft)] text-[var(--coral)] font-medium">
                Seam Voice
              </span>
            )}
          </div>
          <h2 className="font-serif text-2xl font-medium text-[var(--ink)] mt-2 leading-tight">
            {selectedGlyph.name}
          </h2>
          <p className="text-xs font-mono text-[var(--quiet)] mt-1">
            {selectedGlyph.catalogue}
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[var(--quiet)] hover:text-[var(--ink)] hover:bg-[var(--paper-low)] transition-colors cursor-pointer"
            aria-label="Close seat inspection"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Face, Gate Axis & Chamber Frequency */}
      <div className="py-3.5 border-b border-[var(--rule-soft)] space-y-2.5 text-xs font-mono">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[var(--quiet)] block text-[11px] uppercase tracking-wider">Lineage Face</span>
            <span className="text-[var(--ink)] font-medium block truncate">
              {face?.name} ({face?.lineage})
            </span>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[var(--quiet)] block text-[11px] uppercase tracking-wider">Gate Axis</span>
            <span className="text-[var(--gold-ink)] font-medium">{face?.gate}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleStrikeSeat}
          className="w-full px-2.5 py-1.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)] hover:border-[var(--gold-ink)] hover:bg-[var(--gold-soft)]/60 text-[11px] font-mono text-[var(--ink-soft)] hover:text-[var(--gold-ink)] flex items-center justify-between transition-colors cursor-pointer"
          title="Strike this seat's chamber resonance bell"
        >
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-[var(--gold-ink)]" />
            <span>{acoustic.chamber} · {acoustic.rootHz} Hz</span>
          </span>
          <span className="text-[11px] text-[var(--quiet)]">
            {acoustic.seatHz} Hz ({acoustic.ratioLabel.split('·')[0].trim()})
          </span>
        </button>
      </div>

      {/* Seam Counterpart Notice */}
      {seamSeat && (
        <div className="mt-3.5 p-3 rounded border border-[#e7b5ab] bg-[var(--coral-soft)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--coral)] font-semibold block">
              Seam Counterpart
            </span>
            <span className="text-xs font-serif text-[var(--ink)] block truncate mt-0.5">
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
            className="p-1.5 rounded border border-[#e7b5ab] bg-white hover:bg-[var(--coral)] text-[var(--coral)] hover:text-white transition-colors cursor-pointer shrink-0"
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
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] block">
            Office &amp; Function
          </span>
          <p className="text-sm font-sans text-[#242423] leading-relaxed mt-1">
            {selectedGlyph.function}
          </p>
        </div>

        {selectedGlyph.craft && (
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] block">
              Craft Thread
            </span>
            <p className="text-xs font-sans text-[#4a4c57] leading-relaxed mt-1">
              {selectedGlyph.craft}
            </p>
          </div>
        )}

        {selectedGlyph.mirror && (
          <blockquote className="p-3.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)] italic font-serif text-sm text-[var(--ink)] leading-relaxed">
            “{selectedGlyph.mirror.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('chamber')}
          className="w-full min-h-[38px] px-3 py-2 rounded border border-[var(--rule)] bg-[var(--paper-low)] hover:border-[var(--gold-ink)] hover:bg-[var(--gold-soft)] hover:text-[var(--gold-ink)] text-xs font-mono text-[var(--ink)] flex items-center justify-between transition-colors cursor-pointer"
        >
          <span>Enter Astral Chamber</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Five Decagonal Chords */}
      {destinations.length > 0 && (
        <div className="mt-auto pt-3.5 border-t border-[var(--rule-soft)]">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold mb-2.5 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Decagonal Chord Gateways (36°–180°)
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {destinations.map(({ chord, glyph }) => {
              const badgeClass =
                chord.name === 'Vow'
                  ? 'bg-[var(--coral-soft)] text-[var(--coral)] border-[#e7b5ab]'
                  : chord.name === 'Mirror'
                  ? 'bg-[var(--violet-soft)] text-[var(--violet)] border-[#d7c2f3]'
                  : chord.name === 'Spiral'
                  ? 'bg-[var(--violet-soft)] text-[#6d28d9] border-[#ddd0f5]'
                  : 'bg-[var(--gold-soft)] text-[var(--gold-ink)] border-[var(--gold-border)]'

              return (
                <button
                  key={`${chord.name}-${glyph.number}`}
                  type="button"
                  onClick={() => {
                    if (soundingEnabled) playChordInterval(acoustic.rootHz, chord.name)
                    setSelectedSeat(glyph.number)
                  }}
                  className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--rule-soft)] bg-[var(--paper)] hover:bg-white hover:border-[var(--gold-ink)] transition-colors text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border shrink-0 ${badgeClass}`}>
                      {chord.name} {chord.angle}
                    </span>
                    <span className="text-xs font-serif text-[var(--ink)] group-hover:text-[var(--gold-ink)] transition-colors truncate">
                      {glyph.name}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--quiet)] shrink-0">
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
