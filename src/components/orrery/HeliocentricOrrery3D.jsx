import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useCodex } from '../../context/CodexContext'
import { computeInstantSky } from '../../instant-ephemeris'
import { zonedDateTime } from '../../chart'
import { CHAMBER_MAP } from '../../sound-field'
import {
  buildHeliocentricSceneData,
  buildDodecahedronLattice,
  project3D,
  projectPolygon3D,
  pickSceneTarget,
  eclipticTo3D,
  CAMERA_PRESETS,
  CHORD_VISUALS,
  LINEAGE_COLORS,
} from '../../heliocentric-3d'
import {
  computeLabelBox,
  cullOverlappingLabels,
  buildCyclableTargets,
  getTargetKey,
  formatTargetSummary,
} from '../../orrery-labels'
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
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Calendar,
  Clock,
  MapPin,
  Info,
  X,
} from 'lucide-react'

const SKY_PRESETS = [
  {
    id: 'montreal-1994',
    label: 'Montreal · Sept 12, 1994 (8:34 PM)',
    shortLabel: 'Montreal · Sept 12, 1994',
    badge: 'Vow Crown 160.5 Hz',
    name: 'Montreal Horizon · 1994',
    localMoment: '1994-09-12T20:34',
    timezone: 'America/Toronto',
    city: 'Montreal, Quebec, Canada',
    latitude: 45.5017,
    longitude: -73.5673,
    isoUtc: '1994-09-13T00:34:00.000Z',
  },
  {
    id: 'jensen-1963',
    label: 'Jensen Huang · Feb 17, 1963',
    shortLabel: 'Jensen Huang · 1963',
    badge: 'Tainan · Noon',
    name: 'Jensen Huang',
    localMoment: '1963-02-17T12:00',
    timezone: 'Asia/Taipei',
    city: 'Tainan, Taiwan',
    latitude: 22.9997,
    longitude: 120.2270,
    isoUtc: '1963-02-17T04:00:00.000Z',
  },
  {
    id: 'live-sky',
    label: 'Current Live Sky',
    shortLabel: 'Current Live Sky',
    badge: 'Real-Time Heliosphere',
    name: 'Live Heliocentric Sky',
    localMoment: null,
    timezone: 'UTC',
    city: 'Heliocentric Ecliptic Center',
    latitude: 0,
    longitude: 0,
    isoUtc: null,
  },
]

const CHORD_FAMILIES = [
  { id: 'ALL', label: 'All 5 Chords', angle: '36°–180°', color: '#d4af37' },
  { id: 'Vow', label: 'Vow', angle: '108°', color: CHORD_VISUALS.Vow.color },
  { id: 'Mirror', label: 'Mirror', angle: '180°', color: CHORD_VISUALS.Mirror.color },
  { id: 'Gift', label: 'Gift', angle: '72°', color: CHORD_VISUALS.Gift.color },
  { id: 'Spiral', label: 'Spiral', angle: '144°', color: CHORD_VISUALS.Spiral.color },
  { id: 'Step', label: 'Step', angle: '36°', color: CHORD_VISUALS.Step.color },
]

const SPEED_OPTIONS = [
  { label: '1d / sec', daysPerSec: 1 },
  { label: '7d / sec', daysPerSec: 7 },
  { label: '30d / sec', daysPerSec: 30 },
  { label: '1yr / sec', daysPerSec: 365.25 },
]

// Background 3D deep-field star catalog (deterministic golden-angle spiral on celestial sphere)
const DEEP_FIELD_STARS = Array.from({ length: 160 }, (_, idx) => {
  const phi = Math.acos(1 - (2 * (idx + 0.5)) / 160)
  const theta = Math.PI * (1 + Math.sqrt(5)) * idx
  const r = 360 + (idx % 5) * 35
  const colors = ['#f8f9fa', '#64dfdf', '#d4af37', '#38bdf8', '#f4a261']
  return {
    x: r * Math.sin(phi) * Math.cos(theta),
    y: r * Math.cos(phi),
    z: r * Math.sin(phi) * Math.sin(theta),
    size: 0.7 + (idx % 4) * 0.45,
    alpha: 0.18 + (idx % 7) * 0.06,
    color: colors[idx % colors.length],
  }
})

