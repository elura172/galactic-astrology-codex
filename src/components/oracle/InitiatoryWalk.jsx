import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { GATES } from '../../gates'
import { zodiacLabel } from '../../sky'
import { CHAMBER_MAP, playGateWalkTone } from '../../sound-field'
import {
  Play,
  Square,
  Volume2,
  VolumeX,
  ArrowLeftRight,
  ArrowUpRight,
  Compass,
  Sparkles,
} from 'lucide-react'

export default function InitiatoryWalk({ compact = false }) {
  const {
    readingData,
    skyMode,
    perspective,
    birthParams,
    setSelectedSeat,
    setActiveTab,
    setActiveHighlight,
    soundingEnabled,
    setSoundingEnabled,
  } = useCodex()

  // Use measured reading walk when available; otherwise show canonical 10-gate architecture
  const walkSteps = useMemo(() => {
    if (readingData?.walk?.steps?.length === 10) {
      return readingData.walk.steps
    }
    return GATES.map((gate, idx) => ({
      ...gate,
      contacts: [],
      silent: true,
      crossesCourse: idx > 0 && gate.course !== GATES[idx - 1].course,
    }))
  }, [readingData])

  const hasMeasuredSky = Boolean(readingData?.walk?.steps?.length === 10)
  const speakingCount = useMemo(() => walkSteps.filter(s => !s.silent).length, [walkSteps])
  const silentCount = 10 - speakingCount
  const courseCrossings = useMemo(() => walkSteps.filter(s => s.crossesCourse).length, [walkSteps])
  const opensAt = useMemo(() => walkSteps.find(s => !s.silent) || walkSteps[0], [walkSteps])

  const [activeGateNum, setActiveGateNum] = useState(1)
  const [hoveredGateNum, setHoveredGateNum] = useState(null)
  const [isWalking, setIsWalking] = useState(false)
  const walkTimerRef = useRef(null)
  const mobileGateRefs = useRef({})

  // Default selection to where the sky first speaks when a chart loads
  useEffect(() => {
    if (hasMeasuredSky && opensAt?.gate) {
      setActiveGateNum(opensAt.gate)
    }
  }, [hasMeasuredSky, opensAt?.gate])

  useEffect(() => {
    return () => {
      if (walkTimerRef.current) clearInterval(walkTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isWalking) return
    const el = mobileGateRefs.current[activeGateNum]
    if (el && typeof el.scrollIntoView === 'function' && el.offsetParent !== null) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
    }
  }, [isWalking, activeGateNum])

  const stopWalk = () => {
    if (walkTimerRef.current) {
      clearInterval(walkTimerRef.current)
      walkTimerRef.current = null
    }
    setIsWalking(false)
  }

  const startWalk = () => {
    if (isWalking) {
      stopWalk()
      return
    }
    setIsWalking(true)
    let idx = 0
    const first = walkSteps[0]
    setActiveGateNum(first.gate)
    if (soundingEnabled) playGateWalkTone(first)

    walkTimerRef.current = setInterval(() => {
      idx += 1
      if (idx >= walkSteps.length) {
        stopWalk()
        return
      }
      const step = walkSteps[idx]
      setActiveGateNum(step.gate)
      if (soundingEnabled) playGateWalkTone(step)
    }, 1350)
  }

  const handleSelectGate = (step) => {
    stopWalk()
    setActiveGateNum(step.gate)
    if (soundingEnabled) playGateWalkTone(step)
  }

  const selectedGate = walkSteps.find(s => s.gate === activeGateNum) || walkSteps[0]
  const focusedGateNum = hoveredGateNum ?? activeGateNum
  const focusedGate = walkSteps.find(s => s.gate === focusedGateNum) || selectedGate
  const mirrorGate = walkSteps.find(s => s.gate === focusedGate?.mirror) || null
  const chamberInfo = CHAMBER_MAP[selectedGate?.lineage] || CHAMBER_MAP.Vega

  // SVG Layout geometry for 10 gates across Upper / Lower courses
  const W = 980
  const H = 292
  const UPPER_Y = 98
  const MID_Y = 146
  const LOWER_Y = 194
  const PAD_X = 74
  const STEP_X = (W - PAD_X * 2) / 9

  const coords = useMemo(
    () =>
      walkSteps.map((step, i) => ({
        step,
        x: PAD_X + i * STEP_X,
        y: step.course === 'upper' ? UPPER_Y : LOWER_Y,
      })),
    [walkSteps]
  )

  // Smooth cubic bezier path through all 10 gates
  const ribbonPath = useMemo(() => {
    if (!coords.length) return ''
    return coords.reduce((acc, pt, idx) => {
      if (idx === 0) return `M ${pt.x} ${pt.y}`
      const prev = coords[idx - 1]
      const cx = (prev.x + pt.x) / 2
      return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`
    }, '')
  }, [coords])

  const mirrorArcPath = useMemo(() => {
    if (!focusedGate || !mirrorGate) return null
    const a = coords.find(c => c.step.gate === focusedGate.gate)
    const b = coords.find(c => c.step.gate === mirrorGate.gate)
    if (!a || !b) return null
    const midX = (a.x + b.x) / 2
    const bendY = a.y === b.y ? (a.y === UPPER_Y ? 28 : H - 28) : MID_Y - 38
    return `M ${a.x} ${a.y} Q ${midX} ${bendY} ${b.x} ${b.y}`
  }, [focusedGate, mirrorGate, coords])

  const jumpToSeat = (seatNumber, tab = 'mandala') => {
    setSelectedSeat(seatNumber)
    setActiveHighlight({ type: 'seat', id: seatNumber })
    setActiveTab(tab)
  }

  return (
    <section
      aria-label="Ten-Gate Initiatory Walk"
      className={compact ? 'space-y-4' : 'max-w-6xl mx-auto space-y-5'}
    >
      {/* Header Plate */}
      <div className="rounded-md border border-[#c9c6be] bg-white p-5 sm:p-6 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#dfdcd4]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
                Ten-Gate Initiatory Walk
              </span>
              <span className="text-[11px] font-mono text-[#5e606e]">
                27° Sagittarius Anchor · {courseCrossings} Course Crossings
              </span>
              {hasMeasuredSky ? (
                <span className="text-[10.5px] font-mono px-2 py-0.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#141413]">
                  {speakingCount} Speaking · {silentCount} Measured Silence
                </span>
              ) : (
                <span className="text-[10.5px] font-mono px-2 py-0.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]">
                  Canonical Architecture · Cast sky to measure occupancy
                </span>
              )}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#141413] mt-2">
              The Spiral Breathing Between Root and Crown
            </h2>
            <p className="text-xs sm:text-sm font-sans text-[#5e606e] mt-1 max-w-2xl">
              {hasMeasuredSky
                ? `${skyMode === 'live' ? 'Live sky' : (birthParams.city || 'Natal chart')} (${perspective === 'heliocentric' ? 'Solar' : 'Earth'} frame). ${
                    speakingCount > 0
                      ? `The walk opens at Gate ${opensAt.gate} (${opensAt.name}).`
                      : 'All ten gates rest in measured silence for this instant.'
                  }`
                : 'Ten gates spaced 36° apart from the Galactic Center. Silence is a finding, not missing data.'}
            </p>
          </div>

          {/* Walk Playback & Sound Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundingEnabled(v => !v)}
              aria-pressed={soundingEnabled}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded border text-xs font-mono transition-colors cursor-pointer ${
                soundingEnabled
                  ? 'border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold'
                  : 'border-[#c9c6be] bg-[#faf8f4] text-[#5e606e] hover:border-[#0037b0] hover:text-[#0037b0]'
              }`}
              title="Toggle harmonic tones during the gate walk"
            >
              {soundingEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundingEnabled ? 'Sounding On' : 'Silent Walk'}</span>
            </button>

            <button
              type="button"
              onClick={startWalk}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded border text-xs font-mono font-medium transition-colors cursor-pointer ${
                isWalking
                  ? 'border-[#b51d04] bg-[#b51d04] text-white'
                  : 'border-[#0037b0] bg-[#0037b0] text-white hover:bg-[#002b8a]'
              }`}
            >
              {isWalking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isWalking ? `Walking Gate ${activeGateNum}/10` : 'Walk the 10 Gates'}</span>
            </button>
          </div>
        </div>

        {/* Mobile 10-Gate Stepper (< 640px) */}
        <div
          className="mt-4 grid grid-cols-2 gap-2 sm:hidden"
          role="group"
          aria-label="Ten-Gate Initiatory Walk gates"
        >
          {walkSteps.map((step) => {
            const isSelected = step.gate === activeGateNum
            const isMirror = mirrorGate?.gate === step.gate && !isSelected
            const isSpeaking = !step.silent
            const isUpper = step.course === 'upper'

            return (
              <button
                key={`mobile-gate-${step.gate}`}
                ref={(el) => {
                  if (el) {
                    mobileGateRefs.current[step.gate] = el
                  } else {
                    delete mobileGateRefs.current[step.gate]
                  }
                }}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectGate(step)}
                className={`flex items-center gap-2.5 p-2.5 rounded-md border text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0037b0] focus-visible:ring-offset-1 ${
                  isSelected
                    ? 'border-[#0037b0] bg-[#e9eefb] shadow-[0_1px_4px_rgba(0,55,176,0.12)]'
                    : isMirror
                      ? 'border-[#5800c0] border-dashed bg-[#f3ecfc]/70'
                      : isSpeaking
                        ? 'border-[#c9c6be] bg-white hover:border-[#0037b0]'
                        : 'border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[10px] font-mono font-semibold ${
                    isSpeaking
                      ? isSelected
                        ? 'bg-[#0037b0] text-white'
                        : 'bg-[#141413] text-white'
                      : isSelected
                        ? 'bg-white border-[1.5px] border-[#0037b0] text-[#0037b0]'
                        : `bg-white border border-[#8b8d99] text-[#5e606e] ${hasMeasuredSky ? 'border-dashed' : ''}`
                  }`}
                >
                  {step.gate}
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className={`block font-mono text-xs truncate ${
                      isSelected
                        ? 'text-[#0037b0] font-semibold'
                        : isSpeaking
                          ? 'text-[#141413] font-semibold'
                          : 'text-[#141413]'
                    }`}
                  >
                    {step.name}
                  </span>
                  <span className="flex items-center gap-1 mt-0.5 text-[10px] font-mono leading-tight">
                    <span className={isUpper ? 'text-[#5800c0] font-semibold' : 'text-[#8f671e] font-semibold'}>
                      {isUpper ? 'Upper' : 'Lower'}
                    </span>
                    <span className="text-[#c9c6be]" aria-hidden="true">·</span>
                    <span className={`truncate ${isSpeaking ? 'text-[#0037b0] font-medium' : 'text-[#8b8d99]'}`}>
                      {isSpeaking
                        ? `${step.contacts.length} ${step.contacts.length === 1 ? 'voice' : 'voices'}`
                        : `Ring ${step.ring}`}
                    </span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        {/* Engraved SVG Course-Crossing Ribbon (>= 640px) */}
        <div className="hidden sm:block mt-5 overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="Ten-Gate Initiatory Walk diagram across Upper and Lower Courses"
            className="w-full min-w-[680px] h-auto block"
          >
            {/* Subtle Course Bands */}
            <rect x="16" y="16" width={W - 32} height={MID_Y - 16} rx="4" fill="#faf8f4" stroke="#e4e0d7" strokeWidth="0.8" />
            <rect x="16" y={MID_Y} width={W - 32} height={H - MID_Y - 16} rx="4" fill="#ffffff" stroke="#e4e0d7" strokeWidth="0.8" />

            {/* Course Labels */}
            <text
              x="28"
              y="34"
              fill="#5800c0"
              fontSize="9"
              fontFamily="'Spline Sans Mono', monospace"
              letterSpacing="1.2"
              fontWeight="600"
            >
              UPPER COURSE · ZENITH ADJOINING (II · V · VI · VIII · IX)
            </text>
            <text
              x="28"
              y={H - 26}
              fill="#8f671e"
              fontSize="9"
              fontFamily="'Spline Sans Mono', monospace"
              letterSpacing="1.2"
              fontWeight="600"
            >
              LOWER COURSE · NADIR ADJOINING (I · III · IV · VII · X)
            </text>

            {/* Threshold Horizon Line */}
            <line
              x1="16"
              y1={MID_Y}
              x2={W - 16}
              y2={MID_Y}
              stroke="#c9c6be"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={W - 28}
              y="34"
              fill="#8b8d99"
              fontSize="8.5"
              fontFamily="'Spline Sans Mono', monospace"
              textAnchor="end"
              letterSpacing="1"
            >
              {courseCrossings} THRESHOLD CROSSINGS
            </text>

            {/* Mirror Axis 180° Violet Arc */}
            {mirrorArcPath && (
              <path
                d={mirrorArcPath}
                fill="none"
                stroke="#5800c0"
                strokeWidth="1.35"
                strokeDasharray="4 3"
                opacity="0.65"
                pointerEvents="none"
              />
            )}

            {/* Continuous Initiatory Ribbon Path */}
            <path
              d={ribbonPath}
              fill="none"
              stroke="#0037b0"
              strokeWidth="1.6"
              opacity="0.55"
              pointerEvents="none"
            />

            {/* Threshold Crossing Diamonds */}
            {coords.map((pt, idx) => {
              if (idx === 0 || !pt.step.crossesCourse) return null
              const prev = coords[idx - 1]
              const mx = (prev.x + pt.x) / 2
              return (
                <polygon
                  key={`cross-${pt.step.gate}`}
                  points={`${mx},${MID_Y - 4} ${mx + 4},${MID_Y} ${mx},${MID_Y + 4} ${mx - 4},${MID_Y}`}
                  fill="#faf8f4"
                  stroke="#0037b0"
                  strokeWidth="1"
                  pointerEvents="none"
                />
              )
            })}

            {/* The 10 Gate Nodes */}
            {coords.map(({ step, x, y }) => {
              const isSelected = step.gate === activeGateNum
              const isMirror = mirrorGate?.gate === step.gate && !isSelected
              const isSpeaking = !step.silent
              const isUpper = step.course === 'upper'
              const labelY = isUpper ? y - 28 : y + 28
              const subY = isUpper ? y - 41 : y + 41

              return (
                <g
                  key={`gate-node-${step.gate}`}
                  className="cursor-pointer"
                  onClick={() => handleSelectGate(step)}
                  onMouseEnter={() => setHoveredGateNum(step.gate)}
                  onMouseLeave={() => setHoveredGateNum(null)}
                >
                  {/* Generous hit target */}
                  <circle cx={x} cy={y} r="22" fill="transparent" />

                  {/* Selected Reticle */}
                  {isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r="17"
                      fill="rgba(0, 55, 176, 0.08)"
                      stroke="#0037b0"
                      strokeWidth="1.4"
                    />
                  )}

                  {/* Mirror Counterpart Reticle */}
                  {isMirror && (
                    <circle
                      cx={x}
                      cy={y}
                      r="15"
                      fill="rgba(88, 0, 192, 0.06)"
                      stroke="#5800c0"
                      strokeWidth="1.2"
                      strokeDasharray="2.5 2.5"
                    />
                  )}

                  {/* Speaking vs Measured Silence Node */}
                  {isSpeaking ? (
                    <circle
                      cx={x}
                      cy={y}
                      r="10.5"
                      fill={isSelected ? '#0037b0' : '#141413'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                  ) : (
                    <g>
                      <circle
                        cx={x}
                        cy={y}
                        r="10.5"
                        fill="#ffffff"
                        stroke={isSelected ? '#0037b0' : '#8b8d99'}
                        strokeWidth={isSelected ? 1.8 : 1.3}
                        strokeDasharray={hasMeasuredSky ? '2.5 2' : 'none'}
                      />
                    </g>
                  )}

                  {/* Gate Number inside Node */}
                  <text
                    x={x}
                    y={y}
                    fill={isSpeaking ? '#ffffff' : isSelected ? '#0037b0' : '#5e606e'}
                    fontSize="9.5"
                    fontFamily="'Spline Sans Mono', monospace"
                    fontWeight="600"
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                  >
                    {step.gate}
                  </text>

                  {/* Gate Name & Ring */}
                  <text
                    x={x}
                    y={labelY}
                    fill={isSelected ? '#0037b0' : '#141413'}
                    fontSize="10"
                    fontFamily="'Spline Sans Mono', monospace"
                    fontWeight={isSelected || isSpeaking ? '600' : '400'}
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                  >
                    {step.name}
                  </text>
                  <text
                    x={x}
                    y={subY}
                    fill={isSpeaking ? '#0037b0' : '#8b8d99'}
                    fontSize="8.5"
                    fontFamily="'Spline Sans Mono', monospace"
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                  >
                    {isSpeaking
                      ? `${step.contacts.length} ${step.contacts.length === 1 ? 'voice' : 'voices'}`
                      : `Ring ${step.ring}`}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        {/* Selected Gate Detail Folio */}
        {selectedGate && (
          <div className="mt-5 pt-5 border-t border-[#dfdcd4] grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
                  Gate {selectedGate.gate} · Ring {selectedGate.ring}
                </span>
                <span className="text-[10.5px] font-mono px-2 py-0.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]">
                  {selectedGate.course === 'upper' ? 'Upper Course' : 'Lower Course'}
                </span>
                <span className="text-[10.5px] font-mono text-[#5e606e]">
                  {zodiacLabel(selectedGate.longitude)} ({selectedGate.anchor})
                </span>
              </div>

              <div>
                <h3 className="font-serif text-2xl font-medium text-[#141413]">
                  {selectedGate.name} · {selectedGate.lineage}
                </h3>
                <p className="text-sm font-serif italic text-[#5e606e] mt-0.5">
                  {selectedGate.phase}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-mono px-2.5 py-1 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#343438]">
                  {chamberInfo.chamber} · {chamberInfo.hz} Hz
                </span>

                {mirrorGate && (
                  <button
                    type="button"
                    onClick={() => handleSelectGate(mirrorGate)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded border border-[#d7c2f3] bg-[#f3ecfc] text-[#5800c0] hover:bg-[#e8d9fa] transition-colors cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>Mirror: Gate {mirrorGate.gate} ({mirrorGate.name})</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              {selectedGate.contacts && selectedGate.contacts.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Speaking Voices at Gate {selectedGate.gate} ({selectedGate.contacts.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedGate.contacts.map((contact, idx) => {
                      const isGlyph = contact.kind === 'glyph' && contact.glyph
                      const name = isGlyph ? contact.glyph.name : contact.point?.name || 'Celestial body'
                      const subtitle = isGlyph
                        ? `Seat #${String(contact.glyph.number).padStart(3, '0')} · ${contact.glyph.function}`
                        : `${contact.kind} · measured contact`
                      return (
                        <button
                          key={`${selectedGate.gate}-${idx}-${name}`}
                          type="button"
                          disabled={!isGlyph}
                          onClick={() => isGlyph && jumpToSeat(contact.glyph.number, 'mandala')}
                          className="p-3 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white text-left transition-colors cursor-pointer disabled:cursor-default disabled:hover:border-[#dfdcd4]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-serif text-sm font-medium text-[#141413] truncate">
                              {name}
                            </span>
                            <span className="text-[10.5px] font-mono text-[#0037b0] font-semibold shrink-0">
                              {contact.orb.toFixed(2)}° · {contact.tier}
                            </span>
                          </div>
                          <p className="text-[11px] font-sans text-[#5e606e] line-clamp-1 mt-1">
                            {subtitle}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded border border-[#dfdcd4] bg-[#faf8f4] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#5e606e] font-semibold flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-[#5800c0]" />
                      {hasMeasuredSky ? 'Measured Silence' : 'Unmeasured Threshold'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('sky')}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0037b0] hover:underline cursor-pointer"
                    >
                      <span>{hasMeasuredSky ? 'Recalibrate Sky' : 'Set the Sky'}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-sm font-serif italic text-[#343438] leading-relaxed">
                    {hasMeasuredSky
                      ? `This sky does not speak from ${selectedGate.name}. Silence is a finding, not missing data: the phase of ${selectedGate.phase.toLowerCase()} rests open in stillness.`
                      : `Cast a Live Sky or Natal Chart to measure which voices speak at ${selectedGate.name} (${selectedGate.ringName}) and which gates hold silence.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
