import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { seamCounterpart } from '../../codex'
import { seatAcousticProfile, playSeatBell, createChamberDrone } from '../../sound-field'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  Download,
  Flame,
  Link2,
  Sparkles,
  Volume2,
} from 'lucide-react'

function polarPoint(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return [
    Number((cx + r * Math.cos(rad)).toFixed(2)),
    Number((cy + r * Math.sin(rad)).toFixed(2)),
  ]
}

function polygonPoints(cx, cy, r, sides, rotationDeg) {
  const pts = []
  for (let i = 0; i < sides; i += 1) {
    const [x, y] = polarPoint(cx, cy, r, rotationDeg + (360 / sides) * i)
    pts.push(`${x},${y}`)
  }
  return pts.join(' ')
}

function FocalGlyphSeal({ glyph }) {
  const seal = useMemo(() => {
    const number = glyph.number || 1
    const groupIndex = glyph.groupIndex ?? 0
    const within = (number - 1) % 9
    const isNadir = groupIndex === 10
    const isZenith = groupIndex === 11
    const isAxial = isNadir || isZenith

    // Deterministic polygon derived from face geometry and seat-within-face rotation
    const sides = isAxial ? 4 : 3 + (groupIndex % 6)
    const rotation = isAxial ? (isNadir ? 45 + within * 10 : within * 10) : within * 20 + groupIndex * 6
    const outerPoly = polygonPoints(60, 60, 44, sides, rotation)
    const innerPoly = polygonPoints(60, 60, 24, isAxial ? 3 : Math.max(3, ((groupIndex + 2) % 5) + 3), rotation + (isNadir ? 180 : 0))

    // Canonical seat angle on the 108-seat wheel
    const seatAngle = ((number - 1) / 108) * 360
    const [nodeX, nodeY] = polarPoint(60, 60, 42, seatAngle)
    const [oppositeX, oppositeY] = polarPoint(60, 60, 42, seatAngle + 180)
    const [spokeX, spokeY] = polarPoint(60, 60, 24, seatAngle + within * 36)

    const innerRadius = 21 + (within % 4) * 2
    const dashPattern = glyph.seam ? '3 3' : `${1.5 + (within % 3)} ${3.5 + (groupIndex % 3)}`

    return {
      outerPoly,
      innerPoly,
      nodeX,
      nodeY,
      oppositeX,
      oppositeY,
      spokeX,
      spokeY,
      innerRadius,
      dashPattern,
      isAxial,
      isSeam: Boolean(glyph.seam),
    }
  }, [glyph.number, glyph.groupIndex, glyph.seam])

  return (
    <div className="chamber-seal-wrap" aria-hidden="true">
      <svg
        className="chamber-focal-seal"
        viewBox="0 0 120 120"
        fill="none"
        stroke="currentColor"
        data-seat={glyph.number}
      >
        {/* Outer concentric ring */}
        <circle cx="60" cy="60" r="52" strokeOpacity="0.45" strokeWidth="0.65" />
        {/* Orbital dashed ring */}
        <circle
          cx="60"
          cy="60"
          r="42"
          strokeDasharray={seal.dashPattern}
          strokeOpacity="0.68"
          strokeWidth="0.75"
        />
        {/* Inner harmonic ring (doubled for Nine Seams) */}
        <circle cx="60" cy="60" r={seal.innerRadius} strokeOpacity="0.58" strokeWidth="0.75" />
        {seal.isSeam && (
          <circle cx="60" cy="60" r={seal.innerRadius + 4} strokeOpacity="0.38" strokeWidth="0.6" />
        )}
        {/* Face geometry polygon */}
        <polygon points={seal.outerPoly} strokeOpacity="0.52" strokeWidth="0.65" />
        <polygon points={seal.innerPoly} strokeOpacity="0.32" strokeWidth="0.55" />
        {/* Cardinal hairlines */}
        <line x1="60" y1="4" x2="60" y2="116" strokeOpacity="0.32" strokeWidth="0.5" />
        <line x1="4" y1="60" x2="116" y2="60" strokeOpacity="0.32" strokeWidth="0.5" />
        {/* Harmonic chord ray from canonical seat node */}
        <line
          x1={seal.nodeX}
          y1={seal.nodeY}
          x2={seal.spokeX}
          y2={seal.spokeY}
          strokeOpacity="0.48"
          strokeWidth="0.65"
        />
        {/* Canonical 108-seat wheel marker */}
        <circle cx={seal.nodeX} cy={seal.nodeY} r="2.2" fill="currentColor" stroke="none" fillOpacity="0.88" />
        {/* Nine Seam mirrored counterpart marker */}
        {seal.isSeam && (
          <circle
            cx={seal.oppositeX}
            cy={seal.oppositeY}
            r="2.2"
            fill="#090a0a"
            stroke="currentColor"
            strokeWidth="0.85"
          />
        )}
        {/* Center obsidian core */}
        <circle cx="60" cy="60" r="3" fill="#090a0a" strokeWidth="0.85" />
        <circle cx="60" cy="60" r="1.1" fill="currentColor" stroke="none" />
      </svg>
    </div>
  )
}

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
  const [isNoteOpen, setIsNoteOpen] = useState(false)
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
  const existingNote = String(chamberNotes?.[selectedSeat] || '').trim()
  const notePreview = existingNote || `Write a quiet note for Seat ${seat}…`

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
      {/* Architectural corner ticks */}
      <span aria-hidden="true" className="chamber-corner chamber-corner--tl" />
      <span aria-hidden="true" className="chamber-corner chamber-corner--tr" />
      <span aria-hidden="true" className="chamber-corner chamber-corner--bl" />
      <span aria-hidden="true" className="chamber-corner chamber-corner--br" />

      <div key={selectedGlyph.number} className="chamber-stage">
        <FocalGlyphSeal glyph={selectedGlyph} />

        <div className="chamber-meta">
          <span>
            Chamber {seat} <i /> <span className="chamber-meta-face">{face?.name || 'Axial court'}</span>
          </span>
          <span>{selectedGlyph.seam ? 'Nine Seam' : face?.lineage || 'Celestial voice'}</span>
        </div>

        <div className="chamber-hero-row">
          <div className="chamber-title-block">
            <h2 id="chamber-title" className="chamber-title">
              {selectedGlyph.name}
            </h2>
            <p className="chamber-subtitle">{selectedGlyph.catalogue}</p>
          </div>

          {/* Dark Hairline Acoustic Chamber Controls */}
          <div className="chamber-acoustics">
            <button
              type="button"
              onClick={handleStrikeBell}
              className="chamber-acoustic-btn"
              title={`Strike ${acoustic.chamber} bell (${acoustic.seatHz} Hz)`}
            >
              <Volume2 className="w-3.5 h-3.5 chamber-acoustic-icon" />
              <span>{acoustic.chamber} · {acoustic.rootHz} Hz</span>
            </button>

            <button
              type="button"
              onClick={handleToggleDrone}
              aria-pressed={isHoldingTone}
              className={`chamber-acoustic-btn chamber-acoustic-btn--drone ${isHoldingTone ? 'is-holding' : ''}`}
              title={`Hold continuous ${acoustic.rootHz} Hz binaural chamber tone (+${acoustic.binauralHz} Hz)`}
            >
              <Flame className="w-3.5 h-3.5 chamber-acoustic-icon" />
              <span>{isHoldingTone ? 'Release Tone' : 'Hold Tone'}</span>
            </button>
          </div>
        </div>

        {selectedGlyph.mirror && (
          <blockquote className="chamber-mirror">
            “{selectedGlyph.mirror.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        {seamSeat && (
          <div className="chamber-seam-banner">
            <div className="chamber-seam-copy">
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                Nine Seam voice · mirrored at{' '}
                <strong>
                  Seat {String(seamSeat.number).padStart(3, '0')} ({groups[seamSeat.groupIndex]?.name})
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSeat(seamSeat.number)}
              className="chamber-seam-link"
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
          <button
            type="button"
            className={`chamber-note-toggle ${isNoteOpen ? 'is-open' : ''}`}
            aria-expanded={isNoteOpen}
            aria-controls="chamber-note-panel"
            onClick={() => setIsNoteOpen(open => !open)}
          >
            <span className="chamber-note-toggle-left">
              <Bookmark size={14} className="chamber-note-bookmark" aria-hidden="true" />
              <span id="field-note-title" className="chamber-note-heading">Field note</span>
              <span className="chamber-note-sep" aria-hidden="true">·</span>
              <span className="chamber-note-preview">{notePreview}</span>
            </span>
            <span className="chamber-note-toggle-right">
              {saved && (
                <span className="chamber-note-badge">
                  <span className="chamber-note-badge-dot" aria-hidden="true" />
                  Sealed
                </span>
              )}
              {!saved && sealedCount > 0 && (
                <span className="chamber-note-badge chamber-note-badge--muted">
                  {sealedCount} sealed
                </span>
              )}
              {!saved && sealedCount === 0 && !isNoteOpen && (
                <span className="chamber-note-cue">Seal note</span>
              )}
              <ChevronDown
                size={15}
                className={`chamber-note-chevron ${isNoteOpen ? 'is-rotated' : ''}`}
                aria-hidden="true"
              />
            </span>
          </button>

          {isNoteOpen && (
            <div id="chamber-note-panel" className="chamber-note-panel">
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
                <div className="chamber-note-buttons">
                  {sealedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleExportNotes}
                      className="chamber-export-btn"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export {sealedCount} {sealedCount === 1 ? 'Note' : 'Notes'} (.md)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSealNote}
                    className="chamber-seal-btn"
                  >
                    <Sparkles size={13} />
                    <span>Seal note</span>
                  </button>
                </div>
              </div>
            </div>
          )}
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
      </div>
    </article>
  )
}
