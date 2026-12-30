import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { useRovingTabIndex } from '../../hooks/useRovingTabIndex'
import { GATES } from '../../gates'
import { zodiacLabel } from '../../sky'
import { CHAMBER_MAP, playGateWalkTone } from '../../sound-field'
import { REALM_PLATES } from '../../assets/plates'
import {
  Play,
  Square,
  Volume2,
  VolumeX,
  ArrowUpRight,
  Compass,
  Sparkles,
} from 'lucide-react'

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event) => setReduced(event.matches)
    setReduced(mediaQuery.matches)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [])

  return reduced
}

export function getSpeakingSealRadius(contactCount) {
  if (contactCount >= 15) return 19
  if (contactCount >= 5) return 16.5
  if (contactCount >= 2) return 14.5
  return 12
}

export function buildRibbonSegment(prev, curr) {
  const cx = (prev.x + curr.x) / 2
  return `M ${prev.x} ${prev.y} C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`
}

export function buildRibbonPath(points) {
  if (!points.length) return ''
  return points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`
    const prev = points[idx - 1]
    const cx = (prev.x + pt.x) / 2
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`
  }, '')
}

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

  const prefersReducedMotion = usePrefersReducedMotion()
  const rawUid = useId().replace(/:/g, '')
  const glowFilterId = `walk-vow-glow-${rawUid}`
  const mirrorGradId = `walk-mirror-grad-${rawUid}`
  const mirrorMaskId = `walk-mirror-mask-${rawUid}`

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
  const totalVoices = useMemo(
    () => walkSteps.reduce((sum, s) => sum + (s.contacts?.length || 0), 0),
    [walkSteps]
  )
  const courseCrossings = useMemo(() => walkSteps.filter(s => s.crossesCourse).length, [walkSteps])
  const opensAt = useMemo(() => walkSteps.find(s => !s.silent) || walkSteps[0], [walkSteps])

  const [activeGateNum, setActiveGateNum] = useState(1)
  const [hoveredGateNum, setHoveredGateNum] = useState(null)
  const [isWalking, setIsWalking] = useState(false)
  const [pulseSeq, setPulseSeq] = useState(0)
  const walkTimerRef = useRef(null)

  const gateIds = useMemo(() => walkSteps.map(s => `gate:${s.gate}`), [walkSteps])
  const {
    focusedId: focusedGateId,
    registerNode: registerGateNode,
    getTabIndex: getGateTabIndex,
    handleFocus: handleGateRovingFocus,
    handleBlur: handleGateRovingBlur,
    handleKeyDown: handleGateRovingKeyDown,
  } = useRovingTabIndex({
    items: gateIds,
    activeId: `gate:${activeGateNum}`,
  })

  // Default selection to where the sky first speaks when a chart loads
  useEffect(() => {
    if (hasMeasuredSky && opensAt?.gate) {
      setActiveGateNum(opensAt.gate)
      setPulseSeq(seq => seq + 1)
    }
  }, [hasMeasuredSky, opensAt?.gate])

  useEffect(() => {
    return () => {
      if (walkTimerRef.current) {
        clearInterval(walkTimerRef.current)
        walkTimerRef.current = null
      }
    }
  }, [])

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
    if (walkTimerRef.current) {
      clearInterval(walkTimerRef.current)
      walkTimerRef.current = null
    }
    setIsWalking(true)
    let idx = 0
    const first = walkSteps[0]
    setActiveGateNum(first.gate)
    setPulseSeq(seq => seq + 1)
    if (soundingEnabled) playGateWalkTone(first)

    walkTimerRef.current = setInterval(() => {
      idx += 1
      if (idx >= walkSteps.length) {
        stopWalk()
        return
      }
      const step = walkSteps[idx]
      setActiveGateNum(step.gate)
      setPulseSeq(seq => seq + 1)
      if (soundingEnabled) playGateWalkTone(step)
    }, 1350)
  }

  const handleSelectGate = (step) => {
    stopWalk()
    setActiveGateNum(step.gate)
    setPulseSeq(seq => seq + 1)
    if (soundingEnabled) playGateWalkTone(step)
  }

  const selectedGate = walkSteps.find(s => s.gate === activeGateNum) || walkSteps[0]
  const activeIdx = Math.max(0, walkSteps.findIndex(s => s.gate === activeGateNum))
  const focusedGateNum = hoveredGateNum ?? activeGateNum
  const focusedGate = walkSteps.find(s => s.gate === focusedGateNum) || selectedGate
  const mirrorGate = walkSteps.find(s => s.gate === focusedGate?.mirror) || null
  const selectedMirrorGate = walkSteps.find(s => s.gate === selectedGate?.mirror) || null
  const chamberInfo = CHAMBER_MAP[selectedGate?.lineage] || CHAMBER_MAP.Vega

  // SVG Layout geometry for 10 gates across Upper / Lower courses
  const W = 980
  const H = 312
  const UPPER_Y = 100
  const MID_Y = 156
  const LOWER_Y = 212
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
  const ribbonPath = useMemo(() => buildRibbonPath(coords), [coords])

  // Settled Vow gold ribbon up to the previous gate
  const settledLitPath = useMemo(() => {
    if (activeIdx <= 0) return ''
    return buildRibbonPath(coords.slice(0, activeIdx))
  }, [coords, activeIdx])

  // Full illuminated ribbon up to the active gate (used under reduced-motion or as subtle glow)
  const fullLitPath = useMemo(() => {
    if (activeIdx <= 0) return ''
    return buildRibbonPath(coords.slice(0, activeIdx + 1))
  }, [coords, activeIdx])

  // Active step segment (previous gate -> current active gate) for stroke-dashoffset draw and bead travel
  const activeSegmentPath = useMemo(() => {
    if (activeIdx <= 0 || !coords[activeIdx - 1] || !coords[activeIdx]) return ''
    return buildRibbonSegment(coords[activeIdx - 1], coords[activeIdx])
  }, [coords, activeIdx])

  const mirrorArcPath = useMemo(() => {
    if (!focusedGate || !mirrorGate) return null
    const a = coords.find(c => c.step.gate === focusedGate.gate)
    const b = coords.find(c => c.step.gate === mirrorGate.gate)
    if (!a || !b) return null
    const midX = (a.x + b.x) / 2
    const bendY = a.y === b.y ? (a.y === UPPER_Y ? MID_Y - 8 : MID_Y + 8) : MID_Y - 46
    return `M ${a.x} ${a.y} Q ${midX} ${bendY} ${b.x} ${b.y}`
  }, [focusedGate, mirrorGate, coords])

  const activeCoord = coords[activeIdx] || coords[0]
  const activeSealRadius = selectedGate && !selectedGate.silent
    ? getSpeakingSealRadius(selectedGate.contacts.length)
    : 12.5

  const jumpToSeat = (seatNumber, tab = 'mandala') => {
    setSelectedSeat(seatNumber)
    setActiveHighlight({ type: 'seat', id: seatNumber })
    setActiveTab(tab)
  }

  const liveAnnouncement = selectedGate
    ? `Gate ${selectedGate.gate}, ${selectedGate.name}, Ring ${selectedGate.ring}, ${
        selectedGate.course === 'upper' ? 'Upper Course' : 'Lower Course'
      }. ${
        selectedGate.silent
          ? hasMeasuredSky
            ? 'Measured silence.'
            : 'Canonical threshold.'
          : `${selectedGate.contacts.length} ${selectedGate.contacts.length === 1 ? 'voice' : 'voices'} speaking.`
      }${selectedMirrorGate ? ` Mirror counterpart: Gate ${selectedMirrorGate.gate}, ${selectedMirrorGate.name}.` : ''}`
    : ''

  return (
    <section
      aria-label="Ten-Gate Initiatory Walk"
      className={compact ? 'space-y-4' : 'max-w-6xl mx-auto space-y-5'}
    >
      {/* Live region for gate selection & walk step announcements */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Archival Letterpress Instrument Plate */}
      <div className="walk-archival-plate rounded-xl p-5 sm:p-7">
        {!compact && (
          <figure className="mb-5 rounded-md border border-[#d6cbb5] bg-[#f7f2e7] overflow-hidden">
            <img
              src={REALM_PLATES.initiatoryWalk.src}
              alt={REALM_PLATES.initiatoryWalk.alt}
              width={REALM_PLATES.initiatoryWalk.width}
              height={REALM_PLATES.initiatoryWalk.height}
              loading="lazy"
              decoding="async"
              className="w-full h-36 sm:h-44 object-contain object-center block py-1"
            />
            <figcaption className="px-3.5 py-1.5 border-t border-[#d6cbb5] bg-[#f2ead9] text-[10px] font-mono uppercase tracking-[0.12em] text-[#5a4a35] flex items-center justify-between">
              <span>{REALM_PLATES.initiatoryWalk.caption}</span>
              <span>Upper Course ⟷ Lower Course</span>
            </figcaption>
          </figure>
        )}

        {/* Header Plate */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#d6cbb5]">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.12em] uppercase">
              <span className="px-2 py-0.5 rounded-sm border border-[#c8bfa8] bg-[#ede4d3] text-[#20201d] font-semibold">
                Ten-Gate Initiatory Walk
              </span>
              <span className="text-[#6f6b60]">·</span>
              <span className="text-[#5a4a35]">
                27° Sagittarius Anchor · {courseCrossings} Course Crossings
              </span>
              <span className="text-[#6f6b60]">·</span>
              {hasMeasuredSky ? (
                <span className="px-2 py-0.5 rounded-sm border border-[#d6c299] bg-[#f4ebd8] text-[#7c5819] font-semibold">
                  {speakingCount} Speaking · {silentCount} Measured Silence · Gate {activeGateNum} Active
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-sm border border-[#d6cbb5] bg-[#f1eadc] text-[#5a4a35]">
                  Canonical Architecture · Gate {activeGateNum} Active
                </span>
              )}
            </div>
            <h2 className="font-serif text-2xl sm:text-[32px] font-semibold tracking-tight text-[#20201d] leading-tight mt-2.5">
              The Spiral Breathing Between Root and Crown
            </h2>
            <p className="text-sm sm:text-[15px] font-serif italic text-[#5a4a35] mt-1 max-w-2xl">
              {hasMeasuredSky
                ? `${skyMode === 'live' ? 'Live sky' : (birthParams.city || 'Natal chart')} (${perspective === 'heliocentric' ? 'Solar' : 'Earth'} frame). ${
                    speakingCount > 0
                      ? `The walk opens at Gate ${opensAt.gate} (${opensAt.name}).`
                      : 'All ten gates rest in measured silence for this instant.'
                  }`
                : 'Ten gates spaced 36° apart from the Galactic Center. Silence is a finding, not missing data.'}
            </p>
          </div>

          {/* Walk Playback & Sound Controls (min 44px touch targets) */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSoundingEnabled(v => !v)}
              aria-pressed={soundingEnabled}
              className={`walk-btn-paper inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer ${
                soundingEnabled ? 'is-sounding' : ''
              }`}
              title="Toggle harmonic tones during the gate walk"
            >
              {soundingEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#856120]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#6f6b60]" />
              )}
              <span>{soundingEnabled ? 'Sounding On' : 'Silent Walk'}</span>
            </button>

            <button
              type="button"
              onClick={startWalk}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md text-xs font-mono font-semibold tracking-wide transition-colors cursor-pointer ${
                isWalking ? 'walk-btn-stop' : 'walk-btn-vow'
              }`}
            >
              {isWalking ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>{isWalking ? `Walking Gate ${activeGateNum}/10` : 'Walk the 10 Gates'}</span>
            </button>
          </div>
        </div>

        {/* Engraved SVG Course-Crossing Ribbon */}
        <div className="mt-5 overflow-x-auto rounded-lg border border-[#c8bfa8] bg-[#f4f0f9]">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="group"
            aria-label="Ten-Gate Initiatory Walk diagram across Upper and Lower Courses"
            className="w-full min-w-[680px] h-auto block"
          >
            <defs>
              {/* Luminous Vow-Gold Glow */}
              <filter id={glowFilterId} x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.8" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>

              {/* Deep-Violet Mirror Arc Gradient */}
              <linearGradient id={mirrorGradId} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#4a3463" />
                <stop offset="50%" stopColor="#665778" />
                <stop offset="100%" stopColor="#4a3463" />
              </linearGradient>

              {/* Animated draw-in mask for dashed 180-degree Mirror Arc */}
              {mirrorArcPath && (
                <mask id={mirrorMaskId} maskUnits="userSpaceOnUse">
                  <path
                    key={`mirror-mask-${focusedGate.gate}-${mirrorGate?.gate}-${pulseSeq}`}
                    d={mirrorArcPath}
                    pathLength="1"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="8"
                    strokeLinecap="round"
                    className={prefersReducedMotion ? undefined : 'walk-mirror-mask-stroke'}
                  />
                </mask>
              )}
            </defs>

            {/* Upper Course Atmospheric Band — Soft Deep-Violet Archival Wash (Zenith) */}
            <rect
              data-course-band="upper"
              x="0"
              y="0"
              width={W}
              height={MID_Y}
              fill="#f4f0f9"
            />
            {/* Lower Course Atmospheric Band — Warm Sepia-Parchment Wash (Nadir) */}
            <rect
              data-course-band="lower"
              x="0"
              y={MID_Y}
              width={W}
              height={H - MID_Y}
              fill="#ddd0b8"
            />

            {/* Course Labels */}
            <text
              x="22"
              y="26"
              fill="#4a3463"
              fontSize="9.5"
              fontFamily="'Spline Sans Mono', monospace"
              letterSpacing="1.3"
              fontWeight="600"
            >
              UPPER COURSE · ZENITH ADJOINING (II · V · VI · VIII · IX)
            </text>
            <text
              x={W - 22}
              y="26"
              fill="#5e574c"
              fontSize="9"
              fontFamily="'Spline Sans Mono', monospace"
              textAnchor="end"
              letterSpacing="1.1"
            >
              {courseCrossings} THRESHOLD CROSSINGS
            </text>

            <text
              x="22"
              y={H - 16}
              fill="#4a3a24"
              fontSize="9.5"
              fontFamily="'Spline Sans Mono', monospace"
              letterSpacing="1.3"
              fontWeight="600"
            >
              LOWER COURSE · NADIR ADJOINING (I · III · IV · VII · X)
            </text>
            <text
              x={W - 22}
              y={H - 16}
              fill="#5c4114"
              fontSize="9"
              fontFamily="'Spline Sans Mono', monospace"
              textAnchor="end"
              letterSpacing="1.1"
              fontWeight="600"
            >
              {selectedGate.silent
                ? `ACTIVE GATE ${selectedGate.gate} · ${hasMeasuredSky ? 'MEASURED SILENCE' : 'CANONICAL'}`
                : `${isWalking ? 'ACTIVE WALK' : 'SELECTED'}: GATE ${selectedGate.gate} (${selectedGate.contacts.length} ${selectedGate.contacts.length === 1 ? 'VOICE' : 'VOICES'})`}
            </text>

            {/* Engraved Threshold Horizon Rule */}
            <line
              x1="0"
              y1={MID_Y}
              x2={W}
              y2={MID_Y}
              stroke="#8d7f6a"
              strokeWidth="1"
              strokeDasharray="4 3"
            />
            <line
              x1="0"
              y1={MID_Y + 1}
              x2={W}
              y2={MID_Y + 1}
              stroke="rgba(255, 255, 255, 0.42)"
              strokeWidth="0.75"
            />

            {/* Base Unlit Engraved Spiral Ribbon */}
            <path
              d={ribbonPath}
              fill="none"
              stroke="#a89b82"
              strokeWidth="1.75"
              pointerEvents="none"
            />

            {/* Illuminated Vow-Gold Ribbon (Settled Gates 1 -> active-1) */}
            {settledLitPath && (
              <g pointerEvents="none">
                <path
                  d={settledLitPath}
                  fill="none"
                  stroke="#d4af5a"
                  strokeOpacity="0.34"
                  strokeWidth="4.5"
                  filter={`url(#${glowFilterId})`}
                />
                <path
                  d={settledLitPath}
                  fill="none"
                  stroke="#b68b3a"
                  strokeWidth="2.25"
                />
              </g>
            )}

            {/* Animated Active Ribbon Segment (previous gate -> active gate) */}
            {activeSegmentPath && (
              <g pointerEvents="none">
                {prefersReducedMotion ? (
                  <>
                    <path
                      d={fullLitPath}
                      fill="none"
                      stroke="#d4af5a"
                      strokeOpacity="0.28"
                      strokeWidth="4.5"
                    />
                    <path
                      d={fullLitPath}
                      fill="none"
                      stroke="#b68b3a"
                      strokeWidth="2.25"
                    />
                  </>
                ) : (
                  <>
                    <path
                      key={`seg-glow-${activeGateNum}-${pulseSeq}`}
                      d={activeSegmentPath}
                      pathLength="1"
                      fill="none"
                      stroke="#d4af5a"
                      strokeOpacity="0.42"
                      strokeWidth="5"
                      filter={`url(#${glowFilterId})`}
                      className="walk-segment-draw"
                    />
                    <path
                      key={`seg-line-${activeGateNum}-${pulseSeq}`}
                      d={activeSegmentPath}
                      pathLength="1"
                      fill="none"
                      stroke="#b68b3a"
                      strokeWidth="2.35"
                      className="walk-segment-draw"
                    />
                  </>
                )}
              </g>
            )}

            {/* Traveling Vow-Gold Pulse Bead along Active Segment */}
            {activeSegmentPath && !prefersReducedMotion && (isWalking || pulseSeq > 0) && (
              <g
                key={`bead-${activeGateNum}-${pulseSeq}`}
                className="walk-bead-travel"
                style={{ offsetPath: `path('${activeSegmentPath}')` }}
                pointerEvents="none"
              >
                <circle
                  cx="0"
                  cy="0"
                  r="6"
                  fill="#d4af5a"
                  fillOpacity="0.45"
                  filter={`url(#${glowFilterId})`}
                />
                <circle
                  cx="0"
                  cy="0"
                  r="3"
                  fill="#fbf8f1"
                  stroke="#856120"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {/* Mirror Axis 180° Deep-Violet Arc */}
            {mirrorArcPath && (
              <path
                data-mirror-arc="true"
                d={mirrorArcPath}
                fill="none"
                stroke={`url(#${mirrorGradId})`}
                strokeWidth="1.8"
                strokeDasharray="5 3"
                mask={`url(#${mirrorMaskId})`}
                pointerEvents="none"
              />
            )}

            {/* Threshold Crossing Diamonds */}
            {coords.map((pt, idx) => {
              if (idx === 0 || !pt.step.crossesCourse) return null
              const prev = coords[idx - 1]
              const mx = (prev.x + pt.x) / 2
              const isPassed = activeGateNum >= pt.step.gate
              const isJustCrossed = activeGateNum === pt.step.gate && !prefersReducedMotion && (isWalking || pulseSeq > 0)
              return (
                <polygon
                  key={isJustCrossed ? `cross-${pt.step.gate}-${pulseSeq}` : `cross-${pt.step.gate}`}
                  data-crossing-diamond={pt.step.gate}
                  points={`${mx},${MID_Y - 5.5} ${mx + 5.5},${MID_Y} ${mx},${MID_Y + 5.5} ${mx - 5.5},${MID_Y}`}
                  fill={isPassed ? '#d4af5a' : '#fbf8f1'}
                  stroke={isPassed ? '#7e5c1e' : '#b68b3a'}
                  strokeWidth="1.25"
                  filter={isJustCrossed ? `url(#${glowFilterId})` : undefined}
                  className={`walk-crossing-diamond ${isJustCrossed ? 'walk-crossing-flash' : ''}`}
                  pointerEvents="none"
                />
              )
            })}

            {/* Audio-Synced SVG Resonance Ripples around Active Gate */}
            {activeCoord && !prefersReducedMotion && (isWalking || pulseSeq > 0) && (
              <g
                key={`ripple-${activeGateNum}-${pulseSeq}`}
                transform={`translate(${activeCoord.x}, ${activeCoord.y})`}
                pointerEvents="none"
                data-resonance-ripple={
                  selectedGate.silent
                    ? 'silence-breath'
                    : selectedGate.contacts.length > 1
                      ? 'multi-voice-fourth'
                      : 'single-voice'
                }
              >
                {selectedGate.silent ? (
                  <circle
                    cx="0"
                    cy="0"
                    r={activeSealRadius + 4}
                    fill="none"
                    stroke="#665778"
                    strokeWidth="1.25"
                    strokeDasharray="2.5 2.5"
                    className="walk-ripple-ring walk-ripple-breath"
                  />
                ) : selectedGate.contacts.length > 1 ? (
                  <>
                    <circle
                      cx="0"
                      cy="0"
                      r={activeSealRadius + 4}
                      fill="none"
                      stroke="#d4af5a"
                      strokeWidth="1.6"
                      className="walk-ripple-ring walk-ripple-gold"
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r={activeSealRadius + 4}
                      fill="none"
                      stroke="#b68b3a"
                      strokeWidth="1.25"
                      className="walk-ripple-ring walk-ripple-gold-fourth"
                    />
                  </>
                ) : (
                  <circle
                    cx="0"
                    cy="0"
                    r={activeSealRadius + 4}
                    fill="none"
                    stroke="#b68b3a"
                    strokeWidth="1.5"
                    className="walk-ripple-ring walk-ripple-gold"
                  />
                )}
              </g>
            )}

            {/* The 10 Gate Nodes */}
            {coords.map(({ step, x, y }) => {
              const isSelected = step.gate === activeGateNum
              const isMirror = mirrorGate?.gate === step.gate && !isSelected
              const isSpeaking = !step.silent
              const isUpper = step.course === 'upper'
              const contactCount = step.contacts?.length || 0
              const sealR = isSpeaking ? getSpeakingSealRadius(contactCount) : 12.5
              const labelOffset = Math.max(29, sealR + 13)
              const labelY = isUpper ? y - labelOffset : y + labelOffset
              const subY = isUpper ? labelY - 13 : labelY + 13
              const gateId = `gate:${step.gate}`
              const isFocused = focusedGateId === gateId
              const courseLabel = isUpper ? 'Upper Course' : 'Lower Course'
              const statusLabel = isSpeaking
                ? `${contactCount} speaking ${contactCount === 1 ? 'voice' : 'voices'}`
                : hasMeasuredSky
                  ? 'measured silence'
                  : 'unmeasured threshold'

              return (
                <g
                  key={`gate-node-${step.gate}`}
                  ref={registerGateNode(gateId)}
                  role="button"
                  tabIndex={getGateTabIndex(gateId)}
                  aria-label={`Gate ${step.gate}, ${step.name}, ${courseLabel}, Ring ${step.ring}, ${statusLabel}`}
                  aria-pressed={isSelected}
                  data-gate-node={step.gate}
                  data-gate-state={isSpeaking ? 'speaking' : 'silent'}
                  className="walk-gate-node svg-focus-node cursor-pointer"
                  onClick={() => handleSelectGate(step)}
                  onKeyDown={(e) => handleGateRovingKeyDown(e, gateId, () => handleSelectGate(step))}
                  onFocus={() => {
                    handleGateRovingFocus(gateId)
                    setHoveredGateNum(step.gate)
                  }}
                  onBlur={() => {
                    handleGateRovingBlur(gateId)
                    setHoveredGateNum(prev => (prev === step.gate ? null : prev))
                  }}
                  onMouseEnter={() => setHoveredGateNum(step.gate)}
                  onMouseLeave={() => setHoveredGateNum(prev => (prev === step.gate ? null : prev))}
                >
                  {/* Generous invisible hit target (r=22) */}
                  <circle cx={x} cy={y} r="22" fill="transparent" />

                  {/* Concentric Double-Rule Keyboard Focus Ring */}
                  {isFocused && (
                    <g className="walk-gate-focus-ring svg-focus-ring" pointerEvents="none">
                      <circle
                        cx={x}
                        cy={y}
                        r={sealR + 7.5}
                        fill="none"
                        stroke="#20201d"
                        strokeWidth="1.6"
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={sealR + 4.5}
                        fill="none"
                        stroke="#b68b3a"
                        strokeWidth="1.2"
                      />
                    </g>
                  )}

                  {/* Selected Halo Reticle */}
                  {isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r={sealR + 4.5}
                      fill="rgba(182, 139, 58, 0.14)"
                      stroke="#b68b3a"
                      strokeWidth="1.35"
                      pointerEvents="none"
                    />
                  )}

                  {/* Mirror Counterpart Deep-Violet Reticle */}
                  {isMirror && (
                    <circle
                      cx={x}
                      cy={y}
                      r={sealR + 3.5}
                      fill="rgba(102, 87, 120, 0.08)"
                      stroke="#4a3463"
                      strokeWidth="1.3"
                      strokeDasharray="3 2"
                      pointerEvents="none"
                    />
                  )}

                  {/* Speaking Weighted Seal vs Hollow Aperture Silent Seal */}
                  {isSpeaking ? (
                    <g pointerEvents="none">
                      {/* Tiered outer halo for multi-voice gates */}
                      {contactCount > 1 && (
                        <circle
                          cx={x}
                          cy={y}
                          r={sealR + 2.5}
                          fill="none"
                          stroke={isSelected ? '#d4af5a' : '#b68b3a'}
                          strokeOpacity={contactCount >= 5 ? 0.65 : 0.4}
                          strokeWidth="0.9"
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={sealR}
                        fill="#20201d"
                        stroke={isSelected ? '#d4af5a' : '#b68b3a'}
                        strokeWidth={isSelected ? 2.4 : 1.85}
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r={Math.max(7.5, sealR - 4)}
                        fill="none"
                        stroke={isSelected ? '#b68b3a' : '#856120'}
                        strokeWidth="0.9"
                      />
                    </g>
                  ) : (
                    <g pointerEvents="none" data-hollow-aperture="true">
                      <circle
                        cx={x}
                        cy={y}
                        r={sealR}
                        fill="#fbf8f1"
                        stroke={isSelected ? '#b68b3a' : isMirror ? '#4a3463' : '#8c7e6a'}
                        strokeWidth={isSelected ? 1.85 : isMirror ? 1.5 : 1.25}
                        strokeDasharray={isMirror ? '3 2' : 'none'}
                      />
                      <circle
                        cx={x}
                        cy={y}
                        r="8.2"
                        fill="none"
                        stroke={isSelected ? '#d4af5a' : isMirror ? '#665778' : '#b7aa92'}
                        strokeWidth="0.85"
                      />
                    </g>
                  )}

                  {/* Gate Number inside Node */}
                  <text
                    x={x}
                    y={y}
                    fill={
                      isSpeaking
                        ? '#fbf8f1'
                        : isSelected
                          ? '#20201d'
                          : isMirror
                            ? '#4a3463'
                            : '#5a4a35'
                    }
                    fontSize={sealR >= 16.5 ? '12' : '10'}
                    fontFamily="'Spline Sans Mono', monospace"
                    fontWeight="600"
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                  >
                    {step.gate}
                  </text>

                  {/* Gate Name & Ring/Voice Sublabel */}
                  <text
                    x={x}
                    y={labelY}
                    fill={isMirror ? '#4a3463' : '#20201d'}
                    fontSize={isSelected ? '12' : '11.5'}
                    fontFamily="'Playfair Display', Georgia, serif"
                    fontWeight={isSelected || isSpeaking ? '700' : '600'}
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                  >
                    {step.name}
                  </text>
                  <text
                    x={x}
                    y={subY}
                    fill={
                      isSpeaking
                        ? isSelected
                          ? '#6e4e18'
                          : '#5c4114'
                        : isMirror
                          ? '#4a3463'
                          : '#5e574c'
                    }
                    fontSize="8.5"
                    fontFamily="'Spline Sans Mono', monospace"
                    fontWeight={isSelected || isSpeaking ? '600' : '400'}
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                  >
                    {isSpeaking
                      ? `Ring ${step.ring} · ${contactCount}v`
                      : `Ring ${step.ring}`}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        {/* Selected Gate Detail Folio (220ms Cross-Fade) */}
        {selectedGate && (
          <div
            key={`folio-${selectedGate.gate}`}
            className={`mt-6 pt-5 border-t border-[#d6cbb5] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch ${
              prefersReducedMotion ? '' : 'walk-folio-fade'
            }`}
          >
            {/* Left Column: Gate Metadata */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-wider uppercase">
                  <span className="px-2.5 py-1 rounded-sm bg-[#20201d] text-[#fbf8f1] font-semibold">
                    Gate {selectedGate.gate} · Ring {selectedGate.ring}
                  </span>
                  <span className="px-2.5 py-1 rounded-sm border border-[#c8bfa8] bg-[#ede4d3] text-[#4a3a24] font-medium">
                    {selectedGate.course === 'upper' ? 'Upper Course' : 'Lower Course'}
                  </span>
                  <span className="text-[#5a4a35]">
                    {zodiacLabel(selectedGate.longitude)} ({selectedGate.anchor})
                  </span>
                </div>

                <div>
                  <h3 className="font-serif text-2xl sm:text-[26px] font-semibold text-[#20201d] leading-snug">
                    {selectedGate.name} · {selectedGate.lineage}
                  </h3>
                  <p className="text-[15px] font-serif italic text-[#5a4a35] mt-0.5">
                    {selectedGate.phase}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <span className="inline-flex items-center min-h-[44px] px-3 rounded-md border border-[#c8bfa8] bg-[#ede4d3] font-mono text-[11px] font-medium text-[#20201d]">
                  {chamberInfo.chamber} · {chamberInfo.hz} Hz
                </span>

                {selectedMirrorGate && (
                  <button
                    type="button"
                    onClick={() => handleSelectGate(selectedMirrorGate)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md border border-[#665778]/45 bg-[#665778]/10 hover:bg-[#665778]/18 text-[#4a3463] font-mono text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Mirror: Gate {selectedMirrorGate.gate} ({selectedMirrorGate.name})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Column: Speaking Voices or Recessed Archival Stillness Plate */}
            <div className="lg:col-span-7 flex flex-col">
              {selectedGate.contacts && selectedGate.contacts.length > 0 ? (
                <div className="walk-voices-recess rounded-lg p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6cbb5] pb-2.5">
                    <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.1em] uppercase text-[#7c5819] font-semibold">
                      <Sparkles className="w-3.5 h-3.5 text-[#b68b3a]" />
                      <span>
                        Measured Resonance · {selectedGate.contacts.length}{' '}
                        {selectedGate.contacts.length === 1 ? 'Voice' : 'Voices'} Speaking
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#5a4a35]">
                      Weighted Seal: {selectedGate.contacts.length} / {totalVoices} Voices
                    </span>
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
                          className="min-h-[44px] p-3 rounded-md border border-[#cfc5b0] bg-[#fbf8f1] hover:border-[#b68b3a] hover:bg-[#ffffff] text-left transition-colors cursor-pointer disabled:cursor-default disabled:hover:border-[#cfc5b0]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-serif text-sm font-semibold text-[#20201d] truncate">
                              {name}
                            </span>
                            <span className="text-[10.5px] font-mono text-[#7c5819] font-semibold shrink-0">
                              {contact.orb.toFixed(2)}° · {contact.tier}
                            </span>
                          </div>
                          <p className="text-[11px] font-sans text-[#5a4a35] line-clamp-1 mt-1">
                            {subtitle}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div
                  data-stillness-plate="true"
                  className="walk-stillness-recess rounded-lg p-5 flex-1 flex flex-col justify-between space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cfc5b0] pb-2.5">
                    <span className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#4a3463] font-semibold flex items-center gap-2">
                      <Compass className="w-3.5 h-3.5 text-[#665778]" />
                      <span>{hasMeasuredSky ? 'Measured Silence' : 'Unmeasured Threshold'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('sky')}
                      className="inline-flex items-center gap-1 min-h-[44px] px-2.5 -my-2 rounded text-[11px] font-mono font-medium text-[#7c5819] hover:text-[#20201d] hover:underline cursor-pointer"
                    >
                      <span>{hasMeasuredSky ? 'Recalibrate Sky' : 'Set the Sky'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-start gap-4">
                    {/* Subtle Engraved 107 Hz Breath-Wave Emblem */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 56 36"
                      className="w-14 h-9 shrink-0 mt-0.5 text-[#665778]"
                    >
                      <circle cx="28" cy="18" r="13" fill="none" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1" />
                      <circle cx="28" cy="18" r="7.5" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.85" strokeDasharray="2 2" />
                      <path
                        d="M 4 18 C 10 18, 12 10, 18 10 C 24 10, 24 26, 28 26 C 32 26, 32 10, 38 10 C 44 10, 46 18, 52 18"
                        fill="none"
                        stroke="#856120"
                        strokeOpacity="0.7"
                        strokeWidth="1.15"
                        strokeLinecap="round"
                      />
                    </svg>
                    <p className="text-[15px] font-serif italic text-[#20201d] leading-relaxed">
                      {hasMeasuredSky
                        ? `This sky does not speak from ${selectedGate.name}. Silence is a finding, not missing data: the phase of ${selectedGate.phase.toLowerCase()} rests open in stillness.`
                        : `Cast a Live Sky or Natal Chart to measure which voices speak at ${selectedGate.name} (${selectedGate.ringName}) and which gates hold silence.`}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[#d6cbb5] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#5a4a35]">
                    <span>Xy&apos;Mir Stillness Breath · 107 Hz</span>
                    {selectedMirrorGate && (
                      <span className="text-[#4a3463] font-medium">
                        180° Mirror → Gate {selectedMirrorGate.gate} ({selectedMirrorGate.name})
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
