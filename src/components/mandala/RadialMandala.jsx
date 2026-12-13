import React, { useState, useRef, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { chordDestinations } from '../../codex'
import { zodiacLabel } from '../../sky'
import { ZoomIn, ZoomOut, RotateCcw, Info } from 'lucide-react'

const ZODIAC_SIGNS = [
  { sign: '♈', name: 'Aries', deg: 0 },
  { sign: '♉', name: 'Taurus', deg: 30 },
  { sign: '♊', name: 'Gemini', deg: 60 },
  { sign: '♋', name: 'Cancer', deg: 90 },
  { sign: '♌', name: 'Leo', deg: 120 },
  { sign: '♍', name: 'Virgo', deg: 150 },
  { sign: '♎', name: 'Libra', deg: 180 },
  { sign: '♏', name: 'Scorpio', deg: 210 },
  { sign: '♐', name: 'Sagittarius', deg: 240 },
  { sign: '♑', name: 'Capricorn', deg: 270 },
  { sign: '♒', name: 'Aquarius', deg: 300 },
  { sign: '♓', name: 'Pisces', deg: 330 },
]

const FACE_COLORS = [
  '#748c83', '#7893a3', '#9a7892', '#a45743', '#c29854',
  '#667d9b', '#705b73', '#73958d', '#a76c76', '#8e8b59',
  '#514761', '#b38f52',
]

export default function RadialMandala({ showChords = true }) {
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
    angleConfidence,
    houses,
    activeHighlight,
  } = useCodex()

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0 })

  const isHelio = perspective === 'heliocentric'

  // Center coordinate
  const CX = 430
  const CY = 430

  const polar = (radius, degrees) => {
    const rad = (degrees * Math.PI) / 180
    return {
      x: CX + Math.cos(rad) * radius,
      y: CY + Math.sin(rad) * radius,
    }
  }

  // Calculate 108 seat positions
  const getSeatPos = (glyph) => {
    const group = glyph.groupIndex
    const within = (glyph.number - 1) % 9
    if (group < 10) {
      const row = Math.floor(within / 3)
      const col = within % 3
      return polar(250 + row * 38, -90 + group * 36 + (col - 1) * 6.5)
    }
    // Axial courts: Nadir (10) or Zenith (11)
    return polar(group === 10 ? 105 : 170, -90 + within * 40)
  }

  // Active chords from selected seat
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

  // Mouse pan handlers
  const handleMouseDown = (e) => {
    if (e.button !== 0) return
    setIsDragging(true)
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y }
  }

  const handleMouseMove = (e) => {
    if (!isDragging) return
    setPan({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y,
    })
  }

  const handleMouseUp = () => setIsDragging(false)

  const resetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  return (
    <div
      className="relative w-full h-[65vh] sm:h-[75vh] lg:h-[82vh] rounded-3xl border border-white/[0.08] bg-[#07090f]/70 backdrop-blur-md overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Zoom / Pan Controls Overlay */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5 p-1 rounded-full border border-white/[0.1] bg-[#0c0f17]/80 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setZoom(z => Math.min(z + 0.25, 2.5))}
          className="p-1.5 rounded-full hover:bg-white/[0.08] text-[#8f897d] hover:text-[#f1ede2] transition"
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(z => Math.max(z - 0.25, 0.6))}
          className="p-1.5 rounded-full hover:bg-white/[0.08] text-[#8f897d] hover:text-[#f1ede2] transition"
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={resetView}
          className="p-1.5 rounded-full hover:bg-white/[0.08] text-[#8f897d] hover:text-[#f1ede2] transition"
          title="Reset perspective"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mode / Legend Badge */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/[0.08] bg-[#0c0f17]/75 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-gold-vow shadow-[0_0_8px_rgba(212,175,55,0.8)]" />
          <span className="text-xs font-mono text-[#f1ede2]">
            {isHelio ? '10 Decagonal Lineage Gates' : 'Geocentric Whole-Sign Mandala'}
          </span>
        </div>
      </div>

      {/* SVG Canvas */}
      <svg
        viewBox="0 0 860 860"
        className="w-full h-full max-w-[860px] max-h-[860px] transition-transform duration-75"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        <defs>
          <filter id="gold-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <filter id="beacon-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Outer Background Rings */}
        <circle cx={CX} cy={CY} r="410" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
        <circle cx={CX} cy={CY} r="370" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <circle cx={CX} cy={CY} r="215" fill="none" stroke="rgba(212,175,55,0.12)" strokeWidth="1" strokeDasharray="3 3" />
        <circle cx={CX} cy={CY} r="135" fill="none" stroke="rgba(112,91,115,0.18)" strokeWidth="1" />

        {/* 12 Zodiac Wheel Rings */}
        {ZODIAC_SIGNS.map(({ sign, deg }) => {
          const tick1 = polar(370, -90 + deg)
          const tick2 = polar(388, -90 + deg)
          const labelPos = polar(398, -75 + deg)
          return (
            <g key={deg} className="zodiac-segment">
              <line
                x1={tick1.x}
                y1={tick1.y}
                x2={tick2.x}
                y2={tick2.y}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="1"
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                fill="rgba(255,255,255,0.4)"
                fontSize="12"
                fontFamily="system-ui"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {sign}
              </text>
            </g>
          )
        })}

        {/* 10 Decagonal Golden Lineage Nodes (Heliocentric Solar Alignment) */}
        {isHelio && nodes.map((node) => {
          const inner = polar(370, -90 + node.angle)
          const outer = polar(405, -90 + node.angle)
          const dot = polar(388, -90 + node.angle)
          const label = polar(422, -90 + node.angle)
          const isNodeHighlighted = activeHighlight?.type === 'node' && activeHighlight?.id === node.index

          return (
            <g key={`node-${node.index}`} className="group cursor-pointer">
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={isNodeHighlighted ? '#f5d77f' : 'rgba(212,175,55,0.7)'}
                strokeWidth={isNodeHighlighted ? 2.5 : 1.2}
                strokeDasharray={isNodeHighlighted ? 'none' : '2 3'}
              />
              <circle
                cx={dot.x}
                cy={dot.y}
                r={isNodeHighlighted ? 5 : 3}
                fill={isNodeHighlighted ? '#f5d77f' : '#d4af37'}
                filter={isNodeHighlighted ? 'url(#beacon-glow)' : 'none'}
              />
              <text
                x={label.x}
                y={label.y}
                fill={isNodeHighlighted ? '#f5d77f' : '#d4af37'}
                fontSize="9"
                fontFamily="monospace"
                fontWeight="600"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {node.index}
              </text>
              <title>
                Node {node.index} ({node.gate}) · {node.sign} {node.angle % 30}° · Face {node.face} ({node.lineage})
              </title>
            </g>
          )
        })}

        {/* Geocentric Angles (ASC, MC, DSC, IC) and Houses */}
        {!isHelio && chartAngles && Object.entries({
          ASC: chartAngles.ascendant,
          MC: chartAngles.midheaven,
          DSC: chartAngles.descendant,
          IC: chartAngles.imumCoeli,
        }).map(([label, lon]) => {
          if (lon == null) return null
          const inner = polar(370, -90 + lon)
          const outer = polar(405, -90 + lon)
          return (
            <g key={label} className="angle-axis">
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke="#7696a8"
                strokeWidth="2"
              />
              <text
                x={outer.x}
                y={outer.y}
                fill="#7696a8"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {label}
              </text>
            </g>
          )
        })}

        {!isHelio && houses && houses.map((house) => {
          const inner = polar(342, -90 + house.cusp)
          const outer = polar(370, -90 + house.cusp)
          const label = polar(356, -75 + house.cusp)
          return (
            <g key={`h-${house.house}`}>
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="rgba(212,175,55,0.25)" strokeWidth="0.8" />
              <text x={label.x} y={label.y} fill="rgba(212,175,55,0.45)" fontSize="9" fontFamily="monospace" textAnchor="middle" dominantBaseline="central">
                {house.house}
              </text>
            </g>
          )
        })}

        {/* Major Planetary Bodies */}
        {majorPlacements.map((placement) => {
          const pt = polar(370, -90 + placement.longitude)
          const isEarth = placement.command === '399'
          const isHighlighted = activeHighlight?.type === 'planet' && activeHighlight?.id === placement.command

          return (
            <g key={placement.command} className="planet-group cursor-pointer">
              {isHighlighted && (
                <circle cx={pt.x} cy={pt.y} r="14" fill="rgba(212,175,55,0.3)" filter="url(#beacon-glow)" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r="8"
                fill={isEarth ? '#3f7b8c' : '#141a24'}
                stroke={isHighlighted ? '#f5d77f' : '#d4af37'}
                strokeWidth="1.2"
              />
              <text
                x={pt.x}
                y={pt.y + 3.5}
                fill="#f1ede2"
                fontSize="11"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {placement.symbol || '·'}
              </text>
              <title>{placement.name} · {zodiacLabel(placement.longitude)}</title>
            </g>
          )
        })}

        {/* Active Chords from Selected Seat */}
        {showChords && activeChords.map(({ chord, glyph, from, to }) => {
          const chordStroke =
            chord.name === 'Vow' ? '#b51d04' :
            chord.name === 'Mirror' ? '#5800c0' :
            chord.name === 'Spiral' ? '#712edd' :
            chord.name === 'Gift' ? '#1d4ed8' : '#0037b0'

          return (
            <g key={`chord-${chord.name}-${glyph.number}`}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={chordStroke}
                strokeWidth={chord.name === 'Vow' ? 2 : 1.2}
                strokeDasharray={chord.name === 'Spiral' ? '4 3' : 'none'}
                opacity={chord.name === 'Vow' ? 0.9 : 0.65}
                filter={chord.name === 'Vow' ? 'url(#gold-glow)' : 'none'}
              />
            </g>
          )
        })}

        {/* The 108 Glyph Seats */}
        {glyphs.map((glyph) => {
          const pos = getSeatPos(glyph)
          const isSelected = selectedSeat === glyph.number
          const isHighlighted = activeHighlight?.type === 'seat' && activeHighlight?.id === glyph.number
          const color = FACE_COLORS[glyph.groupIndex] || '#d4af37'

          return (
            <g
              key={glyph.number}
              onClick={(e) => {
                e.stopPropagation()
                setSelectedSeat(glyph.number)
              }}
              className="cursor-pointer group"
            >
              {/* Highlight Halo */}
              {(isSelected || isHighlighted) && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 16 : 13}
                  fill="none"
                  stroke="#d4af37"
                  strokeWidth="1.5"
                  filter="url(#beacon-glow)"
                  className="animate-pulse"
                />
              )}

              {/* Seam indicator ring */}
              {glyph.seam && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="9"
                  fill="none"
                  stroke="#c07080"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              )}

              {/* Seat Node circle */}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isSelected ? 6.5 : 4.5}
                fill={isSelected ? '#d4af37' : color}
                stroke="#060709"
                strokeWidth="1.2"
                className="transition-all duration-200 group-hover:scale-125"
              />

              <title>
                Seat {String(glyph.number).padStart(3, '0')} · {glyph.name}
                {glyph.seam ? ' (Seam Voice)' : ''}
              </title>
            </g>
          )
        })}

        {/* Center Sanctuary Seal */}
        <circle cx={CX} cy={CY} r="32" fill="#0c1018" stroke="rgba(212,175,55,0.4)" strokeWidth="1" />
        <text
          x={CX}
          y={CY}
          fill="#d4af37"
          fontFamily="serif"
          fontSize="15"
          fontWeight="300"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {isHelio ? '☉' : '⊕'}
        </text>
      </svg>
    </div>
  )
}
