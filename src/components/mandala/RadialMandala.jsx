import React, { useState, useRef, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { chordDestinations } from '../../codex'
import { zodiacLabel } from '../../sky'
import { ZoomIn, ZoomOut, RotateCcw, PanelRightOpen } from 'lucide-react'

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
  Step: { stroke: '#0037b0', width: 1.15, dash: 'none', opacity: 0.7, angle: '36°' },
  Gift: { stroke: '#1d4ed8', width: 1.45, dash: '6 3', opacity: 0.78, angle: '72°' },
  Vow: { stroke: '#b51d04', width: 2.2, dash: 'none', opacity: 0.94, angle: '108°' },
  Spiral: { stroke: '#712edd', width: 1.4, dash: '4 3', opacity: 0.78, angle: '144°' },
  Mirror: { stroke: '#5800c0', width: 1.5, dash: '8 3 2 3', opacity: 0.82, angle: '180°' },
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
  } = useCodex()

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [hoveredInfo, setHoveredInfo] = useState(null)
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 })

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

  const handleSelectSeat = (seatNumber) => {
    if (dragRef.current.moved) return
    setSelectedSeat(seatNumber)
    if (onSeatSelect) onSeatSelect(seatNumber)
  }

  const hoveredSeatNumber = hoveredInfo?.type === 'seat' ? hoveredInfo.id : null

  return (
    <div
      className="relative w-full h-[64vh] sm:h-[74vh] lg:h-[80vh] min-h-[480px] rounded-md border border-[#c9c6be] bg-white overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onWheel={handleWheel}
      style={{ touchAction: 'none' }}
    >
      {/* Top-Left Mode Badge */}
      <div className="absolute top-3.5 left-3.5 z-20 pointer-events-none flex items-center gap-2">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4]/95 backdrop-blur-sm">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: isHelio ? '#5800c0' : '#0037b0' }}
          />
          <span className="text-[11px] font-mono text-[#141413] tracking-tight">
            {isHelio ? 'Heliocentric · 10 Decagonal Gates' : 'Geocentric · Whole-Sign Mandala'}
          </span>
        </div>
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#c9c6be] bg-white hover:border-[#0037b0] hover:text-[#0037b0] text-[11px] font-mono text-[#141413] transition-colors cursor-pointer"
          >
            <PanelRightOpen className="w-3.5 h-3.5" />
            <span>Inspector</span>
          </button>
        )}

        <div className="flex items-center gap-0.5 p-1 rounded border border-[#c9c6be] bg-[#faf8f4]/95 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => adjustZoom(0.25)}
            className="p-1.5 rounded hover:bg-[#e9eefb] text-[#5e606e] hover:text-[#0037b0] transition-colors cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="px-1.5 text-[10px] font-mono text-[#5e606e] tabular-nums min-w-[38px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(-0.25)}
            className="p-1.5 rounded hover:bg-[#e9eefb] text-[#5e606e] hover:text-[#0037b0] transition-colors cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="p-1.5 rounded hover:bg-[#e9eefb] text-[#5e606e] hover:text-[#0037b0] transition-colors cursor-pointer"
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
        <circle cx={CX} cy={CY} r="414" fill="#faf8f4" stroke="#c9c6be" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="408" fill="none" stroke="#e4e0d7" strokeWidth="0.6" />
        <circle cx={CX} cy={CY} r="368" fill="#ffffff" stroke="#c9c6be" strokeWidth="1" />
        <circle cx={CX} cy={CY} r="336" fill="none" stroke="#e4e0d7" strokeWidth="0.8" />
        <circle cx={CX} cy={CY} r="204" fill="#faf8f4" stroke="#b8c8ef" strokeWidth="1" strokeDasharray="3 3" />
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
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#e3dfd6"
                strokeWidth="0.8"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                fill={isSelectedFace ? '#0037b0' : '#8b8d99'}
                fontSize="9.5"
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
          fontSize="7.5"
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
          fontSize="7.5"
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
                stroke={isNodeHighlighted ? '#b51d04' : '#8f671e'}
                strokeWidth={isNodeHighlighted ? 2.2 : 1.15}
                strokeDasharray={isNodeHighlighted ? 'none' : '2 2'}
              />
              <circle
                cx={dot.x}
                cy={dot.y}
                r={isNodeHighlighted ? 5 : 3.2}
                fill={isNodeHighlighted ? '#b51d04' : '#8f671e'}
                stroke="#ffffff"
                strokeWidth="1"
              />
              <text
                x={label.x}
                y={label.y}
                fill={isNodeHighlighted ? '#b51d04' : '#8f671e'}
                fontSize="9.5"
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
                fontSize="8.5"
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
                fontSize="8.5"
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
                  strokeWidth={style.width}
                  strokeDasharray={style.dash}
                  opacity={style.opacity}
                />
              ) : (
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={style.stroke}
                  strokeWidth={style.width}
                  strokeDasharray={style.dash}
                  opacity={style.opacity}
                />
              )}
              {chord.name === 'Vow' && (
                <circle
                  cx={to.x}
                  cy={to.y}
                  r="8"
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth="1.2"
                  opacity="0.8"
                />
              )}
            </g>
          )
        })}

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
                <circle cx={pt.x} cy={pt.y} r="13.5" fill="none" stroke="#b51d04" strokeWidth="1.5" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r="9.5"
                fill={isPrimary ? '#0037b0' : '#141413'}
                stroke="#ffffff"
                strokeWidth="1.8"
              />
              <text
                x={pt.x}
                y={pt.y}
                fill="#faf8f4"
                fontSize="10.5"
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
                handleSelectSeat(glyph.number)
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
              {/* Invisible generous hit target for effortless clicking */}
              <circle cx={pos.x} cy={pos.y} r="11.5" fill="transparent" />

              {/* Selected or Active Highlight Reticle */}
              {(isSelected || isHighlighted) && (
                <g pointerEvents="none">
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isSelected ? 13.5 : 11.5}
                    fill={isSelected ? 'rgba(0, 55, 176, 0.08)' : 'rgba(181, 29, 4, 0.08)'}
                    stroke={isSelected ? '#0037b0' : '#b51d04'}
                    strokeWidth="1.4"
                  />
                  {isSelected && (
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r="17"
                      fill="none"
                      stroke="#0037b0"
                      strokeWidth="0.7"
                      strokeDasharray="2 2.5"
                      opacity="0.65"
                    />
                  )}
                </g>
              )}

              {/* Crisp Hover Ring (centered at pos.x, pos.y — zero jump!) */}
              {isHovered && !isSelected && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="10.5"
                  fill="rgba(0, 55, 176, 0.07)"
                  stroke="#0037b0"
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
                  stroke="#b51d04"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                  pointerEvents="none"
                />
              )}

              {/* Seat Node Circle */}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isSelected ? 6.2 : isHovered ? 5.8 : isChordTarget ? 5.2 : 4.3}
                fill={isSelected ? '#0037b0' : color}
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
          <circle cx={CX} cy={CY} r="25" fill="#faf8f4" stroke="#0037b0" strokeWidth="0.8" strokeOpacity="0.45" />
          <text
            x={CX}
            y={CY}
            fill="#0037b0"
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
      <div className="absolute bottom-3.5 left-3.5 z-20 pointer-events-none max-w-[60%]">
        {hoveredInfo ? (
          <div className="px-3 py-1.5 rounded border border-[#0037b0]/40 bg-white/95 backdrop-blur-sm shadow-xs">
            <div className="text-[11px] font-mono font-semibold text-[#141413] truncate">
              {hoveredInfo.title}
            </div>
            <div className="text-[10px] font-mono text-[#5e606e] truncate">
              {hoveredInfo.sub}
            </div>
          </div>
        ) : selectedGlyph ? (
          <div className="px-3 py-1.5 rounded border border-[#dfdcd4] bg-[#faf8f4]/90 backdrop-blur-sm">
            <div className="text-[10.5px] font-mono text-[#5e606e] truncate">
              Selected: <span className="text-[#141413] font-medium">#{String(selectedGlyph.number).padStart(3, '0')} {selectedGlyph.name}</span> · Drag to pan
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom-Right Chord Legend (when in Chords mode) */}
      {showChords && (
        <div
          className="hidden sm:flex absolute bottom-3.5 right-3.5 z-20 items-center gap-2.5 px-3 py-1.5 rounded border border-[#c9c6be] bg-white/95 backdrop-blur-sm text-[10px] font-mono text-[#5e606e]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {Object.entries(CHORD_STYLES).map(([name, style]) => (
            <span key={name} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3.5 h-0.5 rounded-full"
                style={{ backgroundColor: style.stroke }}
              />
              <span className="text-[#141413]">{name}</span>
              <span className="text-[#8b8d99]">{style.angle}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
