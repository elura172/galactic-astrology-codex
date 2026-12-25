import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { seamCounterpart } from '../../codex'
import { seatAcousticProfile, playSeatBell, createChamberDrone } from '../../sound-field'
import { ArrowLeft, ArrowRight, Bookmark, Sparkles, Volume2, Radio, Download, Link2 } from 'lucide-react'

export default function ChamberWorkspace() {
  const {
    glyphs,
    groups,
    selectedSeat,
    setSelectedSeat,
    selectedGlyph,
    chamberNotes,
    setChamberNotes,
  } = useCodex()

  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const [isHoldingTone, setIsHoldingTone] = useState(false)
  const droneRef = useRef(null)

  const acoustic = useMemo(
    () => seatAcousticProfile(selectedGlyph, groups),
    [selectedGlyph, groups]
  )

  const seamSeat = useMemo(
    () => (selectedGlyph?.seam ? seamCounterpart(selectedGlyph, glyphs) : null),
    [selectedGlyph, glyphs]
  )

  useEffect(() => {
    const existing = chamberNotes?.[selectedSeat] || ''
    setNote(existing)
    setSaved(Boolean(existing))
  }, [selectedSeat, chamberNotes])

  // Fade out any active chamber drone when switching chambers or leaving the Astral Chamber
  useEffect(() => {
    return () => {
      if (droneRef.current) {
        droneRef.current.stop()
        droneRef.current = null
      }
      setIsHoldingTone(false)
    }
  }, [selectedSeat])

  if (!selectedGlyph) return null

  const face = groups[selectedGlyph.groupIndex]
  const previous = glyphs[(selectedGlyph.number + glyphs.length - 2) % glyphs.length]
  const next = glyphs[selectedGlyph.number % glyphs.length]
  const seat = String(selectedGlyph.number).padStart(3, '0')
  const sealedCount = Object.values(chamberNotes || {}).filter(v => String(v || '').trim().length > 0).length

  const handleStrikeBell = () => {
    const counterpartHz = seamSeat ? seatAcousticProfile(seamSeat, groups).seatHz : null
    playSeatBell(acoustic, { isSeam: selectedGlyph.seam, counterpartHz })
  }

  const handleToggleDrone = () => {
    if (isHoldingTone) {
      if (droneRef.current) {
        droneRef.current.stop()
        droneRef.current = null
      }
      setIsHoldingTone(false)
    } else {
      droneRef.current = createChamberDrone(acoustic)
      setIsHoldingTone(true)
    }
  }

  const handleSealNote = () => {
    const trimmed = note.trim()
    setChamberNotes(prev => {
      const nextMap = { ...prev }
      if (trimmed) nextMap[selectedGlyph.number] = trimmed
      else delete nextMap[selectedGlyph.number]
      return nextMap
    })
    setSaved(Boolean(trimmed))
  }

  const handleExportNotes = () => {
    const entries = Object.entries(chamberNotes || {})
      .filter(([, text]) => String(text || '').trim().length > 0)
      .sort(([a], [b]) => Number(a) - Number(b))
    if (!entries.length) return

    const lines = [
      '# Astral Chamber Field Notes',
      `_Exported ${new Date().toISOString().slice(0, 10)} · The Codex of Celestial Glyphs_`,
      '',
    ]
    for (const [seatNum, text] of entries) {
      const g = glyphs.find(item => item.number === Number(seatNum))
      const gFace = g ? groups[g.groupIndex] : null
      lines.push(`## Seat ${String(seatNum).padStart(3, '0')} · ${g?.name || 'Glyph'}`)
      if (gFace) lines.push(`*Face ${gFace.short} · ${gFace.name} (${gFace.lineage})*`)
      if (g?.mirror) lines.push(`> “${g.mirror.replace(/^["“]+|["”]+$/g, '')}”`)
      lines.push('', text.trim(), '')
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `astral-chamber-notes-${new Date().toISOString().slice(0, 10)}.md`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <article className="chamber-workspace" aria-labelledby="chamber-title">
      <div className="chamber-meta">
        <span>Chamber {seat} <i /> {face?.name || 'Axial court'}</span>
        <span>{selectedGlyph.seam ? 'Nine Seam' : face?.lineage || 'Celestial voice'}</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mt-5">
        <div>
          <h2 id="chamber-title" className="m-0 font-serif text-4xl sm:text-6xl font-medium tracking-tight leading-[1.05] text-[#e7dfca]">
            {selectedGlyph.name}
          </h2>
          <p className="chamber-subtitle mt-1.5">{selectedGlyph.catalogue}</p>
        </div>

        {/* Quiet Acoustic Chamber Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleStrikeBell}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded border border-[#2b2822] bg-[#141517] hover:border-[#b68b3a] hover:bg-[#1c1b18] text-[11px] font-mono text-[#e7dfca] transition-colors cursor-pointer"
            title={`Strike ${acoustic.chamber} bell (${acoustic.seatHz} Hz)`}
          >
            <Volume2 className="w-3.5 h-3.5 text-[#b68b3a]" />
            <span>{acoustic.chamber} · {acoustic.rootHz} Hz</span>
          </button>

          <button
            type="button"
            onClick={handleToggleDrone}
            aria-pressed={isHoldingTone}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded border text-[11px] font-mono transition-colors cursor-pointer ${
              isHoldingTone
                ? 'border-[#b68b3a] bg-[#b68b3a] text-[#090a0a] font-semibold'
                : 'border-[#2b2822] bg-[#141517] hover:border-[#b68b3a] hover:text-[#e7dfca] text-[#e7dfca]'
            }`}
            title={`Hold continuous ${acoustic.rootHz} Hz binaural chamber tone (+${acoustic.binauralHz} Hz)`}
          >
            <Radio className={`w-3.5 h-3.5 ${isHoldingTone ? 'text-[#090a0a]' : 'text-[#b68b3a]'}`} />
            <span>{isHoldingTone ? 'Release Tone' : 'Hold Tone'}</span>
          </button>
        </div>
      </div>

      {selectedGlyph.mirror && (
        <blockquote>“{selectedGlyph.mirror.replace(/^["“]+|["”]+$/g, '')}”</blockquote>
      )}

      {seamSeat && (
        <div className="mb-6 px-4 py-3 rounded border border-[#5e2b24] bg-[#1d1414] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono text-[#e07b6b]">
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              Nine Seam voice · mirrored at{' '}
              <strong className="text-[#e7dfca] font-semibold">
                Seat {String(seamSeat.number).padStart(3, '0')} ({groups[seamSeat.groupIndex]?.name})
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSeat(seamSeat.number)}
            className="text-[11px] font-mono font-semibold text-[#e07b6b] hover:text-[#e7dfca] hover:underline shrink-0 cursor-pointer"
          >
            Cross Seam →
          </button>
        </div>
      )}

      <section className="chamber-reading" aria-labelledby="chamber-reading-title">
        <header>
          <h3 id="chamber-reading-title">Chamber reading</h3>
          <span>Seat {seat} / 108 · {acoustic.domain}</span>
        </header>
        <p>{selectedGlyph.function}</p>
        {selectedGlyph.craft && <p className="chamber-secondary">{selectedGlyph.craft}</p>}
      </section>

      <section className="chamber-note" aria-labelledby="field-note-title">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#b68b3a]">
            <Bookmark size={15} />
            <h3 id="field-note-title">Field note</h3>
          </div>
          {sealedCount > 0 && (
            <button
              type="button"
              onClick={handleExportNotes}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded border border-[#2b2822] bg-[#141517] hover:border-[#b68b3a] hover:text-[#e7dfca] text-[11px] font-mono text-[#e7dfca] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#b68b3a]" />
              <span>Export {sealedCount} {sealedCount === 1 ? 'Note' : 'Notes'} (.md)</span>
            </button>
          )}
        </div>
        <label className="sr-only" htmlFor="chamber-note">A private note for this visit</label>
        <textarea
          id="chamber-note"
          rows="4"
          value={note}
          onChange={event => {
            setNote(event.target.value)
            setSaved(false)
          }}
          placeholder={`Write a quiet note for Seat ${seat}…`}
        />
        <div className="chamber-note-actions">
          <span aria-live="polite">
            {saved
              ? 'Note sealed in this session (never stored to disk).'
              : 'Held in session memory only; clears when the tab closes.'}
          </span>
          <button type="button" onClick={handleSealNote}>
            <Sparkles size={14} />Seal note
          </button>
        </div>
      </section>

      <footer className="chamber-paging">
        <button type="button" onClick={() => setSelectedSeat(previous.number)}>
          <ArrowLeft size={14} />
          <span>Seat {String(previous.number).padStart(3, '0')} · {previous.name}</span>
        </button>
        <span>Seat {seat} of 108</span>
        <button type="button" onClick={() => setSelectedSeat(next.number)}>
          <span>Seat {String(next.number).padStart(3, '0')} · {next.name}</span>
          <ArrowRight size={14} />
        </button>
      </footer>
    </article>
  )
}