function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(212, 175, 55, ${alpha})`
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return `rgba(212, 175, 55, ${alpha})`
  const num = parseInt(clean, 16)
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function formatUtcTimestamp(isoStr) {
  try {
    const d = new Date(isoStr)
    if (!Number.isFinite(d.getTime())) return isoStr
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
  } catch {
    return isoStr
  }
}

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
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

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
  const visibleChords = useMemo(() => {
    if (!showChords || !sceneData?.chords) return []
    if (chordFamilyFilter === 'ALL') return sceneData.chords
    return sceneData.chords.filter(c => c.aspect === chordFamilyFilter)
  }, [showChords, sceneData, chordFamilyFilter])

  // Active sky preset metadata for compact mobile summary bar
  const activePreset = useMemo(
    () => SKY_PRESETS.find(p => p.id === activePresetId) || null,
    [activePresetId]
  )

  // Deterministic ordered list of visible targets for keyboard `[` / `]` and Prev/Next cycling
  const cyclableTargets = useMemo(
    () =>
      buildCyclableTargets(sceneData, dodecahedron, {
        showVowNodes,
        wheelAnchorMode,
        showDodecahedron,
      }),
    [sceneData, dodecahedron, showVowNodes, wheelAnchorMode, showDodecahedron]
  )

  const cycleTarget = useCallback(
    (delta) => {
      if (!cyclableTargets.length) return
      const currentKey = getTargetKey(resolvedSelectedTarget)
      const currentIdx = cyclableTargets.findIndex(t => getTargetKey(t) === currentKey)
      const nextIdx =
        currentIdx === -1
          ? delta >= 0
            ? 0
            : cyclableTargets.length - 1
          : (currentIdx + delta + cyclableTargets.length) % cyclableTargets.length
      const nextTarget = cyclableTargets[nextIdx]
      if (nextTarget) {
        setSelectedTarget(nextTarget)
        if (nextTarget.type === 'glyph' && nextTarget.item?.seat) {
          setSelectedSeat(nextTarget.item.seat)
        }
      }
    },
    [cyclableTargets, resolvedSelectedTarget, setSelectedSeat]
  )

  const selectedTargetSummary = useMemo(
    () => formatTargetSummary(resolvedSelectedTarget),
    [resolvedSelectedTarget]
  )

  const handleCanvasKeyDown = useCallback(
    (e) => {
      // Do not hijack key events targeting buttons inside the canvas overlays
      if (e.target !== containerRef.current && e.target !== canvasRef.current) {
        return
      }
      const orbitStep = prefersReducedMotion ? 0.18 : 0.12
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault()
          setActiveCameraPreset('custom')
          setCamera(prev => ({ ...prev, yaw: prev.yaw + orbitStep }))
          break
        case 'ArrowRight':
          e.preventDefault()
          setActiveCameraPreset('custom')
          setCamera(prev => ({ ...prev, yaw: prev.yaw - orbitStep }))
          break
        case 'ArrowUp':
          e.preventDefault()
          setActiveCameraPreset('custom')
          setCamera(prev => ({
            ...prev,
            pitch: Math.min(1.52, prev.pitch + orbitStep * 0.85),
          }))
          break
        case 'ArrowDown':
          e.preventDefault()
          setActiveCameraPreset('custom')
          setCamera(prev => ({
            ...prev,
            pitch: Math.max(-1.52, prev.pitch - orbitStep * 0.85),
          }))
          break
        case '+':
        case '=':
          e.preventDefault()
          setCamera(prev => ({
            ...prev,
            zoom: Math.min(2.8, Number((prev.zoom + 0.15).toFixed(3))),
          }))
          break
        case '-':
        case '_':
          e.preventDefault()
          setCamera(prev => ({
            ...prev,
            zoom: Math.max(0.45, Number((prev.zoom - 0.15).toFixed(3))),
          }))
          break
        case '0':
          e.preventDefault()
          selectCameraPreset('isometric')
          break
        case '[':
          e.preventDefault()
          cycleTarget(-1)
          break
        case ']':
          e.preventDefault()
          cycleTarget(1)
          break
        default:
          break
      }
    },
    [cycleTarget, prefersReducedMotion]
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
      if (!prefersReducedMotion) {
        pulsePhaseRef.current += dt * 2.2
      }

      if (autoOrbit && !prefersReducedMotion && !dragRef.current.active) {
        setCamera(prev => ({
          ...prev,
          yaw: prev.yaw + dt * 0.22,
        }))
      }

      const rect = container.getBoundingClientRect()
      const width = Math.max(320, Math.floor(rect.width))
      const height = Math.max(320, Math.floor(rect.height))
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
      const pulse = prefersReducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(pulsePhaseRef.current)
      const labelCandidates = []
      const initialLabelBoxes = []

      // 1. Astral Obsidian Deep Space Background
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        10,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      )
      bgGrad.addColorStop(0, '#0d121d')
      bgGrad.addColorStop(0.45, '#07090f')
      bgGrad.addColorStop(1, '#040507')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, width, height)

      // 2. Rotating 3D Deep-Field Starlight
      for (const star of DEEP_FIELD_STARS) {
        const sp = project3D(star, cam)
        if (!sp.visible) continue
        ctx.fillStyle = hexToRgba(star.color, star.alpha)
        ctx.beginPath()
        ctx.arc(sp.sx, sp.sy, star.size, 0, Math.PI * 2)
        ctx.fill()
      }

      // Project Dodecahedron Faces & Edges early for back-face / front-face depth sorting
      const projectedFaces = showDodecahedron
        ? dodecahedron.faces.map(face => ({
            face,
            poly: projectPolygon3D(face.polygonVertices, cam, face.normal),
            centerProj: project3D(face.center, cam),
          }))
        : []

      // 3. Render BACK-FACING Dodecahedral Pentagonal Faces (behind solar system)
      if (showDodecahedron) {
        const backFaces = projectedFaces
          .filter(f => f.poly.visible && !f.poly.isFrontFacing)
          .sort((a, b) => b.poly.depth - a.poly.depth)

        for (const { face, poly, centerProj } of backFaces) {
          const isSelected =
            resolvedSelectedTarget?.type === 'face' &&
            resolvedSelectedTarget?.item?.id === face.id
          const isVowFace = face.isVowCrown && highlightVowCrown

          ctx.beginPath()
          poly.points.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.sx, pt.sy)
            else ctx.lineTo(pt.sx, pt.sy)
          })
          ctx.closePath()

          const fillAlpha = isSelected
            ? dodecaOpacity * 1.45
            : isVowFace
            ? dodecaOpacity * 1.15
            : dodecaOpacity * 0.45
          ctx.fillStyle = hexToRgba(face.color, fillAlpha)
          ctx.fill()

          ctx.strokeStyle = hexToRgba(
            face.color,
            isSelected ? 0.65 : isVowFace ? 0.42 : 0.16
          )
          ctx.lineWidth = isSelected ? 1.6 : 0.8
          ctx.stroke()

          // Queue back-face watermark label for collision-free rendering
          if (centerProj.visible) {
            labelCandidates.push({
              text: `${face.ring} · ${face.lineage.toUpperCase()}`,
              x: centerProj.sx,
              y: centerProj.sy,
              font: '600 9px "JetBrains Mono", monospace',
              fontSize: 9,
              fillStyle: hexToRgba(face.color, isSelected ? 0.85 : 0.35),
              textAlign: 'center',
              textBaseline: 'middle',
              priority: isSelected ? 100 : 15,
              depth: centerProj.depth,
            })
          }
        }
      }

      // 4. Render 3D Heliocentric Planetary Orbit Rings
      if (showOrbits) {
        for (const planet of sceneData.planets) {
          const pts = planet.orbitPoints
          if (!pts || pts.length < 2) continue
          const isPlanetSelected =
            resolvedSelectedTarget?.type === 'planet' &&
            resolvedSelectedTarget?.item?.name === planet.name

          ctx.beginPath()
          let started = false
          for (let i = 0; i < pts.length; i += 1) {
            const p = project3D(pts[i], cam)
            if (!p.visible) continue
            if (!started) {
              ctx.moveTo(p.sx, p.sy)
              started = true
            } else {
              ctx.lineTo(p.sx, p.sy)
            }
          }
          ctx.strokeStyle = isPlanetSelected
            ? hexToRgba(planet.color, 0.78)
            : hexToRgba(planet.color, 0.24)
          ctx.lineWidth = isPlanetSelected ? 1.8 : 1.0
          ctx.stroke()
        }
      }

      // 5. Render Outer 3D Decagonal Vow Ring & Canonical Gate Wheel
      if (showVowNodes) {
        // Draw Decagonal perimeter circle
        const ringPts = sceneData.perimeterRingPoints || []
        if (ringPts.length > 1) {
          ctx.beginPath()
          let started = false
          for (const pt of ringPts) {
            const p = project3D(pt, cam)
            if (!p.visible) continue
            if (!started) {
              ctx.moveTo(p.sx, p.sy)
              started = true
            } else {
              ctx.lineTo(p.sx, p.sy)
            }
          }
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.26)'
          ctx.lineWidth = 1.2
          ctx.stroke()
        }

        // Vow Crown (0° Aries Vega 160.5 Hz) Luminous Axis Beam from Sun
        if (highlightVowCrown && sceneData.vowCrownNode) {
          const sunP = project3D(sceneData.sun, cam)
          const vowP = project3D(sceneData.vowCrownNode, cam)
          if (sunP.visible && vowP.visible) {
            ctx.save()
            const axisGrad = ctx.createLinearGradient(sunP.sx, sunP.sy, vowP.sx, vowP.sy)
            axisGrad.addColorStop(0, 'rgba(245, 208, 97, 0.15)')
            axisGrad.addColorStop(0.5, 'rgba(100, 223, 223, 0.35)')
            axisGrad.addColorStop(1, 'rgba(100, 223, 223, 0.85)')
            ctx.strokeStyle = axisGrad
            ctx.lineWidth = 1.8 + pulse * 0.7
            ctx.setLineDash([5, 4])
            ctx.beginPath()
            ctx.moveTo(sunP.sx, sunP.sy)
            ctx.lineTo(vowP.sx, vowP.sy)
            ctx.stroke()
            ctx.restore()
          }
        }

        // Also draw 27° Sagittarius Canonical Vow Crown Axis when Canonical or Both is active
        if (
          highlightVowCrown &&
          (wheelAnchorMode === 'canonical' || wheelAnchorMode === 'both') &&
          sceneData.vowCrownGate
        ) {
          const sunP = project3D(sceneData.sun, cam)
          const gateP = project3D(sceneData.vowCrownGate, cam)
          if (sunP.visible && gateP.visible) {
            ctx.save()
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)'
            ctx.lineWidth = 1.5
            ctx.setLineDash([3, 4])
            ctx.beginPath()
            ctx.moveTo(sunP.sx, sunP.sy)
            ctx.lineTo(gateP.sx, gateP.sy)
            ctx.stroke()
            ctx.restore()
          }
        }
      }

      // 6. Render 3D Decagonal Chord Beams Across the Solar System
      if (showChords && visibleChords.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = 'screen'
        // Limit visual density to top 28 tightest chords while highlighting any selected chord
        const drawChords = visibleChords.slice(0, 28)
        for (const chord of drawChords) {
          const p1 = project3D(chord.first, cam)
          const p2 = project3D(chord.second, cam)
          if (!p1.visible || !p2.visible) continue

          const isSelectedChord =
            (resolvedSelectedTarget?.type === 'chord' &&
              resolvedSelectedTarget?.item?.id === chord.id) ||
            (resolvedSelectedTarget?.type === 'planet' &&
              (chord.first.name === resolvedSelectedTarget.item.name ||
                chord.second.name === resolvedSelectedTarget.item.name)) ||
            (resolvedSelectedTarget?.type === 'glyph' &&
              (chord.first.name === resolvedSelectedTarget.item.name ||
                chord.second.name === resolvedSelectedTarget.item.name))

          const vis = CHORD_VISUALS[chord.aspect] || CHORD_VISUALS.Vow
          const isUltra = chord.orb <= 0.08

          ctx.save()
          ctx.setLineDash(vis.dash || [])
          ctx.strokeStyle = hexToRgba(
            vis.color,
            isSelectedChord ? 0.95 : isUltra ? 0.72 : 0.38
          )
          ctx.lineWidth = isSelectedChord ? 2.4 : isUltra ? 1.7 : 1.05
          ctx.beginPath()
          ctx.moveTo(p1.sx, p1.sy)
          ctx.lineTo(p2.sx, p2.sy)
          ctx.stroke()

          // Midpoint jewel for ultra-tight <= 0.08° or selected chords (e.g., Saturn × Vesta 0.01°, Venus × Hypatia 0.04°)
          if (isUltra || isSelectedChord) {
            const mid = project3D(chord.midpoint, cam)
            if (mid.visible) {
              ctx.setLineDash([])
              ctx.fillStyle = vis.color
              ctx.beginPath()
              ctx.arc(mid.sx, mid.sy, isSelectedChord ? 3.5 : 2.2, 0, Math.PI * 2)
              ctx.fill()
            }
          }
          ctx.restore()
        }
        ctx.restore()
      }

      // 7. Render Glowing Orbital Tethers for Planet × Glyph Conjunctions (<= 3°)
      if (showTethers && showGlyphs && sceneData.conjunctions) {
        ctx.save()
        ctx.globalCompositeOperation = 'screen'
        for (const conj of sceneData.conjunctions) {
          const pPlanet = project3D(conj.planetPosition, cam)
          const pGlyph = project3D(conj.glyphPosition, cam)
          if (!pPlanet.visible || !pGlyph.visible) continue

          const isTight = conj.orb <= 1.0
          const isHighlighted =
            (resolvedSelectedTarget?.type === 'planet' &&
              resolvedSelectedTarget.item.name === conj.planetName) ||
            (resolvedSelectedTarget?.type === 'glyph' &&
              resolvedSelectedTarget.item.seat === conj.glyphSeat)

          const grad = ctx.createLinearGradient(pPlanet.sx, pPlanet.sy, pGlyph.sx, pGlyph.sy)
          grad.addColorStop(0, hexToRgba(conj.planetColor, isHighlighted ? 0.95 : isTight ? 0.75 : 0.45))
          grad.addColorStop(1, hexToRgba('#f5d77f', isHighlighted ? 0.95 : isTight ? 0.65 : 0.35))

          ctx.strokeStyle = grad
          ctx.lineWidth = isHighlighted ? 2.2 : isTight ? 1.5 : 0.95
          ctx.beginPath()
          ctx.moveTo(pPlanet.sx, pPlanet.sy)
          ctx.lineTo(pGlyph.sx, pGlyph.sy)
          ctx.stroke()
        }
        ctx.restore()
      }

      // 8. Build Unified Depth-Sorted Queue for 3D Renderables:
      //    Sun + 9 Planets + 105 Codex Glyphs + 10 Decagonal Nodes + 10 Canonical Gates
      const renderQueue = []

      // 8A. Sun
      const sunProj = project3D(sceneData.sun, cam)
      if (sunProj.visible) {
        renderQueue.push({
          kind: 'sun',
          depth: sunProj.depth,
          proj: sunProj,
          item: sceneData.sun,
        })
      }

      // 8B. 9 Heliocentric Planets
      for (const planet of sceneData.planets) {
        const proj = project3D(planet, cam)
        if (!proj.visible) continue
        renderQueue.push({
          kind: 'planet',
          depth: proj.depth,
          proj,
          item: planet,
        })
      }

      // 8C. 105 Measured Codex Glyphs
      if (showGlyphs) {
        for (const glyph of sceneData.glyphs) {
          const proj = project3D(glyph, cam)
          if (!proj.visible) continue
          renderQueue.push({
            kind: 'glyph',
            depth: proj.depth,
            proj,
            item: glyph,
          })
        }
      }

      // 8D. 10 Decagonal Nodes (0° Aries Vow Crown anchor)
      if (showVowNodes && (wheelAnchorMode === 'decagonal' || wheelAnchorMode === 'both')) {
        for (const node of sceneData.decagonalNodes) {
          const proj = project3D(node, cam)
          if (!proj.visible) continue
          renderQueue.push({
            kind: 'node',
            depth: proj.depth,
            proj,
            item: node,
          })
        }
      }

      // 8E. 10 Canonical Gates (27° Sagittarius Vow Crown anchor)
      if (showVowNodes && (wheelAnchorMode === 'canonical' || wheelAnchorMode === 'both')) {
        for (const gate of sceneData.canonicalGates) {
          const proj = project3D(gate, cam)
          if (!proj.visible) continue
          renderQueue.push({
            kind: 'gate',
            depth: proj.depth,
            proj,
            item: gate,
          })
        }
      }

      // Painter's Algorithm: sort farthest to nearest
      renderQueue.sort((a, b) => b.depth - a.depth)

      for (const entry of renderQueue) {
        const { kind, proj, item } = entry

        if (kind === 'sun') {
          const r = Math.max(10, item.sphereRadius * proj.scale)
          // Multi-layered pulsing solar corona
          const coronaR = r * (3.4 + pulse * 0.55)
          const corona = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.2, proj.sx, proj.sy, coronaR)
          corona.addColorStop(0, '#fffbeb')
          corona.addColorStop(0.25, '#f5d061')
          corona.addColorStop(0.55, 'rgba(212, 175, 55, 0.32)')
          corona.addColorStop(1, 'rgba(212, 175, 55, 0)')
          ctx.fillStyle = corona
          ctx.beginPath()
          ctx.arc(proj.sx, proj.sy, coronaR, 0, Math.PI * 2)
          ctx.fill()

          // Solar core sphere
          ctx.fillStyle = '#fff3c4'
          ctx.beginPath()
          ctx.arc(proj.sx, proj.sy, r, 0, Math.PI * 2)
          ctx.fill()

          const sunFontSize = Math.max(10, Math.round(r * 1.05))
          ctx.fillStyle = '#060709'
          ctx.font = `bold ${sunFontSize}px system-ui`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('☉', proj.sx, proj.sy + 0.5)
          initialLabelBoxes.push(
            computeLabelBox({
              x: proj.sx,
              y: proj.sy + 0.5,
              textWidth: ctx.measureText('☉').width,
              fontSize: sunFontSize,
              textAlign: 'center',
              textBaseline: 'middle',
              padX: 6,
              padY: 4,
            })
          )
        } else if (kind === 'planet') {
          const r = Math.max(4.2, item.sphereRadius * proj.scale)
          const isSelected =
            resolvedSelectedTarget?.type === 'planet' &&
            resolvedSelectedTarget?.item?.name === item.name
          const isHovered =
            hoveredTarget?.type === 'planet' && hoveredTarget?.item?.name === item.name

          // 3D Tilted Rings for Saturn & Uranus
          if (item.hasRings) {
            const ringSteps = 44
            const tiltRad = (item.ringTiltDeg * Math.PI) / 180
            const cosT = Math.cos(tiltRad)
            const sinT = Math.sin(tiltRad)
            for (const ringR of [item.ringInnerRadius, (item.ringInnerRadius + item.ringOuterRadius) * 0.5, item.ringOuterRadius]) {
              ctx.beginPath()
              for (let s = 0; s <= ringSteps; s += 1) {
                const a = (s / ringSteps) * Math.PI * 2
                const rx = ringR * Math.cos(a)
                const rz = ringR * Math.sin(a) * cosT
                const ry = ringR * Math.sin(a) * sinT
                const rp = project3D({ x: item.x + rx, y: item.y + ry, z: item.z + rz }, cam)
                if (s === 0) ctx.moveTo(rp.sx, rp.sy)
                else ctx.lineTo(rp.sx, rp.sy)
              }
              ctx.strokeStyle = hexToRgba(item.color, 0.55)
              ctx.lineWidth = 1.15
              ctx.stroke()
            }
          }

          // Planetary outer bloom halo
          const haloR = r * (isSelected || isHovered ? 3.2 : 2.3)
          const halo = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.3, proj.sx, proj.sy, haloR)
          halo.addColorStop(0, hexToRgba(item.color, 0.65))
          halo.addColorStop(1, hexToRgba(item.color, 0))
          ctx.fillStyle = halo
          ctx.beginPath()
          ctx.arc(proj.sx, proj.sy, haloR, 0, Math.PI * 2)
          ctx.fill()

          // 3D Lit Planetary Sphere
          const sphereGrad = ctx.createRadialGradient(
            proj.sx - r * 0.32,
            proj.sy - r * 0.32,
            r * 0.1,
            proj.sx,
            proj.sy,
            r
          )
          sphereGrad.addColorStop(0, '#ffffff')
          sphereGrad.addColorStop(0.35, item.color)
          sphereGrad.addColorStop(1, '#090d16')
          ctx.fillStyle = sphereGrad
          ctx.beginPath()
          ctx.arc(proj.sx, proj.sy, r, 0, Math.PI * 2)
          ctx.fill()

          if (isSelected || isHovered) {
            ctx.strokeStyle = '#f5d77f'
            ctx.lineWidth = 1.6
            ctx.beginPath()
            ctx.arc(proj.sx, proj.sy, r + 3.5, 0, Math.PI * 2)
            ctx.stroke()
          }

          // Queue Planet Symbol & Label + Top Conjunct Glyph Badge for collision-free rendering
          labelCandidates.push({
            text: `${item.symbol} ${item.name}`,
            x: proj.sx + r + 5,
            y: proj.sy - 4,
            font: '600 11px "JetBrains Mono", monospace',
            fontSize: 11,
            fillStyle: isSelected ? '#f5d77f' : '#f1ede2',
            textAlign: 'left',
            textBaseline: 'middle',
            priority: isSelected ? 100 : isHovered ? 90 : 70,
            depth: proj.depth,
          })

          if (item.contacts && item.contacts.length > 0) {
            const topContact = item.contacts[0]
            labelCandidates.push({
              text: `× ${topContact.glyphName} ${topContact.orbLabel}`,
              x: proj.sx + r + 5,
              y: proj.sy + 13,
              font: '500 9.5px "JetBrains Mono", monospace',
              fontSize: 9.5,
              fillStyle: hexToRgba(item.color, 0.9),
              textAlign: 'left',
              textBaseline: 'middle',
              priority: isSelected ? 85 : isHovered ? 82 : 60,
              depth: proj.depth + 0.01,
            })
          }
        } else if (kind === 'glyph') {
          const isConjunct = Boolean(item.hostPlanet)
          const isSelected =
            resolvedSelectedTarget?.type === 'glyph' &&
            resolvedSelectedTarget?.item?.seat === item.seat
          const isHovered =
            hoveredTarget?.type === 'glyph' && hoveredTarget?.item?.seat === item.seat
          const isFaceMember =
            resolvedSelectedTarget?.type === 'face' &&
            resolvedSelectedTarget?.item?.groupIndex === item.groupIndex

          const dotR = isSelected || isHovered
            ? 4.6
            : isConjunct
            ? 3.1
            : isFaceMember
            ? 2.8
            : 1.9

          // Vertical inclination stem to the X-Z ecliptic plane for high-inclination or selected glyphs
          if (isSelected || isHovered || isConjunct || Math.abs(item.latitude) >= 12) {
            const basePt = eclipticTo3D(item.longitude, 0, item.displayRadius)
            const baseProj = project3D(basePt, cam)
            if (baseProj.visible) {
              ctx.strokeStyle = hexToRgba(item.lineageColor, isSelected ? 0.65 : 0.25)
              ctx.lineWidth = 0.8
              ctx.beginPath()
              ctx.moveTo(baseProj.sx, baseProj.sy)
              ctx.lineTo(proj.sx, proj.sy)
              ctx.stroke()
            }
          }

          if (isConjunct || isSelected || isHovered || isFaceMember) {
            const glowR = dotR * 2.8
            const gGrad = ctx.createRadialGradient(proj.sx, proj.sy, 0.5, proj.sx, proj.sy, glowR)
            gGrad.addColorStop(0, hexToRgba(item.lineageColor, 0.7))
            gGrad.addColorStop(1, hexToRgba(item.lineageColor, 0))
            ctx.fillStyle = gGrad
            ctx.beginPath()
            ctx.arc(proj.sx, proj.sy, glowR, 0, Math.PI * 2)
            ctx.fill()
          }

          ctx.fillStyle = isSelected ? '#ffffff' : item.lineageColor
          ctx.beginPath()
          ctx.arc(proj.sx, proj.sy, dotR, 0, Math.PI * 2)
          ctx.fill()

          // Queue label for conjunct glyphs (orb <= 1.25°), hovered, or selected glyphs
          if (isSelected || isHovered || (isConjunct && item.hostOrb <= 1.25)) {
            labelCandidates.push({
              text: `${item.name}${isConjunct ? ` (${item.hostOrbLabel})` : ''}`,
              x: proj.sx + dotR + 4,
              y: proj.sy,
              font: `${isSelected ? '600 10.5px' : '500 9px'} "JetBrains Mono", monospace`,
              fontSize: isSelected ? 10.5 : 9,
              fillStyle: isSelected ? '#f5d77f' : '#e2ded3',
              textAlign: 'left',
              textBaseline: 'middle',
              priority: isSelected ? 100 : isHovered ? 90 : 45,
              depth: proj.depth,
            })
          }
        } else if (kind === 'node' || kind === 'gate') {
          const isVow = item.isVowCrown
          const isCanonical = kind === 'gate'
          const isSelected =
            resolvedSelectedTarget?.type === kind &&
            (isCanonical
              ? resolvedSelectedTarget?.item?.gate === item.gate
              : resolvedSelectedTarget?.item?.index === item.index)
          const isHovered =
            hoveredTarget?.type === kind &&
            (isCanonical
              ? hoveredTarget?.item?.gate === item.gate
              : hoveredTarget?.item?.index === item.index)

          const nodeColor = isVow ? '#64dfdf' : item.color || '#d4af37'
          const r = isVow ? 7.2 + pulse * 1.5 : isSelected || isHovered ? 6.2 : 4.5

          // Radiant Vow Crown Halo
          if (isVow && highlightVowCrown) {
            const vowHaloR = r * (3.6 + pulse * 0.8)
            const vowGrad = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.2, proj.sx, proj.sy, vowHaloR)
            vowGrad.addColorStop(0, 'rgba(100, 223, 223, 0.9)')
            vowGrad.addColorStop(0.45, 'rgba(212, 175, 55, 0.45)')
            vowGrad.addColorStop(1, 'rgba(100, 223, 223, 0)')
            ctx.fillStyle = vowGrad
            ctx.beginPath()
            ctx.arc(proj.sx, proj.sy, vowHaloR, 0, Math.PI * 2)
            ctx.fill()
          }

          // Diamond / Octagram marker for Vow Nodes & Gates
          ctx.save()
          ctx.translate(proj.sx, proj.sy)
          ctx.rotate(isCanonical ? Math.PI / 4 : 0)
          ctx.fillStyle = isSelected ? '#ffffff' : nodeColor
          ctx.strokeStyle = isVow ? '#f5d77f' : '#060709'
          ctx.lineWidth = isVow ? 1.8 : 1.1
          ctx.beginPath()
          ctx.moveTo(0, -r)
          ctx.lineTo(r, 0)
          ctx.lineTo(0, r)
          ctx.lineTo(-r, 0)
          ctx.closePath()
          ctx.fill()
          ctx.stroke()
          ctx.restore()

          // Queue Node / Gate Label for collision-free rendering
          const title = isVow
            ? `★ VOW CROWN · VEGA (${isCanonical ? '27° SAG' : '0° ARI'} · 160.5 Hz)`
            : isCanonical
            ? `G${item.gate} ${item.name} (${item.lineage})`
            : `N${item.index} ${item.gate} · ${item.lineage}`

          const alignRight = proj.sx < width * 0.5
          const offsetX = alignRight ? -(r + 6) : r + 6
          labelCandidates.push({
            text: title,
            x: proj.sx + offsetX,
            y: proj.sy,
            font: `${isVow || isSelected ? '700 10.5px' : '600 9.5px'} "JetBrains Mono", monospace`,
            fontSize: isVow || isSelected ? 10.5 : 9.5,
            fillStyle: isVow ? '#64dfdf' : isSelected ? '#f5d77f' : '#d4af37',
            textAlign: alignRight ? 'right' : 'left',
            textBaseline: 'middle',
            priority: isSelected ? 100 : isHovered ? 90 : isVow ? 80 : 50,
            depth: proj.depth,
          })
        }
      }

      // 9. Render FRONT-FACING Dodecahedral Pentagonal Faces, 30 Edges & 20 Vertices
      if (showDodecahedron) {
        const frontFaces = projectedFaces
          .filter(f => f.poly.visible && f.poly.isFrontFacing)
          .sort((a, b) => b.poly.depth - a.poly.depth)

        for (const { face, poly, centerProj } of frontFaces) {
          const isSelected =
            resolvedSelectedTarget?.type === 'face' &&
            resolvedSelectedTarget?.item?.id === face.id
          const isHovered =
            hoveredTarget?.type === 'face' && hoveredTarget?.item?.id === face.id
          const isVowFace = face.isVowCrown && highlightVowCrown

          ctx.beginPath()
          poly.points.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.sx, pt.sy)
            else ctx.lineTo(pt.sx, pt.sy)
          })
          ctx.closePath()

          const alpha = isSelected
            ? Math.min(0.42, dodecaOpacity * 2.1)
            : isHovered
            ? Math.min(0.32, dodecaOpacity * 1.6)
            : isVowFace
            ? dodecaOpacity * 1.25
            : dodecaOpacity * 0.72
          ctx.fillStyle = hexToRgba(face.color, alpha)
          ctx.fill()

          // Queue Pentagonal Face Center Emblem & Braided Lineage Label
          if (centerProj.visible) {
            const labelPrefix =
              face.ring === 'Z'
                ? 'ZENITH · POLARIS'
                : face.ring === 'N'
                ? 'NADIR · GALACTIC CORE'
                : `${face.ring}: ${face.lineage.toUpperCase()} · ${face.gate.toUpperCase()}`

            labelCandidates.push({
              text: labelPrefix,
              x: centerProj.sx,
              y: centerProj.sy,
              font: `${isSelected || isVowFace ? '700 10px' : '600 9px'} "JetBrains Mono", monospace`,
              fontSize: isSelected || isVowFace ? 10 : 9,
              fillStyle: hexToRgba(
                face.color,
                isSelected || isHovered || isVowFace ? 0.96 : 0.72
              ),
              textAlign: 'center',
              textBaseline: 'middle',
              priority: isSelected ? 100 : isHovered ? 90 : isVowFace ? 35 : 30,
              depth: centerProj.depth,
            })
          }
        }

        // 30 Golden / Cyan Dodecahedral Edges
        for (const edge of dodecahedron.edges) {
          const p1 = project3D(edge.start, cam)
          const p2 = project3D(edge.end, cam)
          if (!p1.visible || !p2.visible) continue

          const touchesSelectedFace =
            resolvedSelectedTarget?.type === 'face' &&
            edge.faces.includes(resolvedSelectedTarget.item.ring)

          ctx.strokeStyle = touchesSelectedFace
            ? '#f5d77f'
            : edge.touchesVowCrown && highlightVowCrown
            ? 'rgba(100, 223, 223, 0.72)'
            : 'rgba(212, 175, 55, 0.36)'
          ctx.lineWidth = touchesSelectedFace ? 2.1 : edge.touchesVowCrown ? 1.5 : 1.0
          ctx.beginPath()
          ctx.moveTo(p1.sx, p1.sy)
          ctx.lineTo(p2.sx, p2.sy)
          ctx.stroke()
        }

        // 20 Sacred Dodecahedral Vertices
        for (const v of dodecahedron.vertices) {
          const vp = project3D(v, cam)
          if (!vp.visible) continue
          const touchesVow = v.faces.includes('I')
          ctx.fillStyle = touchesVow && highlightVowCrown ? '#64dfdf' : '#d4af37'
          ctx.beginPath()
          ctx.arc(vp.sx, vp.sy, touchesVow ? 2.6 : 1.9, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // 10. Priority-Ranked 2D Bounding-Box Culled Label Pass (0 pairwise collisions)
      const measuredCandidates = labelCandidates.map(c => {
        ctx.font = c.font
        return {
          ...c,
          textWidth: ctx.measureText(c.text).width,
        }
      })
      const placedLabels = cullOverlappingLabels(measuredCandidates, {
        width,
        height,
        initialBoxes: initialLabelBoxes,
        margin: 6,
        padX: 6,
        padY: 4,
      })
      for (const lbl of placedLabels) {
        ctx.font = lbl.font
        ctx.fillStyle = lbl.fillStyle
        ctx.textAlign = lbl.textAlign
        ctx.textBaseline = lbl.textBaseline
        ctx.fillText(lbl.text, lbl.x, lbl.y)
      }

      ctx.restore()
      if (!prefersReducedMotion || isPlayingTime || dragRef.current.active) {
        animationFrameId = requestAnimationFrame(renderScene)
      }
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
    prefersReducedMotion,
    isPlayingTime,
    camera,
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
      className="space-y-2.5 lg:space-y-5 text-[#141413]"
    >
      {/* Top Command Deck: Compact Collapsible Mobile Bar + Full Desktop Command Deck */}
      <div
        data-orrery-command-deck
        className="rounded-md border border-[#c9c6be] bg-white p-2.5 sm:p-4 lg:p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
      >
        {/* Compact Mobile Summary Header (visible below lg) */}
        <div className="lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-serif text-[17px] leading-tight font-medium text-[#141413] whitespace-nowrap">
              Solar Soul Root Orrery
            </h1>
            <button
              type="button"
              onClick={() => setMobileControlsOpen(open => !open)}
              aria-expanded={mobileControlsOpen}
              aria-controls="orrery-sky-time-controls"
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded border border-[#0037b0]/60 bg-white hover:bg-[#e9eefb] text-[10px] font-mono font-medium text-[#0037b0] transition-colors cursor-pointer"
            >
              <span>Sky &amp; Time Controls</span>
              {mobileControlsOpen ? (
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0]">
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {activePreset ? activePreset.shortLabel : 'Custom Epoch'} · {formatUtcTimestamp(orreryIso)}
              </span>
            </span>
          </div>
        </div>

        {/* Collapsible Sky Presets, Playback Controls, and Epoch Scrubber (open by default on lg+) */}
        <div
          id="orrery-sky-time-controls"
          className={
            mobileControlsOpen
              ? 'block mt-3 pt-3 border-t border-[#dfdcd4] lg:mt-0 lg:pt-0 lg:border-t-0'
              : 'hidden lg:block'
          }
        >
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 lg:gap-4 pb-3 lg:pb-4 border-b border-[#dfdcd4]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10.5px] font-mono uppercase tracking-wider border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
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
              <h1 className="hidden lg:block font-serif text-2xl sm:text-3xl font-medium text-[#141413] mt-2">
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
          <div className="pt-3 lg:pt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4">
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

            {/* Continuous Time Scrubber Slider — stacked full-width below sm, single row on sm+ */}
            <div className="w-full flex-1 lg:max-w-xl grid grid-cols-[1fr_auto] sm:flex sm:items-center gap-x-2 gap-y-2 sm:gap-3">
              <label
                htmlFor="orrery-epoch-scrubber"
                className="text-[11px] font-mono text-[#5e606e] whitespace-nowrap flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5 text-[#0037b0]" />
                Scrub Epoch:
              </label>
              <span className="justify-self-end sm:order-3 text-[11px] sm:text-xs font-mono text-[#0037b0] font-medium whitespace-nowrap px-2 sm:px-2.5 py-0.5 sm:py-1 rounded border border-[#b8c8ef] bg-[#e9eefb]">
                {formatUtcTimestamp(orreryIso)}
              </span>
              <input
                id="orrery-epoch-scrubber"
                type="range"
                min="-365"
                max="365"
                step="1"
                value={scrubDaysOffset}
                onChange={handleScrubberChange}
                aria-label="Orbital Time Scrubber"
                className="col-span-2 sm:order-2 w-full accent-[#0037b0] cursor-pointer"
              />
            </div>
          </div>
          <p className="text-[11px] font-mono text-[#5e606e] mt-2.5">
            Timeline scrubbing shows planets between epochs; minor-body markers appear only at stored JPL anchors. Use Set the Sky for measured positions.
          </p>
        </div>
      </div>

      {/* Main 3D Viewport + Side Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Left 8 Columns: Dedicated Dark Astronomical Eyepiece Viewport + Light Layer Controls */}
        <div className="lg:col-span-8 space-y-2.5 lg:space-y-4">
          {/* 3D Canvas Eyepiece Container — intentionally dark deep-space optical field */}
          <div
            ref={containerRef}
            tabIndex={0}
            role="application"
            aria-label="Interactive 3D heliocentric solar system and dodecahedral vow lattice. Use arrow keys to orbit, plus and minus to zoom, 0 to reset view, and left or right brackets to cycle celestial targets."
            onKeyDown={handleCanvasKeyDown}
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
            className="relative w-full min-h-[360px] h-[52vh] sm:h-[70vh] sm:min-h-[520px] rounded-md border border-[#1f2433] bg-[#060709] overflow-hidden shadow-[0_12px_36px_rgba(20,20,19,0.16)] select-none cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0037b0] focus-visible:ring-offset-2"
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
            />

            {/* Top-Left Camera Preset & Auto-Orbit Bar */}
            <div
              className="absolute top-2.5 left-2.5 right-14 z-20 flex flex-wrap items-center gap-1 sm:gap-1.5 pointer-events-auto"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              {Object.values(CAMERA_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectCameraPreset(preset.id)}
                  className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded text-[10px] sm:text-[11px] font-mono border backdrop-blur-md transition-colors cursor-pointer ${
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
                className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded text-[10px] sm:text-[11px] font-mono border backdrop-blur-md transition-colors cursor-pointer ${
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
              className="absolute top-3 right-3 z-20 flex flex-col gap-1 p-1 rounded border border-white/15 bg-[#0a0d14]/88 backdrop-blur-md"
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

            {/* Live Hover Telemetry Pill */}
            {hoveredTarget && (
              <div className="absolute bottom-3 left-3 z-20 pointer-events-none px-3 py-1.5 rounded border border-[#e0b84c]/50 bg-[#0a0d14]/92 backdrop-blur-md text-xs font-mono text-[#faf8f4] shadow-md">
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

          {/* Relocated Light Sacred Geometry Layer Toggles & Keyboard-Accessible Target Stepper */}
          <div
            data-orrery-layer-strip
            aria-label="Sacred Geometry Layers and Target Selection"
            className="rounded-md border border-[#c9c6be] bg-white p-2 sm:p-4 shadow-[0_4px_20px_rgba(20,20,19,0.04)] space-y-1.5 sm:space-y-2.5 scroll-mb-28"
          >
            <div
              role="group"
              aria-label="Geometry Layer Toggles"
              className="flex flex-wrap items-center gap-1 sm:gap-1.5"
            >
              <button
                type="button"
                aria-pressed={showDodecahedron}
                onClick={() => setShowDodecahedron(v => !v)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-mono border transition-colors cursor-pointer ${
                  showDodecahedron
                    ? 'border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-medium'
                    : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:border-[#0037b0] hover:text-[#141413]'
                }`}
              >
                <Hexagon className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                12-Face Dodecahedron
              </button>

              <button
                type="button"
                aria-pressed={showVowNodes}
                onClick={() => setShowVowNodes(v => !v)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-mono border transition-colors cursor-pointer ${
                  showVowNodes
                    ? 'border-[#a5d8e0] bg-[#edf8fa] text-[#0e7490] font-medium'
                    : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:border-[#0e7490] hover:text-[#141413]'
                }`}
              >
                <Compass className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                10 Vow Nodes
              </button>

              <button
                type="button"
                onClick={() =>
                  setWheelAnchorMode(m =>
                    m === 'decagonal' ? 'canonical' : m === 'canonical' ? 'both' : 'decagonal'
                  )
                }
                className="inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-mono border border-[#dfdcd4] bg-[#faf8f4] text-[#343438] hover:border-[#0037b0] hover:bg-white transition-colors cursor-pointer"
                title="Switch between 0° Aries Decagonal Vow Wheel, 27° Sagittarius Canonical Gate Wheel, or Both"
              >
                Wheel:{' '}
                <span className="text-[#0037b0] font-semibold">
                  {wheelAnchorMode === 'decagonal'
                    ? '0° Aries Decagon'
                    : wheelAnchorMode === 'canonical'
                    ? '27° Sag Gates'
                    : 'Dual Wheel'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={showChords}
                onClick={() => setShowChords(v => !v)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-mono border transition-colors cursor-pointer ${
                  showChords
                    ? 'border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-medium'
                    : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:border-[#0037b0] hover:text-[#141413]'
                }`}
              >
                5 Chords ({visibleChords.length})
              </button>

              <button
                type="button"
                aria-pressed={showGlyphs}
                onClick={() => setShowGlyphs(v => !v)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[11px] font-mono border transition-colors cursor-pointer ${
                  showGlyphs
                    ? 'border-[#c9c6be] bg-[#f3f0ea] text-[#141413] font-medium'
                    : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:border-[#0037b0] hover:text-[#141413]'
                }`}
              >
                105 Glyphs<span className="hidden sm:inline">&nbsp;&amp; Tethers</span>
              </button>
            </div>

            {/* Keyboard-Accessible Target Stepper Row + ARIA Live Status */}
            <div className="pt-1.5 sm:pt-2.5 border-t border-[#dfdcd4] flex items-center justify-between gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => cycleTarget(-1)}
                className="shrink-0 inline-flex items-center gap-0.5 sm:gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white text-[10px] sm:text-[11px] font-mono font-medium text-[#141413] transition-colors cursor-pointer"
                aria-label="Previous celestial target"
              >
                <ChevronLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                <span>Prev</span>
                <span className="hidden sm:inline">Target</span>
              </button>

              <div
                aria-live="polite"
                aria-atomic="true"
                data-orrery-live-region
                className="min-w-0 flex-1 text-center font-mono text-[10px] sm:text-[11px] font-semibold text-[#0037b0] bg-[#e9eefb] border border-[#b8c8ef] px-2 sm:px-2.5 py-1 rounded truncate"
              >
                Selected: {selectedTargetSummary.shortLabel}
                <span className="sr-only"> — {selectedTargetSummary.announcement}</span>
              </div>

              <button
                type="button"
                onClick={() => cycleTarget(1)}
                className="shrink-0 inline-flex items-center gap-0.5 sm:gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white text-[10px] sm:text-[11px] font-mono font-medium text-[#141413] transition-colors cursor-pointer"
                aria-label="Next celestial target"
              >
                <span>Next</span>
                <span className="hidden sm:inline">Target</span>
                <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              </button>
            </div>

            <p className="hidden sm:block text-[10px] font-mono text-[#5e606e]">
              Keyboard (focus 3D view): Arrows orbit · + / − zoom · 0 reset · [ / ] cycle targets
            </p>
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
