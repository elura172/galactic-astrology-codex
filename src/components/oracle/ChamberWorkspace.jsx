import React, { useEffect, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { ArrowLeft, ArrowRight, Bookmark, Sparkles } from 'lucide-react'

export default function ChamberWorkspace() {
  const { glyphs, groups, selectedSeat, setSelectedSeat, selectedGlyph } = useCodex()
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => { setNote(''); setSaved(false) }, [selectedSeat])
  if (!selectedGlyph) return null

  const face = groups[selectedGlyph.groupIndex]
  const previous = glyphs[(selectedGlyph.number + glyphs.length - 2) % glyphs.length]
  const next = glyphs[selectedGlyph.number % glyphs.length]
  const seat = String(selectedGlyph.number).padStart(3, '0')

  return (
    <article className="chamber-workspace" aria-labelledby="chamber-title">
      <div className="chamber-meta">
        <span>Chamber {seat} <i /> {face?.name || 'Axial court'}</span>
        <span>{selectedGlyph.seam ? 'Nine Seam' : face?.lineage || 'Celestial voice'}</span>
      </div>
      <h2 id="chamber-title">{selectedGlyph.name}</h2>
      <p className="chamber-subtitle">{selectedGlyph.catalogue}</p>

      {selectedGlyph.mirror && (
        <blockquote>“{selectedGlyph.mirror.replace(/^["“]+|["”]+$/g, '')}”</blockquote>
      )}

      <section className="chamber-reading" aria-labelledby="chamber-reading-title">
        <header><h3 id="chamber-reading-title">Chamber reading</h3><span>Seat {seat} / 108</span></header>
        <p>{selectedGlyph.function}</p>
        {selectedGlyph.craft && <p className="chamber-secondary">{selectedGlyph.craft}</p>}
      </section>

      <section className="chamber-note" aria-labelledby="field-note-title">
        <div><Bookmark size={15} /><h3 id="field-note-title">Field note</h3></div>
        <label className="sr-only" htmlFor="chamber-note">A private note for this visit</label>
        <textarea id="chamber-note" rows="4" value={note} onChange={event => { setNote(event.target.value); setSaved(false) }} placeholder={`Write a quiet note for Seat ${seat}…`} />
        <div className="chamber-note-actions">
          <span aria-live="polite">{saved ? 'Note held for this visit.' : 'This note stays in this session.'}</span>
          <button type="button" onClick={() => setSaved(Boolean(note.trim()))}><Sparkles size={14} />Seal note</button>
        </div>
      </section>

      <footer className="chamber-paging">
        <button type="button" onClick={() => setSelectedSeat(previous.number)}><ArrowLeft size={14} /><span>Seat {String(previous.number).padStart(3, '0')} · {previous.name}</span></button>
        <span>Seat {seat} of 108</span>
        <button type="button" onClick={() => setSelectedSeat(next.number)}><span>Seat {String(next.number).padStart(3, '0')} · {next.name}</span><ArrowRight size={14} /></button>
      </footer>
    </article>
  )
}
