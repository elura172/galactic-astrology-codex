import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useCodex } from '../../context/CodexContext'
import { computeInstantSky } from '../../instant-ephemeris'
import { zonedDateTime } from '../../chart'
import { CHAMBER_MAP } from '../../sound-field'
import {
  buildHeliocentricSceneData,
  buildDodecahedronLattice,
  pickSceneTarget,
  CAMERA_PRESETS,
  LINEAGE_COLORS,
} from '../../heliocentric-3d'
import {
  SKY_PRESETS,
  CHORD_FAMILIES,
  SPEED_OPTIONS,
  formatUtcTimestamp,
  filterVisibleChords,
} from './orreryHelpers'
import { drawOrreryScene } from './orreryRenderer'
import {
  Play,
  Pause,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Compass,
  Sparkles,
  Layers,
  Eye,
  Hexagon,
  Orbit,
  Radio,
  ChevronRight,
  Calendar,
  Clock,
  MapPin,
  Info,
  X,
} from 'lucide-react'

export default function HeliocentricOrrery3D() {
  const {
    glyphs,
    skyTimestamp,
    setSelectedSeat,
    setBirthParams,
    setPerspective,
    calculateSky,
  } = useCodex()

  // Local instant timestamp for smooth 60fps time-scrubbing without spamming network requests
  const [activePresetId, setActivePresetId] = useState('montreal-1994')
  const [orreryIso, setOrreryIso] = useState('1994-09-13T00:34:00.000Z')
  const [isPlayingTime, setIsPlayingTime] = useState(false)
  const [speedIndex, setSpeedIndex] = useState(1) // 7d/sec default
  const [scrubDaysOffset, setScrubDaysOffset] = useState(0)

  // Layer & Sacred Geometry toggles
  const [showDodecahedron, setShowDodecahedron] = useState(true)
  const [dodecaOpacity, setDodecaOpacity] = useState(0.16)
  const [showVowNodes, setShowVowNodes] = useState(true)
  const [wheelAnchorMode, setWheelAnchorMode] = useState('decagonal') // 'decagonal' (0° Aries) | 'canonical' (27° Sag) | 'both'
  const [showChords, setShowChords] = useState(true)
  const [chordFamilyFilter, setChordFamilyFilter] = useState('ALL')
  const [maxChordOrb, setMaxChordOrb] = useState(0.5)
  const [showGlyphs, setShowGlyphs] = useState(true)
  const [showTethers, setShowTethers] = useState(true)
  const [showOrbits, setShowOrbits] = useState(true)
  const [highlightVowCrown, setHighlightVowCrown] = useState(true)

  // 3D Orbit Camera state
  const [camera, setCamera] = useState({
    yaw: CAMERA_PRESETS.isometric.yaw,
    pitch: CAMERA_PRESETS.isometric.pitch,
    zoom: 1.04,
    fov: 50,
    distance: 520,
  })
  const [activeCameraPreset, setActiveCameraPreset] = useState('isometric')
  const [autoOrbit, setAutoOrbit] = useState(false)

  // Selection & Hover state for 3D Inspector
  const [selectedTarget, setSelectedTarget] = useState(null)
  const [hoveredTarget, setHoveredTarget] = useState(null)

  // Refs for high-DPI canvas & smooth animation
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    startYaw: 0,
    startPitch: 0,
  })
  const pulsePhaseRef = useRef(0)
  const cameraRef = useRef(camera)
  cameraRef.current = camera

  // Build static 12-face sacred Dodecahedron lattice (radius = 212)
  const dodecahedron = useMemo(() => buildDodecahedronLattice(212), [])

  // Compute live 3D Heliocentric Ephemeris & Scene Data for current `orreryIso`
  const helioSky = useMemo(() => {
    return computeInstantSky({
      glyphs,
      instant: orreryIso,
      perspective: 'heliocentric',
    })
  }, [glyphs, orreryIso])

  const sceneData = useMemo(() => {
    return buildHeliocentricSceneData({
      majorPlacements: helioSky.majorPlacements,
      skyPlacements: helioSky.glyphPlacements,
      glyphs,
      maxChordOrb,
      nodeRingRadius: 192,
      gateRingRadius: 202,
    })
  }, [helioSky, glyphs, maxChordOrb])

  // Default inspector selection: Vow Crown (Vega · Ring I · 160.5 Hz) so its breakdown is immediately visible
  useEffect(() => {
    if (!selectedTarget && sceneData?.vowCrownNode) {
      setSelectedTarget({
        type: 'node',
        item: sceneData.vowCrownNode,
      })
    }
  }, [sceneData, selectedTarget])

  // Keep selectedTarget item fresh when time scrubs
  const resolvedSelectedTarget = useMemo(() => {
    if (!selectedTarget || !sceneData) return null
    const { type, item } = selectedTarget
    if (type === 'sun') return { type: 'sun', item: sceneData.sun }
    if (type === 'planet') {
      const fresh = sceneData.planets.find(p => p.name === item.name)
      return fresh ? { type: 'planet', item: fresh } : selectedTarget
    }
    if (type === 'glyph') {
      const fresh = sceneData.glyphs.find(g => g.seat === item.seat)
      return fresh ? { type: 'glyph', item: fresh } : selectedTarget
    }
    if (type === 'node') {
      const fresh = sceneData.decagonalNodes.find(n => n.index === item.index)
      return fresh ? { type: 'node', item: fresh } : selectedTarget
    }
    if (type === 'gate') {
      const fresh = sceneData.canonicalGates.find(g => g.gate === item.gate)
      return fresh ? { type: 'gate', item: fresh } : selectedTarget
    }
    if (type === 'face') {
      const fresh = dodecahedron.faces.find(f => f.id === item.id)
      return fresh ? { type: 'face', item: fresh } : selectedTarget
    }
    if (type === 'chord') {
      const fresh = sceneData.chords.find(c => c.id === item.id) || item
      return { type: 'chord', item: fresh }
    }
    return selectedTarget
  }, [selectedTarget, sceneData, dodecahedron])

  // Apply sky preset and propagate both locally & to global CodexContext
  const applySkyPreset = useCallback((preset) => {
    setIsPlayingTime(false)
    setScrubDaysOffset(0)
    setActivePresetId(preset.id)

    let targetIso = preset.isoUtc
    if (!targetIso) {
      if (preset.localMoment && preset.timezone) {
        try {
          targetIso = zonedDateTime(preset.localMoment, preset.timezone).toISOString()
        } catch {
          targetIso = new Date().toISOString()
        }
      } else {
        targetIso = new Date().toISOString()
      }
    }

    setOrreryIso(targetIso)
    setPerspective('heliocentric')

    if (preset.localMoment) {
      setBirthParams(prev => ({
        ...prev,
        name: preset.name,
        moment: preset.localMoment,
        city: preset.city,
        latitude: preset.latitude,
        longitude: preset.longitude,
        timezone: preset.timezone,
        placeResolved: {
          name: preset.city.split(',')[0],
          displayName: preset.city,
          latitude: preset.latitude,
          longitude: preset.longitude,
          timezone: preset.timezone,
        },
      }))
      calculateSky({
        mode: 'birth',
        momentIso: preset.localMoment,
        ianaTimezone: preset.timezone,
        coords: { latitude: preset.latitude, longitude: preset.longitude },
        confidence: 'exact',
        persp: 'heliocentric',
        engine: 'horizons',
      })
    } else {
      calculateSky({
        mode: 'live',
        momentIso: targetIso,
        persp: 'heliocentric',
        engine: 'horizons',
      })
    }
  }, [calculateSky, setBirthParams, setPerspective])

  // Step time by N days
  const stepTimeByDays = useCallback((deltaDays) => {
    setOrreryIso(prev => {
      const cur = new Date(prev).getTime()
      const base = Number.isFinite(cur) ? cur : Date.now()
      return new Date(base + deltaDays * 86400000).toISOString()
    })
    setScrubDaysOffset(prev => prev + deltaDays)
    setActivePresetId('custom')
  }, [])

  // Handle continuous time scrubber slider (-365 to +365 days around current anchor)
  const handleScrubberChange = (e) => {
    const newOffset = Number(e.target.value)
    const delta = newOffset - scrubDaysOffset
    setScrubDaysOffset(newOffset)
    setOrreryIso(prev => {
      const cur = new Date(prev).getTime()
      const base = Number.isFinite(cur) ? cur : Date.now()
      return new Date(base + delta * 86400000).toISOString()
    })
    setActivePresetId('custom')
  }

  // Apply Camera Preset
  const selectCameraPreset = (presetKey) => {
    const p = CAMERA_PRESETS[presetKey]
    if (!p) return
    setActiveCameraPreset(presetKey)
    setCamera(prev => ({
      ...prev,
      yaw: p.yaw,
      pitch: p.pitch,
      zoom: p.zoom,
      fov: p.fov,
    }))
  }

  // Real-time orbital propagation loop when Play is active
  useEffect(() => {
    if (!isPlayingTime) return undefined
    let lastTime = performance.now()
    let rafId = null
    const daysPerSec = SPEED_OPTIONS[speedIndex]?.daysPerSec || 7

    const tick = (now) => {
      const dtSec = Math.min(0.1, (now - lastTime) / 1000)
      lastTime = now
      const deltaMs = dtSec * daysPerSec * 86400000
      setOrreryIso(prev => {
        const ms = new Date(prev).getTime()
        return new Date((Number.isFinite(ms) ? ms : Date.now()) + deltaMs).toISOString()
      })
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [isPlayingTime, speedIndex])

  // Filtered Decagonal Chords
  const visibleChords = useMemo(
    () => filterVisibleChords(sceneData?.chords, showChords, chordFamilyFilter),
    [showChords, sceneData, chordFamilyFilter]
  )

  // Main 60fps High-DPI 3D Canvas Renderer (with full depth sorting, volumetric glow, and auto-orbit)
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container || !sceneData) return undefined

    let animationFrameId = null
    let lastFrameTime = performance.now()

    const renderScene = (now) => {
      const dt = Math.min(0.1, (now - lastFrameTime) / 1000)
      lastFrameTime = now
      pulsePhaseRef.current += dt * 2.2

      if (autoOrbit && !dragRef.current.active) {
        setCamera(prev => ({
          ...prev,
          yaw: prev.yaw + dt * 0.22,
        }))
      }

      const rect = container.getBoundingClientRect()
      const width = Math.max(320, Math.floor(rect.width))
      const height = Math.max(420, Math.floor(rect.height))
      const dpr = Math.min(2, window.devicePixelRatio || 1)

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr
        canvas.height = height * dpr
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.save()
      ctx.scale(dpr, dpr)

      const cam = {
        ...cameraRef.current,
        width,
        height,
      }
      const pulse = 0.5 + 0.5 * Math.sin(pulsePhaseRef.current)

      drawOrreryScene(ctx, {
        width,
        height,
        cam,
        pulse,
        sceneData,
        dodecahedron,
        showDodecahedron,
        dodecaOpacity,
        showVowNodes,
        wheelAnchorMode,
        showChords,
        visibleChords,
        showGlyphs,
        showTethers,
        showOrbits,
        highlightVowCrown,
        resolvedSelectedTarget,
        hoveredTarget,
      })

      ctx.restore()
      animationFrameId = requestAnimationFrame(renderScene)
    }

    animationFrameId = requestAnimationFrame(renderScene)
    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId)
    }
  }, [
    sceneData,
    dodecahedron,
    showDodecahedron,
    dodecaOpacity,
    showVowNodes,
    wheelAnchorMode,
    showChords,
    visibleChords,
    showGlyphs,
    showTethers,
    showOrbits,
    highlightVowCrown,
    autoOrbit,
    resolvedSelectedTarget,
    hoveredTarget,
  ])

  // Mouse & Touch 3D Orbit + Ray-Picking Handlers
  const getCanvasRelativeCoords = (clientX, clientY) => {
    const canvas = canvasRef.current
    if (!canvas) return { mx: 0, my: 0, width: 900, height: 650 }
    const rect = canvas.getBoundingClientRect()
    return {
      mx: clientX - rect.left,
      my: clientY - rect.top,
      width: rect.width,
      height: rect.height,
    }
  }

  const handlePointerDown = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    dragRef.current = {
      active: true,
      moved: false,
      startX: clientX,
      startY: clientY,
      startYaw: cameraRef.current.yaw,
      startPitch: cameraRef.current.pitch,
    }
  }

  const handlePointerMove = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY

    if (dragRef.current.active) {
      const dx = clientX - dragRef.current.startX
      const dy = clientY - dragRef.current.startY
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true
      }
      setActiveCameraPreset('custom')
      setCamera(prev => ({
        ...prev,
        yaw: dragRef.current.startYaw - dx * 0.0075,
        pitch: Math.max(-1.52, Math.min(1.52, dragRef.current.startPitch + dy * 0.0075)),
      }))
      return
    }

    // Hover picking when not dragging
    const { mx, my, width, height } = getCanvasRelativeCoords(clientX, clientY)
    const hit = pickSceneTarget({
      mx,
      my,
      camera: { ...cameraRef.current, width, height },
      sceneData,
      dodecahedron,
      showNodes: showVowNodes,
      showCanonicalGates: wheelAnchorMode === 'canonical',
      showGlyphs,
      showDodecahedron,
      hitRadiusScale: 1.15,
    })
    setHoveredTarget(hit)
  }

  const handlePointerUp = (e) => {
    const wasMoved = dragRef.current.moved
    dragRef.current.active = false

    if (!wasMoved && e.changedTouches == null) {
      const { mx, my, width, height } = getCanvasRelativeCoords(e.clientX, e.clientY)
      const hit = pickSceneTarget({
        mx,
        my,
        camera: { ...cameraRef.current, width, height },
        sceneData,
        dodecahedron,
        showNodes: showVowNodes,
        showCanonicalGates: wheelAnchorMode === 'canonical',
        showGlyphs,
        showDodecahedron,
        hitRadiusScale: 1.25,
      })
      if (hit) {
        setSelectedTarget({ type: hit.type, item: hit.item })
        if (hit.type === 'glyph' && hit.item?.seat) {
          setSelectedSeat(hit.item.seat)
        }
      }
    }
  }

  const handleWheel = (e) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.09 : 0.92
    setCamera(prev => ({
      ...prev,
      zoom: Math.max(0.45, Math.min(2.8, Number((prev.zoom * factor).toFixed(3)))),
    }))
  }

  // Helper to inspect a specific Dodecahedral Face or Node from UI buttons
  const inspectDodecaFace = (face) => {
    setSelectedTarget({ type: 'face', item: face })
  }

  const inspectVowCrown = () => {
    const targetNode =
      wheelAnchorMode === 'canonical' ? sceneData.vowCrownGate : sceneData.vowCrownNode
    if (targetNode) {
      setSelectedTarget({
        type: wheelAnchorMode === 'canonical' ? 'gate' : 'node',
        item: targetNode,
      })
      selectCameraPreset(wheelAnchorMode === 'canonical' ? 'galacticCore' : 'vowCrown')
    }
  }

  return (
    <section
      aria-label="3D Heliocentric Solar System, Vow Nodes, and Dodecahedral Lattice"
      className="space-y-5 text-[#141413]"
    >
      {/* Top Command Deck: Sky Presets + Vow Crown Beacon + Time Scrubber */}
      <div className="rounded-md border border-[#c9c6be] bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#dfdcd4]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10.5px] font-mono uppercase tracking-wider border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
                <Orbit className="w-3.5 h-3.5 text-[#0037b0]" />
                Heliocentric 3D Solar System &amp; Dodecahedral Vow Lattice
              </span>
              <button
                type="button"
                onClick={inspectVowCrown}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10.5px] font-mono border border-[#a5d8e0] bg-[#edf8fa] text-[#0e7490] hover:bg-[#daf1f5] font-medium transition-colors cursor-pointer"
                title="Focus Vow Crown (Vega · Ring I · 160.5 Hz)"
              >
                <Radio className="w-3 h-3" />
                Vow Crown · Vega · Ring I · 160.5 Hz
              </button>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#141413] mt-2">
              Solar Soul Root Orrery &amp; Twelve-Faced Star Lineage Cage
            </h1>
          </div>

          {/* One-Click Canonical Sky Presets */}
          <div className="flex flex-wrap items-center gap-2">
            {SKY_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applySkyPreset(preset)}
                  className={`px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0]'
                      : 'border-[#c9c6be] bg-[#faf8f4] text-[#343438] hover:border-[#0037b0] hover:bg-white'
                  }`}
                >
                  <div className="text-xs font-mono font-semibold flex items-center gap-1.5">
                    <Sparkles className={`w-3.5 h-3.5 ${isActive ? 'text-[#0037b0]' : 'text-[#5e606e]'}`} />
                    {preset.label}
                  </div>
                  <div className={`text-[10px] font-mono mt-0.5 ${isActive ? 'text-[#0037b0]/85' : 'text-[#5e606e]'}`}>
                    {preset.badge}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Live Orbital Time-Scrubber & Propagation Controls */}
        <div className="pt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlayingTime(p => !p)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-mono font-medium border transition-colors cursor-pointer ${
                isPlayingTime
                  ? 'border-[#0e7490] bg-[#0e7490] text-white'
                  : 'border-[#0037b0] bg-[#0037b0] text-white hover:bg-[#002b8a]'
              }`}
            >
              {isPlayingTime ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlayingTime ? 'Pause Orbit' : 'Animate Orbits'}
            </button>

            {/* Speed Selector */}
            <div className="inline-flex items-center rounded border border-[#c9c6be] bg-[#f3f0ea] p-0.5">
              {SPEED_OPTIONS.map((opt, idx) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSpeedIndex(idx)}
                  className={`px-2 py-1 rounded-xs text-[10.5px] font-mono transition-colors cursor-pointer ${
                    speedIndex === idx
                      ? 'bg-[#0037b0] text-white font-semibold'
                      : 'text-[#5e606e] hover:text-[#141413]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Step Buttons */}
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepTimeByDays(-30)}
                className="px-2.5 py-1.5 rounded border border-[#c9c6be] bg-white hover:border-[#0037b0] hover:text-[#0037b0] text-[10.5px] font-mono text-[#141413] transition-colors cursor-pointer"
              >
                -30d
              </button>
              <button
                type="button"
                onClick={() => stepTimeByDays(-1)}
                className="px-2.5 py-1.5 rounded border border-[#c9c6be] bg-white hover:border-[#0037b0] hover:text-[#0037b0] text-[10.5px] font-mono text-[#141413] transition-colors cursor-pointer"
              >
                -1d
              </button>
              <button
                type="button"
                onClick={() => stepTimeByDays(1)}
                className="px-2.5 py-1.5 rounded border border-[#c9c6be] bg-white hover:border-[#0037b0] hover:text-[#0037b0] text-[10.5px] font-mono text-[#141413] transition-colors cursor-pointer"
              >
                +1d
              </button>
              <button
                type="button"
                onClick={() => stepTimeByDays(30)}
                className="px-2.5 py-1.5 rounded border border-[#c9c6be] bg-white hover:border-[#0037b0] hover:text-[#0037b0] text-[10.5px] font-mono text-[#141413] transition-colors cursor-pointer"
              >
                +30d
              </button>
            </div>
          </div>

          {/* Continuous Time Scrubber Slider */}
          <div className="flex-1 max-w-xl flex items-center gap-3">
            <span className="text-[11px] font-mono text-[#5e606e] whitespace-nowrap flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#0037b0]" />
              Scrub Epoch:
            </span>
            <input
              type="range"
              min="-365"
              max="365"
              step="1"
              value={scrubDaysOffset}
              onChange={handleScrubberChange}
              aria-label="Orbital Time Scrubber"
              className="w-full accent-[#0037b0] cursor-pointer"
            />
            <span className="text-xs font-mono text-[#0037b0] font-medium whitespace-nowrap px-2.5 py-1 rounded border border-[#b8c8ef] bg-[#e9eefb]">
              {formatUtcTimestamp(orreryIso)}
            </span>
          </div>
        </div>
        <p className="text-[11px] font-mono text-[#5e606e] mt-2.5">
          Timeline scrubbing shows planets between epochs; minor-body markers appear only at stored JPL anchors. Use Set the Sky for measured positions.
        </p>
      </div>

      {/* Main 3D Viewport + Side Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Dedicated Dark Astronomical Eyepiece Viewport + Light Layer Controls */}
        <div className="lg:col-span-8 space-y-4">
          {/* 3D Canvas Eyepiece Container — intentionally dark deep-space optical field */}
          <div
            ref={containerRef}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={() => {
              dragRef.current.active = false
              setHoveredTarget(null)
            }}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}
            onWheel={handleWheel}
            className="relative w-full h-[64vh] sm:h-[70vh] min-h-[520px] rounded-md border border-[#1f2433] bg-[#060709] overflow-hidden shadow-[0_12px_36px_rgba(20,20,19,0.16)] select-none cursor-grab active:cursor-grabbing"
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
            />

            {/* Top-Left Camera Preset & Auto-Orbit Bar */}
            <div
              className="absolute top-3.5 left-3.5 right-16 z-20 flex flex-wrap items-center gap-1.5 pointer-events-auto"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              {Object.values(CAMERA_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectCameraPreset(preset.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono border backdrop-blur-md transition-colors cursor-pointer ${
                    activeCameraPreset === preset.id
                      ? 'border-[#e0b84c] bg-[#e0b84c]/25 text-[#faf8f4] font-semibold'
                      : 'border-white/15 bg-[#0a0d14]/85 text-[#c8c5bc] hover:text-white hover:border-white/30'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAutoOrbit(a => !a)}
                className={`px-2.5 py-1 rounded text-[11px] font-mono border backdrop-blur-md transition-colors cursor-pointer ${
                  autoOrbit
                    ? 'border-[#64dfdf] bg-[#64dfdf]/20 text-[#8ff0f0] font-semibold'
                    : 'border-white/15 bg-[#0a0d14]/85 text-[#c8c5bc] hover:text-white hover:border-white/30'
                }`}
              >
                Auto-Orbit {autoOrbit ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Top-Right Zoom Controls */}
            <div
              className="absolute top-3.5 right-3.5 z-20 flex flex-col gap-1 p-1 rounded border border-white/15 bg-[#0a0d14]/88 backdrop-blur-md"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() =>
                  setCamera(prev => ({ ...prev, zoom: Math.min(2.8, prev.zoom + 0.2) }))
                }
                className="p-1.5 rounded hover:bg-white/10 text-[#c8c5bc] hover:text-white transition-colors cursor-pointer"
                title="Zoom In"
                aria-label="Zoom in 3D view"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCamera(prev => ({ ...prev, zoom: Math.max(0.45, prev.zoom - 0.2) }))
                }
                className="p-1.5 rounded hover:bg-white/10 text-[#c8c5bc] hover:text-white transition-colors cursor-pointer"
                title="Zoom Out"
                aria-label="Zoom out 3D view"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => selectCameraPreset('isometric')}
                className="p-1.5 rounded hover:bg-white/10 text-[#c8c5bc] hover:text-white transition-colors cursor-pointer"
                title="Reset 3D View"
                aria-label="Reset 3D camera view"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bottom Sacred Geometry Layer Toggles */}
            <div
              className="absolute bottom-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-auto"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded border border-white/15 bg-[#0a0d14]/88 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setShowDodecahedron(v => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                    showDodecahedron
                      ? 'bg-[#e0b84c]/20 text-[#f6dfa0] border-[#e0b84c]/50'
                      : 'border-transparent text-[#9c9990] hover:text-white'
                  }`}
                >
                  <Hexagon className="w-3.5 h-3.5" />
                  12-Face Dodecahedron
                </button>

                <button
                  type="button"
                  onClick={() => setShowVowNodes(v => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                    showVowNodes
                      ? 'bg-[#64dfdf]/20 text-[#8ff0f0] border-[#64dfdf]/50'
                      : 'border-transparent text-[#9c9990] hover:text-white'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  10 Vow Nodes
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setWheelAnchorMode(m =>
                      m === 'decagonal' ? 'canonical' : m === 'canonical' ? 'both' : 'decagonal'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono border border-white/15 bg-white/5 text-[#ece9e0] hover:border-[#e0b84c]/60 transition-colors cursor-pointer"
                  title="Switch between 0° Aries Decagonal Vow Wheel, 27° Sagittarius Canonical Gate Wheel, or Both"
                >
                  Wheel:{' '}
                  <span className="text-[#f6dfa0] font-semibold">
                    {wheelAnchorMode === 'decagonal'
                      ? '0° Aries Decagon'
                      : wheelAnchorMode === 'canonical'
                      ? '27° Sag Gates'
                      : 'Dual Wheel'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowChords(v => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                    showChords
                      ? 'bg-[#38bdf8]/20 text-[#7dd3fc] border-[#38bdf8]/50'
                      : 'border-transparent text-[#9c9990] hover:text-white'
                  }`}
                >
                  5 Chords ({visibleChords.length})
                </button>

                <button
                  type="button"
                  onClick={() => setShowGlyphs(v => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                    showGlyphs
                      ? 'bg-white/12 text-white border-white/25'
                      : 'border-transparent text-[#9c9990] hover:text-white'
                  }`}
                >
                  105 Glyphs &amp; Tethers
                </button>
              </div>

              {/* Live Hover Telemetry Pill */}
              {hoveredTarget && (
                <div className="px-3 py-1.5 rounded border border-[#e0b84c]/50 bg-[#0a0d14]/92 backdrop-blur-md text-xs font-mono text-[#faf8f4] shadow-md">
                  {hoveredTarget.type === 'planet' && (
                    <span>
                      {hoveredTarget.item.symbol} <strong>{hoveredTarget.item.name}</strong> ·{' '}
                      {hoveredTarget.item.zodiacLabel} ({hoveredTarget.item.radiusAU} AU)
                    </span>
                  )}
                  {hoveredTarget.type === 'glyph' && (
                    <span>
                      ✦ <strong>{hoveredTarget.item.name}</strong> (Seat #{hoveredTarget.item.seat}) ·{' '}
                      {hoveredTarget.item.zodiacLabel} · Ring {hoveredTarget.item.ring} ({hoveredTarget.item.lineage})
                    </span>
                  )}
                  {(hoveredTarget.type === 'node' || hoveredTarget.type === 'gate') && (
                    <span>
                      ★ <strong>{hoveredTarget.item.gate || hoveredTarget.item.name}</strong> ·{' '}
                      {hoveredTarget.item.lineage} · {hoveredTarget.item.zodiacLabel}
                    </span>
                  )}
                  {hoveredTarget.type === 'face' && (
                    <span>
                      ⬠ Face <strong>{hoveredTarget.item.ring}</strong> · {hoveredTarget.item.lineage} ({hoveredTarget.item.gate})
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Decagonal Chord Filter Bar + 12 Dodecahedral Face Selector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Five Chords Filter Card */}
            <div className="rounded-md border border-[#c9c6be] bg-white p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Decagonal Chord Lattice ({visibleChords.length})
                </span>
                <select
                  value={maxChordOrb}
                  onChange={e => setMaxChordOrb(Number(e.target.value))}
                  aria-label="Maximum Chord Orb"
                  className="bg-[#faf8f4] border border-[#c9c6be] rounded px-2 py-1 text-[11px] font-mono text-[#141413] cursor-pointer"
                >
                  <option value={0.15}>Orb ≤ 0.15° (Ultra-Laser)</option>
                  <option value={0.5}>Orb ≤ 0.50° (Canonical)</option>
                  <option value={1.0}>Orb ≤ 1.00° (Harmonic Field)</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CHORD_FAMILIES.map(fam => {
                  const active = chordFamilyFilter === fam.id
                  return (
                    <button
                      key={fam.id}
                      type="button"
                      onClick={() => {
                        setShowChords(true)
                        setChordFamilyFilter(fam.id)
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0] font-semibold'
                          : 'border-[#dfdcd4] bg-[#faf8f4] text-[#4a4c57] hover:border-[#0037b0] hover:text-[#141413]'
                      }`}
                    >
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5"
                        style={{ backgroundColor: fam.color }}
                      />
                      {fam.label} <span className="opacity-70">{fam.angle}</span>
                    </button>
                  )
                })}
              </div>

              {/* Top Ultra-Tight Chords Quick List */}
              {visibleChords.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[#dfdcd4] flex flex-wrap gap-1.5">
                  {visibleChords.slice(0, 4).map(chord => (
                    <button
                      key={chord.id}
                      type="button"
                      onClick={() => setSelectedTarget({ type: 'chord', item: chord })}
                      className="text-[10.5px] font-mono px-2 py-1 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white text-[#141413] transition-colors cursor-pointer"
                    >
                      {chord.first.name} × {chord.second.name}{' '}
                      <span className="text-[#0037b0] font-semibold">
                        {chord.aspect} {chord.orbLabel}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 12 Dodecahedral Star Lineage Faces Quick Matrix */}
            <div className="rounded-md border border-[#c9c6be] bg-white p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#0e7490] font-semibold flex items-center gap-1.5">
                  <Hexagon className="w-3.5 h-3.5" />
                  12-Face Dodecahedral Lineages
                </span>
                <span className="text-[10px] font-mono text-[#5e606e]">
                  20 Vertices · 30 Edges
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {dodecahedron.faces.map(face => {
                  const isSel =
                    resolvedSelectedTarget?.type === 'face' &&
                    resolvedSelectedTarget?.item?.id === face.id
                  return (
                    <button
                      key={face.id}
                      type="button"
                      onClick={() => inspectDodecaFace(face)}
                      className={`px-2 py-1.5 rounded border text-left transition-colors cursor-pointer truncate ${
                        isSel
                          ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0]'
                          : face.isVowCrown
                          ? 'border-[#a5d8e0] bg-[#edf8fa] text-[#0e7490] hover:bg-[#daf1f5]'
                          : 'border-[#dfdcd4] bg-[#faf8f4] text-[#141413] hover:border-[#0037b0] hover:bg-white'
                      }`}
                      title={`Face ${face.ring}: ${face.lineage} (${face.gate})`}
                    >
                      <span
                        className="inline-block w-1.5 h-1.5 rounded-full mr-1"
                        style={{ backgroundColor: face.color }}
                      />
                      <span className="text-[10px] font-mono font-semibold">
                        {face.ring}: {face.lineage}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Columns: 3D Heliocentric Archival Inspector & Planetary Conjunctions */}
        <aside
          aria-label="3D Heliocentric Orrery Inspector"
          className="lg:col-span-4 space-y-4"
        >
          {/* Selected Entity Inspector Card */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
            {resolvedSelectedTarget ? (
              <InspectorContent
                target={resolvedSelectedTarget}
                sceneData={sceneData}
                dodecahedron={dodecahedron}
                onSelectTarget={t => {
                  setSelectedTarget(t)
                  if (t?.type === 'glyph' && t.item?.seat) {
                    setSelectedSeat(t.item.seat)
                  }
                }}
              />
            ) : (
              <div className="text-xs font-mono text-[#5e606e]">
                Click any Planet, Vow Node, Dodecahedral Face, or Codex Glyph in the 3D scene to inspect.
              </div>
            )}
          </div>

          {/* Tightest Heliocentric Planet × Glyph Conjunctions (Orbital Tethers) */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[11px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold flex items-center gap-1.5">
                <Orbit className="w-3.5 h-3.5" />
                Planet × Glyph Tethers (≤ 3°)
              </h3>
              <span className="text-[10px] font-mono text-[#5e606e]">
                {sceneData.conjunctions.length} Active
              </span>
            </div>

            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {sceneData.conjunctions.slice(0, 14).map(conj => (
                <button
                  key={conj.id}
                  type="button"
                  onClick={() => {
                    const glyphItem = sceneData.glyphs.find(g => g.seat === conj.glyphSeat)
                    if (glyphItem) {
                      setSelectedTarget({ type: 'glyph', item: glyphItem })
                      setSelectedSeat(glyphItem.seat)
                    }
                  }}
                  className="w-full flex items-center justify-between p-2 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#141413] font-medium truncate">
                      {conj.planetSymbol} {conj.planetName} ×{' '}
                      <span className="text-[#0037b0] font-semibold">{conj.glyphName}</span>
                    </div>
                    <div className="text-[10px] font-mono text-[#5e606e] truncate">
                      Ring {conj.ring} ({conj.lineage} · {conj.gate}) · {conj.function}
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 text-[10.5px] font-mono font-semibold px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0]">
                    {conj.orbLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}

function InspectorContent({ target, sceneData, dodecahedron, onSelectTarget }) {
  const { type, item } = target

  if (type === 'node' || type === 'gate') {
    const isVow = item.isVowCrown
    const chamber = CHAMBER_MAP[item.lineage] || CHAMBER_MAP.Vega
    const matchingFace = dodecahedron.faces.find(f => f.ring === item.ring)

    return (
      <div className="space-y-4">
        <div className="border-b border-[#dfdcd4] pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border font-semibold ${
                isVow
                  ? 'border-[#a5d8e0] bg-[#edf8fa] text-[#0e7490]'
                  : 'border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0]'
              }`}
            >
              {type === 'gate' ? `Canonical Gate ${item.gate}` : `Decagonal Node ${item.index}`}
            </span>
            {isVow && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-medium">
                Vow Crown · 160.5 Hz ({chamber.chamber})
              </span>
            )}
          </div>

          <h2 className="font-serif text-2xl font-medium text-[#141413] mt-2">
            {item.gate || item.name} · {item.lineage}
          </h2>
          <p className="text-xs font-mono text-[#5e606e] mt-0.5">
            Ring {item.ring} ({item.ringName}) · Ecliptic Anchor:{' '}
            <span className="text-[#0037b0] font-medium">{item.zodiacLabel}</span>
          </p>
        </div>

        {/* Vow Crown / Vega 160.5 Hz Special Breakdown */}
        {isVow && (
          <div className="p-3.5 rounded border border-[#a5d8e0] bg-[#edf8fa] space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#0e7490] font-semibold">
              Vow Crown · Vega · Ring I Resonance
            </div>
            <p className="text-xs font-sans text-[#1f3b44] leading-relaxed">
              The primary origin seal of the Decagonal Vow Wheel (0° Aries solar axis &amp; 27° Sagittarius Galactic Center gate). Braided to <strong>Face I (Vega · Memory Keepers)</strong> at <strong>160.5 Hz ({chamber.chamber})</strong>.
            </p>
          </div>
        )}

        {item.essence && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e] block">
              Lineage Essence
            </span>
            <p className="text-xs font-sans text-[#343438] mt-1 leading-relaxed">
              {item.essence}
            </p>
          </div>
        )}

        {item.mantra && (
          <blockquote className="p-3 rounded border border-[#dfdcd4] bg-[#faf8f4] italic font-serif text-sm text-[#141413]">
            “{item.mantra.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        {/* Active Contacts at this Vow Node / Gate */}
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold block mb-2">
            Active Heliocentric Contacts ({item.contacts?.length || 0})
          </span>
          {item.contacts && item.contacts.length > 0 ? (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {item.contacts.map((c, idx) => (
                <button
                  key={`${c.name}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (c.kind === 'planet') {
                      const p = sceneData.planets.find(pl => pl.name === c.name)
                      if (p) onSelectTarget({ type: 'planet', item: p })
                    } else if (c.seat) {
                      const g = sceneData.glyphs.find(gl => gl.seat === c.seat)
                      if (g) onSelectTarget({ type: 'glyph', item: g })
                    }
                  }}
                  className="w-full flex items-center justify-between p-2 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white text-left transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-mono text-[#141413] font-medium">
                      {c.kind === 'planet' ? `${c.symbol} ${c.name}` : `✦ ${c.name} (#${c.seat})`}
                    </div>
                    {c.function && (
                      <div className="text-[10px] font-mono text-[#5e606e]">{c.function}</div>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[#0037b0] font-semibold">{c.orbLabel}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs font-mono text-[#5e606e] italic">
              Silent threshold in this instant (no body within 3° orb).
            </p>
          )}
        </div>

        {matchingFace && (
          <button
            type="button"
            onClick={() => onSelectTarget({ type: 'face', item: matchingFace })}
            className="w-full py-2 px-3 rounded border border-[#c9c6be] bg-[#f3f0ea] hover:border-[#0037b0] hover:bg-[#e9eefb] text-xs font-mono text-[#0037b0] font-medium flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Inspect Dodecahedral Face {matchingFace.ring} ({matchingFace.lineage})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    )
  }

  if (type === 'face') {
    const faceGlyphs = sceneData.glyphs.filter(g => g.groupIndex === item.groupIndex)
    const chamber = CHAMBER_MAP[item.lineage] || CHAMBER_MAP.Pleiades

    return (
      <div className="space-y-4">
        <div className="border-b border-[#dfdcd4] pb-3.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
              Dodecahedral Face {item.ring} · {item.course.toUpperCase()}
            </span>
            <span className="text-[10px] font-mono text-[#5e606e]">
              {chamber.hz} Hz ({chamber.chamber})
            </span>
          </div>
          <h2 className="font-serif text-2xl font-medium text-[#141413] mt-2">
            {item.lineage} · {item.ringName}
          </h2>
          <p className="text-xs font-mono text-[#0037b0] mt-0.5">
            Gate Axis: {item.gate} · Seats {item.seatRange[0]}–{item.seatRange[1]}
          </p>
        </div>

        {item.essence && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e] block">
              Star Lineage Transmission
            </span>
            <p className="text-xs font-sans text-[#343438] mt-1 leading-relaxed">
              {item.essence}
            </p>
          </div>
        )}

        {item.crystals && (
          <div className="text-xs font-mono text-[#343438]">
            <span className="text-[#5e606e]">Crystal Allies:</span> {item.crystals}
          </div>
        )}

        {item.mantra && (
          <blockquote className="p-3 rounded border border-[#dfdcd4] bg-[#faf8f4] italic font-serif text-sm text-[#141413]">
            “{item.mantra.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold block mb-2">
            Codex Voices on Face {item.ring} ({faceGlyphs.length} Measured)
          </span>
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {faceGlyphs.map(g => (
              <button
                key={g.seat}
                type="button"
                onClick={() => onSelectTarget({ type: 'glyph', item: g })}
                className="w-full flex items-center justify-between p-2 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono text-[#141413] truncate">
                    #{String(g.seat).padStart(3, '0')} <strong>{g.name}</strong>
                    {g.hostPlanet && (
                      <span className="ml-1.5 text-[#0037b0]">
                        (× {g.hostPlanet} {g.hostOrbLabel})
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-[#5e606e] truncate">
                    {g.function}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-[#5e606e] ml-2 shrink-0">
                  {g.zodiacLabel}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (type === 'planet' || type === 'sun') {
    const isSun = type === 'sun'
    return (
      <div className="space-y-4">
        <div className="border-b border-[#dfdcd4] pb-3.5">
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
            {isSun ? 'Heliocentric Sovereign Center' : `${item.kingLabel} · ${item.radiusAU} AU`}
          </span>
          <h2 className="font-serif text-2xl font-medium text-[#141413] mt-2 flex items-center gap-2">
            <span>{item.symbol}</span>
            <span>{item.name}</span>
          </h2>
          {!isSun && (
            <p className="text-xs font-mono text-[#0037b0] mt-0.5">
              Heliocentric Longitude: {item.zodiacLabel} · Inclination Lat:{' '}
              {item.latitude >= 0 ? `+${item.latitude}°` : `${item.latitude}°`}
            </p>
          )}
        </div>

        {!isSun && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e] block">
              Planetary Court Domain
            </span>
            <p className="text-xs font-sans text-[#343438] mt-1 leading-relaxed">
              <strong>{item.subtitle}</strong>: governs {item.psych}.
            </p>
          </div>
        )}

        {!isSun && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold block mb-2">
              Conjunct Codex Courtiers ({item.contacts?.length || 0})
            </span>
            {item.contacts && item.contacts.length > 0 ? (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {item.contacts.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const g = sceneData.glyphs.find(gl => gl.seat === c.glyphSeat)
                      if (g) onSelectTarget({ type: 'glyph', item: g })
                    }}
                    className="w-full flex items-center justify-between p-2 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-mono text-[#141413]">
                        ✦ <strong>{c.glyphName}</strong> (Seat #{c.glyphSeat} · Ring {c.ring})
                      </div>
                      <div className="text-[10px] font-mono text-[#5e606e]">
                        {c.lineage} · {c.function}
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#0037b0] font-semibold">
                      {c.orbLabel}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs font-mono text-[#5e606e] italic">
                Unattended court in this sky (no glyph within 3°).
              </p>
            )}
          </div>
        )}
      </div>
    )
  }

  if (type === 'glyph') {
    const glyphChords = sceneData.chords.filter(
      c => c.first.name === item.name || c.second.name === item.name
    )

    return (
      <div className="space-y-4">
        <div className="border-b border-[#dfdcd4] pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
              Seat #{String(item.seat).padStart(3, '0')} · Ring {item.ring}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]">
              {item.lineage} · {item.gate}
            </span>
          </div>
          <h2 className="font-serif text-2xl font-medium text-[#141413] mt-2">
            {item.name}
          </h2>
          <p className="text-xs font-mono text-[#0037b0] mt-0.5">
            {item.zodiacLabel} · Inclination: {item.latitude >= 0 ? `+${item.latitude}°` : `${item.latitude}°`} · ~{item.radiusAU} AU
          </p>
        </div>

        {item.hostPlanet && (
          <div className="p-3 rounded border border-[#b8c8ef] bg-[#e9eefb] flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold block">
                Active Orbital Conjunction Tether
              </span>
              <span className="text-xs font-mono text-[#141413]">
                {item.hostSymbol} {item.hostPlanet} × {item.name} ({item.hostOrbLabel})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const p = sceneData.planets.find(pl => pl.name === item.hostPlanet)
                if (p) onSelectTarget({ type: 'planet', item: p })
              }}
              className="px-2.5 py-1 rounded bg-[#0037b0] text-white text-[10px] font-mono hover:bg-[#002b8a] transition-colors cursor-pointer shrink-0"
            >
              Inspect {item.hostPlanet}
            </button>
          </div>
        )}

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e] block">
            Office &amp; Archetypal Function
          </span>
          <p className="text-xs font-sans text-[#141413] mt-1 leading-relaxed">
            <strong>{item.epithet}</strong>: {item.function}
          </p>
          {item.lore && (
            <p className="text-xs font-sans text-[#4a4c57] mt-1.5 leading-relaxed">
              {item.lore}
            </p>
          )}
        </div>

        {item.mirror && (
          <blockquote className="p-3 rounded border border-[#dfdcd4] bg-[#faf8f4] italic font-serif text-sm text-[#141413]">
            “{item.mirror.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        {glyphChords.length > 0 && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#0e7490] font-semibold block mb-1.5">
              Active 3D Decagonal Chords ({glyphChords.length})
            </span>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {glyphChords.map(c => (
                <div
                  key={c.id}
                  className="text-[11px] font-mono px-2.5 py-1.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#141413] flex items-center justify-between"
                >
                  <span>
                    {c.first.name} × {c.second.name}
                  </span>
                  <span className="text-[#0037b0] font-semibold">
                    {c.aspect} ({c.angle}°) · {c.orbLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  if (type === 'chord') {
    return (
      <div className="space-y-3">
        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
          Decagonal {item.aspect} Chord · {item.angle}°
        </span>
        <h2 className="font-serif text-xl font-medium text-[#141413]">
          {item.first.name} × {item.second.name}
        </h2>
        <p className="text-xs font-mono text-[#0037b0]">
          Exact Separation: {item.separation}° · Orb: {item.orbLabel}
        </p>
      </div>
    )
  }

  return null
}
