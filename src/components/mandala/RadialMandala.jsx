import React, { useState, useRef, useMemo, useEffect } from 'react'
import { useCodex } from '../../context/CodexContext'
import { chordDestinations, seamCounterpart } from '../../codex'
import { zodiacLabel } from '../../sky'
import {
  collectNineSeams,
  seatAcousticProfile,
  playSeatBell,
  playChordInterval,
  playFiveChordArpeggio,
} from '../../sound-field'
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  PanelRightOpen,
  Volume2,
  VolumeX,
  Link2,
  Play,
  Square,
} from 'lucide-react'

const ZODIAC_SIGNS = [
  { sign: '♈\uFE0E', name: 'Aries', deg: 0 },
  { sign: '♉\uFE0E', name: 'Taurus', deg: 30 },
  { sign: '♊\uFE0E', name: 'Gemini', deg: 60 },
  { sign: '♋\uFE0E', name: 'Cancer', deg: 90 },
  { sign: '♌\uFE0E', name: 'Leo', deg: 120 },
  { sign: '♍\uFE0E', name: 'Virgo', deg: 150 },
  { sign: '♎\uFE0E', name: 'Libra', deg: 180 },
  { sign: '♏\uFE0E', name: 'Scorpio', deg: 210 },
  { sign: '♐\uFE0E', name: 'Sagittarius', deg: 240 },
  { sign: '♑\uFE0E', name: 'Capricorn', deg: 270 },
  { sign: '♒\uFE0E', name: 'Aquarius', deg: 300 },
  { sign: '♓\uFE0E', name: 'Pisces', deg: 330 },
]

// Mineral pigments calibrated for high legibility on warm archival paper
const FACE_COLORS = [
  '#456d63', '#3f6a82', '#7a5272', '#9e4733', '#996f24',
  '#3e5c82', '#644a75', '#3e7369', '#944a5a', '#6d6b34',
  '#4d4069', '#8f671e',
]

const CHORD_STYLES = {
  Step: { stroke: '#7a5514', width: 1.2, dash: 'none', opacity: 0.72, angle: '36°', ratio: '10:9' },
  Gift: { stroke: '#1d4ed8', width: 1.45, dash: '6 3', opacity: 0.78, angle: '72°', ratio: '5:4' },
  Vow: { stroke: '#8a3d2b', width: 2.2, dash: 'none', opacity: 0.94, angle: '108°', ratio: '4:3' },
  Spiral: { stroke: '#712edd', width: 1.45, dash: '4 3', opacity: 0.78, angle: '144°', ratio: '8:5' },
  Mirror: { stroke: '#554668', width: 1.55, dash: '8 3 2 3', opacity: 0.84, angle: '180°', ratio: '3:2' },
}

const FACE_ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

export default function RadialMandala({
  showChords = true,
  onSeatSelect,
  inspectorHidden = false,
  onShowInspector,
}) {
  const {
    glyphs,
    selectedSeat,
    setSelectedSeat,
    selectedGlyph,
    groups,
    nodes,
    perspective,
    majorPlacements,
    chartAngles,
    houses,
    activeHighlight,
    soundingEnabled,
    setSoundingEnabled,
  } = useCodex()

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [hoveredInfo, setHoveredInfo] = useState(null)
  const [showNineSeams, setShowNineSeams] = useState(false)
  const [activeSoundingChord, setActiveSoundingChord] = useState(null)
  const [isArpeggiating, setIsArpeggiating] = useState(false)
  const [ripple, setRipple] = useState(null) // { x, y, color, key }
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 })
  const cancelArpeggioRef = useRef(null)

  const isHelio = perspective === 'heliocentric'

  const CX = 430
  const CY = 430

  const polar = (radius, degrees) => {
    const rad = (degrees * Math.PI) / 180
    return {
      x: CX + Math.cos(rad) * radius,
      y: CY + Math.sin(rad) * radius,
    }
  }

  const getSeatPos = (glyph) => {
    const group = glyph.groupIndex
    const within = (glyph.number - 1) % 9
    if (group < 10) {
      const row = Math.floor(within / 3)
      const col = within % 3
      return polar(238 + row * 37, -90 + group * 36 + (col - 1) * 7.2)
    }
    // Axial courts: Nadir (10) or Zenith (11)
    return polar(group === 10 ? 96 : 158, -90 + within * 40)
  }

  const nineSeams = useMemo(() => collectNineSeams(glyphs), [glyphs])

  const activeChords = useMemo(() => {
    if (!selectedGlyph) return []
    const fromPos = getSeatPos(selectedGlyph)
    const dests = chordDestinations(selectedGlyph, glyphs)
    return dests.map(({ chord, glyph }) => {
      const toPos = getSeatPos(glyph)
      return {
        chord,
        glyph,
        from: fromPos,
        to: toPos,
      }
    })
  }, [selectedGlyph, glyphs])

  const connectedSeatNumbers = useMemo(() => {
    if (!showChords) return new Set()
    return new Set(activeChords.map(c => c.glyph.number))
  }, [showChords, activeChords])

  // Cancel any active chord arpeggio on unmount or seat change
  useEffect(() => {
    return () => {
      if (cancelArpeggioRef.current) {
        cancelArpeggioRef.current()
        cancelArpeggioRef.current = null
      }
    }
  }, [selectedSeat, showChords])

  const triggerRipple = (pos, color = '#7a5514') => {
    setRipple({ x: pos.x, y: pos.y, color, key: Date.now() + Math.random() })
  }

  const ringGlyph = (glyph) => {
    if (!glyph) return
    const profile = seatAcousticProfile(glyph, groups)
    let counterpartHz = null
    if (glyph.seam) {
      const other = seamCounterpart(glyph, glyphs)
      if (other) counterpartHz = seatAcousticProfile(other, groups).seatHz
    }
    playSeatBell(profile, { isSeam: glyph.seam, counterpartHz })
    triggerRipple(getSeatPos(glyph), glyph.seam ? '#8a3d2b' : '#7a5514')
  }

  const toggleSounding = () => {
    const next = !soundingEnabled
    setSoundingEnabled(next)
    if (next && selectedGlyph) {
      ringGlyph(selectedGlyph)
    }
  }

  const handleToggleFiveChordArpeggio = () => {
    if (isArpeggiating) {
      if (cancelArpeggioRef.current) cancelArpeggioRef.current()
      cancelArpeggioRef.current = null
      setIsArpeggiating(false)
      setActiveSoundingChord(null)
      return
    }
    if (!selectedGlyph || activeChords.length === 0) return

    setSoundingEnabled(true)
    setIsArpeggiating(true)
    const profile = seatAcousticProfile(selectedGlyph, groups)
    triggerRipple(getSeatPos(selectedGlyph), '#7a5514')

    cancelArpeggioRef.current = playFiveChordArpeggio(profile.rootHz, {
      stepDelayMs: 480,
      onStep: (chordName) => {
        setActiveSoundingChord(chordName)
        const match = activeChords.find(c => c.chord.name === chordName)
        if (match) {
          const stroke = CHORD_STYLES[chordName]?.stroke || '#7a5514'
          triggerRipple(match.to, stroke)
        }
      },
      onComplete: () => {
        setIsArpeggiating(false)
        setActiveSoundingChord(null)
        cancelArpeggioRef.current = null
      },
    })
  }

  const handleStrikeSingleChord = (chordName) => {
    if (!selectedGlyph) return
    setSoundingEnabled(true)
    const profile = seatAcousticProfile(selectedGlyph, groups)
    playChordInterval(profile.rootHz, chordName)
    setActiveSoundingChord(chordName)
    const match = activeChords.find(c => c.chord.name === chordName)
    if (match) triggerRipple(match.to, CHORD_STYLES[chordName]?.stroke || '#7a5514')
    setTimeout(() => {
      setActiveSoundingChord(prev => (prev === chordName ? null : prev))
    }, 1100)
  }

  const clampPan = (x, y, currentZoom) => {
    const limit = 220 * Math.max(1, currentZoom)
    return {
      x: Math.max(-limit, Math.min(limit, x)),
      y: Math.max(-limit, Math.min(limit, y)),
    }
  }

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    }
    setIsDragging(true)
  }

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    if (Math.hypot(dx, dy) > 4) {
      dragRef.current.moved = true
    }
    setPan(clampPan(dragRef.current.originX + dx, dragRef.current.originY + dy, zoom))
  }

  const handlePointerUp = () => {
    dragRef.current.active = false
    setIsDragging(false)
  }

  const handleWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.14 : -0.14
    setZoom(z => {
      const next = Math.max(0.7, Math.min(2.4, Number((z + delta).toFixed(2))))
      setPan(p => clampPan(p.x, p.y, next))
      return next
    })
  }

  const adjustZoom = (delta) => {
    setZoom(z => {
      const next = Math.max(0.7, Math.min(2.4, Number((z + delta).toFixed(2))))
      setPan(p => clampPan(p.x, p.y, next))
      return next
    })
  }

  const resetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const handleSelectSeat = (glyph) => {
    if (dragRef.current.moved) return
    if (cancelArpeggioRef.current) {
      cancelArpeggioRef.current()
      cancelArpeggioRef.current = null
      setIsArpeggiating(false)
      setActiveSoundingChord(null)
    }
    setSelectedSeat(glyph.number)
    if (soundingEnabled) {
      ringGlyph(glyph)
    }
    if (onSeatSelect) onSeatSelect(glyph.number)
  }

  const hoveredSeatNumber = hoveredInfo?.type === 'seat' ? hoveredInfo.id : null
  const selectedProfile = useMemo(() => seatAcousticProfile(selectedGlyph, groups), [selectedGlyph, groups])

  // Determine which seams to draw: all 9 when Nine Seams overlay is active, or the active seat's seam pair if selected
  const visibleSeams = useMemo(() => {
    if (showNineSeams) return nineSeams
    if (selectedGlyph?.seam) {
      return nineSeams.filter(
        pair => pair.first.number === selectedGlyph.number || pair.second.number === selectedGlyph.number
      )
    }
    return []
  }, [showNineSeams, nineSeams, selectedGlyph])

  return (
    <div
      className="relative w-full h-[64vh] sm:h-[74vh] lg:h-[80vh] min-h-[480px] rounded-md border border-[var(--rule)] bg-white overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onWheel={handleWheel}
      style={{ touchAction: 'none' }}
    >
      {/* Top-Left Instrument Mode & Acoustic / Seam Controls */}
      <div
        className="absolute top-3.5 left-3.5 z-20 flex flex-wrap items-center gap-1.5 max-w-[70%]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-[var(--rule)] bg-[var(--paper)]/95 backdrop-blur-sm">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: isHelio ? '#554668' : '#7a5514' }}
          />
          <span className="text-[11px] font-mono text-[var(--ink)] tracking-tight">
            {isHelio ? 'Heliocentric · 10 Gates' : 'Geocentric · Whole-Sign'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowNineSeams(v => !v)}
          aria-pressed={showNineSeams}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-mono transition-colors cursor-pointer ${
            showNineSeams
              ? 'border-[#e7b5ab] bg-[var(--coral-soft)] text-[var(--coral)] font-semibold'
              : 'border-[var(--rule)] bg-white/95 text-[var(--quiet)] hover:border-[var(--coral)] hover:text-[var(--coral)]'
          }`}
          title="Illuminate the Nine Seams where repeated voices stitch across the wheel"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>9 Seams</span>
        </button>

        <button
          type="button"
          onClick={toggleSounding}
          aria-pressed={soundingEnabled}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-mono transition-colors cursor-pointer ${
            soundingEnabled
              ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold'
              : 'border-[var(--rule)] bg-white/95 text-[var(--quiet)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)]'
          }`}
          title="Toggle harmonic astrolabe sounding (sevenfold chamber frequencies & seam echoes)"
        >
          {soundingEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>{soundingEnabled ? `${selectedProfile.chamber} · ${selectedProfile.rootHz} Hz` : 'Sounding'}</span>
        </button>

        {showChords && activeChords.length > 0 && (
          <button
            type="button"
            onClick={handleToggleFiveChordArpeggio}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-mono transition-colors cursor-pointer ${
              isArpeggiating
                ? 'border-[var(--coral)] bg-[var(--coral)] text-white font-medium'
                : 'border-[var(--gold-ink)] bg-[var(--gold-ink)] text-white hover:bg-[var(--blue-hover)] font-medium'
            }`}
            title="Play the five decagonal chord ratios sequentially while illuminating each beam"
          >
            {isArpeggiating ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
            <span>{isArpeggiating ? (activeSoundingChord || 'Sounding…') : 'Sound 5 Chords'}</span>
          </button>
        )}
      </div>

      {/* Top-Right Zoom & Inspector Controls */}
      <div
        className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {inspectorHidden && onShowInspector && (
          <button
            type="button"
            onClick={onShowInspector}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[var(--rule)] bg-white hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] text-[11px] font-mono text-[var(--ink)] transition-colors cursor-pointer"
          >
            <PanelRightOpen className="w-3.5 h-3.5" />
            <span>Inspector</span>
          </button>
        )}

        <div className="flex items-center gap-0.5 p-1 rounded border border-[var(--rule)] bg-[var(--paper)]/95 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => adjustZoom(0.25)}
            className="p-1.5 rounded hover:bg-[var(--gold-soft)] text-[var(--quiet)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="px-1.5 text-[11px] font-mono text-[var(--quiet)] tabular-nums min-w-[38px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(-0.25)}
            className="p-1.5 rounded hover:bg-[var(--gold-soft)] text-[var(--quiet)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="p-1.5 rounded hover:bg-[var(--gold-soft)] text-[var(--quiet)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
            title="Reset perspective"
            aria-label="Reset view"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Engraved Archival Astrolabe SVG */}
      <svg
        viewBox="0 0 860 860"
        role="img"
        aria-label="108-seat Galactic Astrology Mandala"
        className={`w-full h-full max-w-[820px] max-h-[820px] ${
          isDragging ? '' : 'transition-transform duration-200 ease-out'
        }`}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Warm Archival Plate Ground */}
        <circle cx={CX} cy={CY} r="414" fill="#e7dfca" stroke="#c9c6be" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="408" fill="none" stroke="#e4e0d7" strokeWidth="0.6" />
        <circle cx={CX} cy={CY} r="368" fill="#ffffff" stroke="#c9c6be" strokeWidth="1" />
        <circle cx={CX} cy={CY} r="336" fill="none" stroke="#e4e0d7" strokeWidth="0.8" />
        <circle cx={CX} cy={CY} r="204" fill="#e7dfca" stroke="#b8c8ef" strokeWidth="1" strokeDasharray="3 3" />
        <circle cx={CX} cy={CY} r="127" fill="none" stroke="#d5cce6" strokeWidth="1" strokeDasharray="2 3" />

        {/* Subtle 10 Decagonal Face Sector Dividers & Roman Numerals */}
        {FACE_ROMANS.map((roman, idx) => {
          const boundaryAngle = -90 + idx * 36 - 18
          const p1 = polar(204, boundaryAngle)
          const p2 = polar(336, boundaryAngle)
          const labelPos = polar(350, -90 + idx * 36)
          const isSelectedFace = selectedGlyph?.groupIndex === idx
          return (
            <g key={`face-div-${roman}`}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#e3dfd6" strokeWidth="0.8" />
              <text
                x={labelPos.x}
                y={labelPos.y}
                fill={isSelectedFace ? '#7a5514' : '#595b68'}
                fontSize="11"
                fontFamily="'Spline Sans Mono', monospace"
                fontWeight={isSelectedFace ? '600' : '400'}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {roman}
              </text>
            </g>
          )
        })}

        {/* Axial Court Labels — centered in the open 6 o'clock gap between 70° and 110° seats */}
        <text
          x={CX}
          y={CY + 162}
          fill="#6c5985"
          fontSize="11"
          fontFamily="'Spline Sans Mono', monospace"
          letterSpacing="1.2"
          textAnchor="middle"
          dominantBaseline="central"
        >
          XII · ZENITH
        </text>
        <text
          x={CX}
          y={CY + 98}
          fill="#6c5985"
          fontSize="11"
          fontFamily="'Spline Sans Mono', monospace"
          letterSpacing="1.2"
          textAnchor="middle"
          dominantBaseline="central"
        >
          XI · NADIR
        </text>

        {/* 12 Zodiac Wheel Divisions & Degree Ticks */}
        {ZODIAC_SIGNS.map(({ sign, name, deg }) => {
          const tick1 = polar(368, -90 + deg)
          const tick2 = polar(414, -90 + deg)
          const decan1a = polar(368, -90 + deg + 10)
          const decan1b = polar(375, -90 + deg + 10)
          const decan2a = polar(368, -90 + deg + 20)
          const decan2b = polar(375, -90 + deg + 20)
          const labelPos = polar(391, -75 + deg)

          return (
            <g key={deg}>
              <line x1={tick1.x} y1={tick1.y} x2={tick2.x} y2={tick2.y} stroke="#c9c6be" strokeWidth="1" />
              <line x1={decan1a.x} y1={decan1a.y} x2={decan1b.x} y2={decan1b.y} stroke="#dad6cc" strokeWidth="0.7" />
              <line x1={decan2a.x} y1={decan2a.y} x2={decan2b.x} y2={decan2b.y} stroke="#dad6cc" strokeWidth="0.7" />
              <text
                x={labelPos.x}
                y={labelPos.y}
                fill="#343438"
                fontSize="14"
                fontFamily="'Apple Symbols', 'Segoe UI Symbol', 'Noto Sans Symbols 2', Georgia, serif"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {sign}
                <title>{name} ({deg}°)</title>
              </text>
            </g>
          )
        })}

        {/* Nine Seams Vermilion Silk Threading */}
        {visibleSeams.map((pair) => {
          const a = getSeatPos(pair.first)
          const b = getSeatPos(pair.second)
          const midX = (a.x + b.x) / 2
          const midY = (a.y + b.y) / 2
          const ctrlX = midX + (CX - midX) * 0.28
          const ctrlY = midY + (CY - midY) * 0.28
          const isPairActive =
            selectedSeat === pair.first.number ||
            selectedSeat === pair.second.number ||
            hoveredSeatNumber === pair.first.number ||
            hoveredSeatNumber === pair.second.number

          return (
            <g key={`seam-thread-${pair.id}`} pointerEvents="none">
              <path
                d={`M ${a.x} ${a.y} Q ${ctrlX} ${ctrlY} ${b.x} ${b.y}`}
                fill="none"
                stroke="#8a3d2b"
                strokeWidth={isPairActive ? 1.85 : 1.05}
                strokeDasharray={isPairActive ? 'none' : '3 3'}
                opacity={isPairActive ? 0.88 : 0.42}
              />
            </g>
          )
        })}

        {/* 10 Decagonal Lineage Nodes (Heliocentric) */}
        {isHelio && nodes.map((node) => {
          const inner = polar(368, -90 + node.angle)
          const outer = polar(408, -90 + node.angle)
          const dot = polar(386, -90 + node.angle)
          const label = polar(422, -90 + node.angle)
          const isNodeHighlighted = activeHighlight?.type === 'node' && activeHighlight?.id === node.index

          return (
            <g
              key={`node-${node.index}`}
              className="cursor-pointer"
              onMouseEnter={() =>
                setHoveredInfo({
                  type: 'node',
                  id: node.index,
                  title: `Node ${node.index} · ${node.gate}`,
                  sub: `${node.sign} ${node.angle % 30}° · Face ${node.face} (${node.lineage})`,
                })
              }
              onMouseLeave={() => setHoveredInfo(null)}
            >
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={isNodeHighlighted ? '#8a3d2b' : '#8f671e'}
                strokeWidth={isNodeHighlighted ? 2.2 : 1.15}
                strokeDasharray={isNodeHighlighted ? 'none' : '2 2'}
              />
              <circle
                cx={dot.x}
                cy={dot.y}
                r={isNodeHighlighted ? 5 : 3.2}
                fill={isNodeHighlighted ? '#8a3d2b' : '#8f671e'}
                stroke="#ffffff"
                strokeWidth="1"
              />
              <text
                x={label.x}
                y={label.y}
                fill={isNodeHighlighted ? '#8a3d2b' : '#8f671e'}
                fontSize="11"
                fontFamily="'Spline Sans Mono', monospace"
                fontWeight="600"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {node.index}
              </text>
            </g>
          )
        })}

        {/* Geocentric Whole-Sign Houses */}
        {!isHelio && houses && houses.map((house) => {
          const inner = polar(336, -90 + house.cusp)
          const outer = polar(368, -90 + house.cusp)
          const label = polar(352, -75 + house.cusp)
          return (
            <g key={`h-${house.house}`}>
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#c8bc9e" strokeWidth="0.9" />
              <text
                x={label.x}
                y={label.y}
                fill="#8f671e"
                fontSize="11"
                fontFamily="'Spline Sans Mono', monospace"
                fontWeight="500"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {house.house}
              </text>
            </g>
          )
        })}

        {/* Geocentric Angles (ASC, MC, DSC, IC) */}
        {!isHelio && chartAngles && Object.entries({
          ASC: chartAngles.ascendant,
          MC: chartAngles.midheaven,
          DSC: chartAngles.descendant,
          IC: chartAngles.imumCoeli,
        }).map(([label, lon]) => {
          if (lon == null) return null
          const inner = polar(360, -90 + lon)
          const outer = polar(412, -90 + lon)
          const pill = polar(416, -90 + lon)
          return (
            <g key={label}>
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#275878" strokeWidth="1.8" />
              <rect
                x={pill.x - 14}
                y={pill.y - 7.5}
                width="28"
                height="15"
                rx="3"
                fill="#ffffff"
                stroke="#275878"
                strokeWidth="1"
              />
              <text
                x={pill.x}
                y={pill.y}
                fill="#275878"
                fontSize="11"
                fontFamily="'Spline Sans Mono', monospace"
                fontWeight="600"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {label}
              </text>
            </g>
          )
        })}

        {/* Active Chords from Selected Seat */}
        {showChords && activeChords.map(({ chord, glyph, from, to }) => {
          const style = CHORD_STYLES[chord.name] || CHORD_STYLES.Step
          const isSpiral = chord.name === 'Spiral'
          const isThisSounding = activeSoundingChord === chord.name
          const isDimmed = activeSoundingChord && activeSoundingChord !== 'Root' && !isThisSounding
          const midX = (from.x + to.x) / 2
          const midY = (from.y + to.y) / 2
          const ctrlX = midX + (CX - midX) * 0.32
          const ctrlY = midY + (CY - midY) * 0.32

          return (
            <g key={`chord-${chord.name}-${glyph.number}`} pointerEvents="none">
              {isSpiral ? (
                <path
                  d={`M ${from.x} ${from.y} Q ${ctrlX} ${ctrlY} ${to.x} ${to.y}`}
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth={isThisSounding ? style.width + 1.4 : style.width}
                  strokeDasharray={isThisSounding ? 'none' : style.dash}
                  opacity={isDimmed ? 0.22 : isThisSounding ? 1 : style.opacity}
                />
              ) : (
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={style.stroke}
                  strokeWidth={isThisSounding ? style.width + 1.4 : style.width}
                  strokeDasharray={isThisSounding ? 'none' : style.dash}
                  opacity={isDimmed ? 0.22 : isThisSounding ? 1 : style.opacity}
                />
              )}
              {(chord.name === 'Vow' || isThisSounding) && (
                <circle
                  cx={to.x}
                  cy={to.y}
                  r={isThisSounding ? 10.5 : 8}
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth={isThisSounding ? 1.8 : 1.2}
                  opacity={isThisSounding ? 0.95 : 0.8}
                />
              )}
            </g>
          )
        })}

        {/* Acoustic Strike Ripple */}
        {ripple && (
          <circle
            key={ripple.key}
            cx={ripple.x}
            cy={ripple.y}
            r="14"
            fill="none"
            stroke={ripple.color}
            strokeWidth="1.4"
            className="mandala-ripple-ring"
            pointerEvents="none"
          />
        )}

        {/* Major Planetary Bodies */}
        {majorPlacements.map((placement) => {
          const pt = polar(368, -90 + placement.longitude)
          const isPrimary = placement.command === '399' || placement.command === '10'
          const isHighlighted = activeHighlight?.type === 'planet' && activeHighlight?.id === placement.command

          return (
            <g
              key={placement.command}
              className="cursor-pointer"
              onMouseEnter={() =>
                setHoveredInfo({
                  type: 'planet',
                  id: placement.command,
                  title: `${placement.symbol || '✦'} ${placement.name}`,
                  sub: zodiacLabel(placement.longitude),
                })
              }
              onMouseLeave={() => setHoveredInfo(null)}
            >
              {isHighlighted && (
                <circle cx={pt.x} cy={pt.y} r="13.5" fill="none" stroke="#8a3d2b" strokeWidth="1.5" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r="9.5"
                fill={isPrimary ? '#7a5514' : '#20201d'}
                stroke="#ffffff"
                strokeWidth="1.8"
              />
              <text
                x={pt.x}
                y={pt.y}
                fill="#e7dfca"
                fontSize="11"
                textAnchor="middle"
                dominantBaseline="central"
                pointerEvents="none"
              >
                {placement.symbol || '·'}
              </text>
            </g>
          )
        })}

        {/* The 108 Glyph Seats — zero scale-origin jump */}
        {glyphs.map((glyph) => {
          const pos = getSeatPos(glyph)
          const isSelected = selectedSeat === glyph.number
          const isHighlighted = activeHighlight?.type === 'seat' && activeHighlight?.id === glyph.number
          const isHovered = hoveredSeatNumber === glyph.number
          const isChordTarget = connectedSeatNumbers.has(glyph.number)
          const color = FACE_COLORS[glyph.groupIndex] || '#456d63'
          const faceMeta = groups[glyph.groupIndex]

          return (
            <g
              key={glyph.number}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation()
                handleSelectSeat(glyph)
              }}
              onMouseEnter={() =>
                setHoveredInfo({
                  type: 'seat',
                  id: glyph.number,
                  title: `Seat ${String(glyph.number).padStart(3, '0')} · ${glyph.name}`,
                  sub: `${faceMeta?.name || 'Axial court'}${glyph.seam ? ' · Seam Voice' : ''}`,
                })
              }
              onMouseLeave={() => setHoveredInfo(null)}
            >
              {/* Invisible generous hit target */}
              <circle cx={pos.x} cy={pos.y} r="11.5" fill="transparent" />

              {/* Selected or Active Highlight Reticle */}
              {(isSelected || isHighlighted) && (
                <g pointerEvents="none">
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isSelected ? 13.5 : 11.5}
                    fill={isSelected ? 'rgba(0, 55, 176, 0.08)' : 'rgba(181, 29, 4, 0.08)'}
                    stroke={isSelected ? '#7a5514' : '#8a3d2b'}
                    strokeWidth="1.4"
                  />
                  {isSelected && (
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r="17"
                      fill="none"
                      stroke="#7a5514"
                      strokeWidth="0.7"
                      strokeDasharray="2 2.5"
                      opacity="0.65"
                    />
                  )}
                </g>
              )}

              {/* Crisp Hover Ring */}
              {isHovered && !isSelected && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="10.5"
                  fill="rgba(0, 55, 176, 0.07)"
                  stroke="#7a5514"
                  strokeWidth="1.2"
                  pointerEvents="none"
                />
              )}

              {/* Seam Indicator Ring */}
              {glyph.seam && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="8.5"
                  fill="none"
                  stroke="#8a3d2b"
                  strokeWidth={showNineSeams ? 1.25 : 1}
                  strokeDasharray="2 2"
                  pointerEvents="none"
                />
              )}

              {/* Seat Node Circle */}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isSelected ? 6.2 : isHovered ? 5.8 : isChordTarget ? 5.2 : 4.3}
                fill={isSelected ? '#7a5514' : color}
                stroke="#ffffff"
                strokeWidth={isSelected || isHovered ? 1.8 : 1.3}
                className="mandala-seat-node"
                pointerEvents="none"
              />
            </g>
          )
        })}

        {/* Printed-Folio Center Sanctuary Seal */}
        <g pointerEvents="none">
          <circle cx={CX} cy={CY} r="31" fill="#ffffff" stroke="#c9c6be" strokeWidth="1.2" />
          <circle cx={CX} cy={CY} r="25" fill="#e7dfca" stroke="#7a5514" strokeWidth="0.8" strokeOpacity="0.45" />
          <text
            x={CX}
            y={CY}
            fill="#7a5514"
            fontFamily="Georgia, serif"
            fontSize="18"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {isHelio ? '☉' : '⊕'}
          </text>
        </g>
      </svg>

      {/* Bottom-Left Live Hover / Selection Telemetry */}
      <div className="absolute bottom-3.5 left-3.5 z-20 pointer-events-none max-w-[55%]">
        {hoveredInfo ? (
          <div className="px-3 py-1.5 rounded border border-[var(--gold-ink)]/40 bg-white/95 backdrop-blur-sm shadow-xs">
            <div className="text-[11px] font-mono font-semibold text-[var(--ink)] truncate">
              {hoveredInfo.title}
            </div>
            <div className="text-[11px] font-mono text-[var(--quiet)] truncate">
              {hoveredInfo.sub}
            </div>
          </div>
        ) : selectedGlyph ? (
          <div className="px-3 py-1.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)]/90 backdrop-blur-sm">
            <div className="text-[11px] font-mono text-[var(--quiet)] truncate">
              Selected: <span className="text-[var(--ink)] font-medium">#{String(selectedGlyph.number).padStart(3, '0')} {selectedGlyph.name}</span>
              {showNineSeams ? ' · 9 Seams visible' : ' · Drag to pan'}
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom-Right Interactive Chord Legend (in Chords mode) */}
      {showChords && (
        <div
          className="hidden sm:flex absolute bottom-3.5 right-3.5 z-20 items-center gap-1 p-1 rounded border border-[var(--rule)] bg-white/95 backdrop-blur-sm text-[11px] font-mono"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {Object.entries(CHORD_STYLES).map(([name, style]) => {
            const isActive = activeSoundingChord === name
            return (
              <button
                key={name}
                type="button"
                onClick={() => handleStrikeSingleChord(name)}
                title={`Sound ${name} (${style.angle} · ${style.ratio})`}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold'
                    : 'text-[var(--quiet)] hover:bg-[var(--paper)] hover:text-[var(--ink)]'
                }`}
              >
                <span
                  className="inline-block w-3 h-0.5 rounded-full"
                  style={{ backgroundColor: style.stroke }}
                />
                <span className="text-[var(--ink)]">{name}</span>
                <span className="text-[#595b68]">{style.angle}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
