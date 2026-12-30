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
  ChevronLeft,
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

// Strict priority order for unified 2D canvas label decluttering (lower = higher priority)
const LABEL_PRIORITY = {
  HOVERED: 10,
  SELECTED: 15,
  VOW_CROWN: 20,
  PLANET: 30,
  NODE_GATE: 40,
  GLYPH: 50,
  FACE: 60,
}

function rectsOverlap(a, b, gap = 2) {
  return (
    a.x - gap < b.x + b.w &&
    a.x + a.w + gap > b.x &&
    a.y - gap < b.y + b.h &&
    a.y + a.h + gap > b.y
  )
}

function measureTextCached(ctx, font, text, cache) {
  const key = `${font}|${text}`
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  ctx.font = font
  const w = ctx.measureText(text).width
  if (cache.size > 600) cache.clear()
  cache.set(key, w)
  return w
}

function buildLabelCandidateOffsets(preferRight, markerRadius, isHighPriority) {
  const r = Math.max(4, markerRadius)
  const nearX = r + 8
  const nearY = r + 8
  const diagX = Math.round(r * 0.75 + 10)
  const diagY = Math.round(r * 0.75 + 11)

  const rightFirst = [
    { dx: nearX, dy: 0, align: 'left' },
    { dx: diagX, dy: -diagY, align: 'left' },
    { dx: diagX, dy: diagY, align: 'left' },
    { dx: 0, dy: -(nearY + 6), align: 'center' },
    { dx: 0, dy: nearY + 6, align: 'center' },
    { dx: -nearX, dy: 0, align: 'right' },
    { dx: -diagX, dy: -diagY, align: 'right' },
    { dx: -diagX, dy: diagY, align: 'right' },
  ]
  const leftFirst = [
    { dx: -nearX, dy: 0, align: 'right' },
    { dx: -diagX, dy: -diagY, align: 'right' },
    { dx: -diagX, dy: diagY, align: 'right' },
    { dx: 0, dy: -(nearY + 6), align: 'center' },
    { dx: 0, dy: nearY + 6, align: 'center' },
    { dx: nearX, dy: 0, align: 'left' },
    { dx: diagX, dy: -diagY, align: 'left' },
    { dx: diagX, dy: diagY, align: 'left' },
  ]

  const primary = preferRight ? rightFirst : leftFirst
  if (!isHighPriority) return primary

  const farX = r + 24
  const farY = r + 22
  const farDiagX = r + 20
  const farDiagY = r + 18
  const secondaryRight = [
    { dx: farDiagX, dy: -farDiagY, align: 'left' },
    { dx: farDiagX, dy: farDiagY, align: 'left' },
    { dx: farX, dy: 0, align: 'left' },
    { dx: 0, dy: -(farY + 7), align: 'center' },
    { dx: 0, dy: farY + 7, align: 'center' },
    { dx: -farDiagX, dy: -farDiagY, align: 'right' },
    { dx: -farDiagX, dy: farDiagY, align: 'right' },
    { dx: -farX, dy: 0, align: 'right' },
  ]
  const secondaryLeft = [
    { dx: -farDiagX, dy: -farDiagY, align: 'right' },
    { dx: -farDiagX, dy: farDiagY, align: 'right' },
    { dx: -farX, dy: 0, align: 'right' },
    { dx: 0, dy: -(farY + 7), align: 'center' },
    { dx: 0, dy: farY + 7, align: 'center' },
    { dx: farDiagX, dy: -farDiagY, align: 'left' },
    { dx: farDiagX, dy: farDiagY, align: 'left' },
    { dx: farX, dy: 0, align: 'left' },
  ]

  return [...primary, ...(preferRight ? secondaryRight : secondaryLeft)]
}

function layoutAndRenderLabels(ctx, candidates, bounds, widthCache, keepOutBoxes = []) {
  const { minX, maxX, minY, maxY, width, height } = bounds
  if (maxX - minX < 60 || maxY - minY < 40) {
    return { count: 0, overlaps: 0, clipped: 0 }
  }

  // Strict priority ranking; ties broken by nearer 3D depth
  const sorted = [...candidates].sort((a, b) => a.priority - b.priority || a.depth - b.depth)
  const placed = []

  for (const c of sorted) {
    // Skip anchors well outside the canvas
    if (c.ax < -28 || c.ax > width + 28 || c.ay < -28 || c.ay > height + 28) continue
    // Suppress lower-priority markers hidden behind the open right inspector drawer
    if (c.priority >= LABEL_PRIORITY.NODE_GATE && c.ax > maxX + 10) continue

    const line1W = measureTextCached(ctx, c.font, c.text, widthCache)
    const line2W = c.subtext ? measureTextCached(ctx, c.subFont, c.subtext, widthCache) : 0
    const textW = Math.ceil(Math.max(line1W, line2W))
    const line1H = c.lineHeight || 13
    const textH = c.subtext ? line1H + 12 : line1H
    const padX = c.pill ? 6 : 4
    const padY = c.pill ? 3 : 2
    const boxW = Math.min(maxX - minX, textW + padX * 2)
    const boxH = textH + padY * 2

    // Prefer left side if placing to the right would push into the right edge or drawer
    const effectivePreferRight =
      c.preferRight && c.ax + c.markerRadius + 8 + boxW <= maxX
        ? true
        : !c.preferRight && c.ax - c.markerRadius - 8 - boxW < minX
        ? true
        : c.preferRight && c.ax + c.markerRadius + 8 + boxW > maxX
        ? false
        : c.preferRight

    const offsets =
      c.kind === 'face' && !c.isHovered && !c.isSelected
        ? [
            { dx: 0, dy: 0, align: 'center' },
            { dx: 0, dy: -16, align: 'center' },
            { dx: 0, dy: 16, align: 'center' },
          ]
        : buildLabelCandidateOffsets(effectivePreferRight, c.markerRadius, c.priority <= LABEL_PRIORITY.PLANET)

    let chosenBox = null
    for (const off of offsets) {
      let rawX
      if (off.align === 'left') rawX = c.ax + off.dx - padX
      else if (off.align === 'right') rawX = c.ax + off.dx - textW - padX
      else rawX = c.ax + off.dx - boxW * 0.5
      const rawY = c.ay + off.dy - boxH * 0.5

      const bx = Math.max(minX, Math.min(maxX - boxW, rawX))
      const by = Math.max(minY, Math.min(maxY - boxH, rawY))
      const candidateBox = { x: bx, y: by, w: boxW, h: boxH }

      // Avoid placing a label box over keep-out zones (e.g. Sun sphere) or previously placed labels
      let collides = false
      for (let k = 0; k < keepOutBoxes.length; k += 1) {
        if (rectsOverlap(candidateBox, keepOutBoxes[k], 2)) {
          collides = true
          break
        }
      }
      if (!collides) {
        for (let i = 0; i < placed.length; i += 1) {
          if (rectsOverlap(candidateBox, placed[i].box, 2)) {
            collides = true
            break
          }
        }
      }
      if (!collides) {
        chosenBox = candidateBox
        break
      }
    }

    // Always surface hovered target (priority 10) even in extreme zoom-out
    if (!chosenBox && c.priority === LABEL_PRIORITY.HOVERED) {
      const bx = Math.max(minX, Math.min(maxX - boxW, c.ax + c.markerRadius + 8 - padX))
      const by = Math.max(minY, Math.min(maxY - boxH, c.ay - boxH * 0.5))
      chosenBox = { x: bx, y: by, w: boxW, h: boxH }
    }

    if (chosenBox) {
      placed.push({ box: chosenBox, candidate: c, padX, padY, line1H })
    }
  }

  // Render from lowest priority to highest so pinned/hovered labels stay crisp on top
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'

  for (let i = placed.length - 1; i >= 0; i -= 1) {
    const { box, candidate: c, padX, padY, line1H } = placed[i]

    // Hairline leader tick when label shifts from its marker anchor
    if (c.kind !== 'face') {
      const nearX = Math.max(box.x, Math.min(box.x + box.w, c.ax))
      const nearY = Math.max(box.y, Math.min(box.y + box.h, c.ay))
      const dx = nearX - c.ax
      const dy = nearY - c.ay
      const dist = Math.hypot(dx, dy)
      if (dist > c.markerRadius + 4 && dist < 140) {
        const ux = dx / dist
        const uy = dy / dist
        const startX = c.ax + ux * (c.markerRadius + 2)
        const startY = c.ay + uy * (c.markerRadius + 2)
        const endX = nearX - ux * 2
        const endY = nearY - uy * 2
        ctx.strokeStyle = c.leaderColor || 'rgba(203, 213, 225, 0.42)'
        ctx.lineWidth = c.isHovered || c.isSelected ? 1.05 : 0.8
        ctx.beginPath()
        ctx.moveTo(startX, startY)
        ctx.lineTo(endX, endY)
        ctx.stroke()
      }
    }

    // Subtle dark obsidian reticle pill for hovered/selected/Vow Crown labels
    if (c.pill) {
      ctx.fillStyle = 'rgba(8, 11, 18, 0.84)'
      ctx.strokeStyle = c.pillBorder || 'rgba(212, 168, 83, 0.42)'
      ctx.lineWidth = 1
      ctx.beginPath()
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(box.x, box.y, box.w, box.h, 4)
      } else {
        ctx.rect(box.x, box.y, box.w, box.h)
      }
      ctx.fill()
      ctx.stroke()
    }

    ctx.font = c.font
    ctx.fillStyle = c.color
    ctx.fillText(c.text, box.x + padX, box.y + padY + line1H * 0.5)

    if (c.subtext) {
      ctx.font = c.subFont
      ctx.fillStyle = c.subColor
      ctx.fillText(c.subtext, box.x + padX, box.y + padY + line1H + 6)
    }
  }
  ctx.restore()

  // Compute diagnostics for verification (overlaps & edge clips)
  let overlaps = 0
  let clipped = 0
  for (let i = 0; i < placed.length; i += 1) {
    const a = placed[i].box
    if (a.x < minX - 0.5 || a.x + a.w > maxX + 0.5 || a.y < minY - 0.5 || a.y + a.h > maxY + 0.5) {
      clipped += 1
    }
    for (let j = i + 1; j < placed.length; j += 1) {
      if (rectsOverlap(a, placed[j].box, 0)) {
        overlaps += 1
      }
    }
  }
  return { count: placed.length, overlaps, clipped }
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

  // Collapsible Dark Observatory Inspector Drawer & Tab State
  const [isInspectorOpen, setIsInspectorOpen] = useState(true)
  const [drawerTab, setDrawerTab] = useState('inspector') // 'inspector' | 'chords' | 'lineages'

  // Refs for high-DPI canvas & smooth animation
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const textWidthCacheRef = useRef(new Map())
  const labelStatsRef = useRef({ count: -1, overlaps: -1, clipped: -1 })
  const isInspectorOpenRef = useRef(isInspectorOpen)
  isInspectorOpenRef.current = isInspectorOpen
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
      const height = Math.max(360, Math.floor(rect.height))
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
      const labelCandidates = []
      const safeRight = isInspectorOpenRef.current && width >= 860 ? width - 344 : width - 16
      const centerSplitX = safeRight * 0.5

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

          ctx.fillStyle = '#060709'
          ctx.font = `bold ${Math.max(10, Math.round(r * 1.05))}px system-ui`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('☉', proj.sx, proj.sy + 0.5)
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

          // Queue planet label for unified priority-ranked decluttering
          const showPlanetSub =
            (isSelected || isHovered || cam.zoom >= 1.25) &&
            item.contacts &&
            item.contacts.length > 0
          const topContact = showPlanetSub ? item.contacts[0] : null
          labelCandidates.push({
            id: `planet-${item.name}`,
            kind: 'planet',
            priority: isHovered
              ? LABEL_PRIORITY.HOVERED
              : isSelected
              ? LABEL_PRIORITY.SELECTED
              : LABEL_PRIORITY.PLANET,
            depth: proj.depth,
            ax: proj.sx,
            ay: proj.sy,
            markerRadius: r,
            preferRight: proj.sx >= centerSplitX,
            text: `${item.symbol} ${item.name}`,
            subtext: topContact ? `× ${topContact.glyphName} ${topContact.orbLabel}` : null,
            font: isHovered || isSelected
              ? '600 11px "JetBrains Mono", monospace'
              : '500 11px "JetBrains Mono", monospace',
            subFont: '500 9.5px "JetBrains Mono", monospace',
            color: isSelected || isHovered ? '#f5d77f' : '#f1f5f9',
            subColor: hexToRgba(item.color, 0.92),
            leaderColor: isSelected || isHovered
              ? 'rgba(245, 215, 127, 0.7)'
              : 'rgba(203, 213, 225, 0.45)',
            pill: isSelected || isHovered,
            pillBorder: 'rgba(245, 215, 127, 0.48)',
            isHovered,
            isSelected,
            lineHeight: 13,
          })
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

          // Queue conjunct, hovered, or selected glyph labels
          if (isSelected || isHovered || (isConjunct && item.hostOrb <= 1.25)) {
            labelCandidates.push({
              id: `glyph-${item.seat}`,
              kind: 'glyph',
              priority: isHovered
                ? LABEL_PRIORITY.HOVERED
                : isSelected
                ? LABEL_PRIORITY.SELECTED
                : LABEL_PRIORITY.GLYPH,
              depth: proj.depth,
              ax: proj.sx,
              ay: proj.sy,
              markerRadius: dotR,
              preferRight: proj.sx >= centerSplitX,
              text: `${item.name}${isConjunct ? ` (${item.hostOrbLabel})` : ''}`,
              subtext: null,
              font: isSelected || isHovered
                ? '600 10.5px "JetBrains Mono", monospace'
                : '500 9px "JetBrains Mono", monospace',
              color: isSelected || isHovered ? '#f5d77f' : 'rgba(226, 222, 211, 0.85)',
              leaderColor: isSelected || isHovered
                ? 'rgba(245, 215, 127, 0.65)'
                : 'rgba(203, 213, 225, 0.32)',
              pill: isSelected || isHovered,
              pillBorder: 'rgba(245, 215, 127, 0.42)',
              isHovered,
              isSelected,
              lineHeight: 12,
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

          // Queue Node / Gate label with stable base radius (zero pulse jitter)
          const baseMarkerR = isVow ? 7.5 : isSelected || isHovered ? 6.2 : 4.5
          const title = isVow
            ? `★ VOW CROWN · VEGA (${isCanonical ? '27° SAG' : '0° ARI'} · 160.5 Hz)`
            : isCanonical
            ? `G${item.gate} ${item.name} (${item.lineage})`
            : `N${item.index} ${item.gate} · ${item.lineage}`

          labelCandidates.push({
            id: `${kind}-${isCanonical ? item.gate : item.index}`,
            kind,
            priority: isHovered
              ? LABEL_PRIORITY.HOVERED
              : isSelected
              ? LABEL_PRIORITY.SELECTED
              : isVow
              ? LABEL_PRIORITY.VOW_CROWN
              : LABEL_PRIORITY.NODE_GATE,
            depth: proj.depth,
            ax: proj.sx,
            ay: proj.sy,
            markerRadius: baseMarkerR,
            preferRight: proj.sx >= centerSplitX,
            text: title,
            subtext: null,
            font: isVow || isSelected || isHovered
              ? '600 10.5px "JetBrains Mono", monospace'
              : '500 9.5px "JetBrains Mono", monospace',
            color: isVow
              ? '#a5f3fc'
              : isSelected || isHovered
              ? '#f5d77f'
              : 'rgba(148, 163, 184, 0.72)',
            leaderColor: isVow
              ? 'rgba(103, 232, 249, 0.55)'
              : isSelected || isHovered
              ? 'rgba(245, 215, 127, 0.65)'
              : 'rgba(148, 163, 184, 0.35)',
            pill: isVow || isSelected || isHovered,
            pillBorder: isVow ? 'rgba(103, 232, 249, 0.45)' : 'rgba(245, 215, 127, 0.42)',
            isHovered,
            isSelected,
            lineHeight: 13,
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

          // Queue Pentagonal Face Center Emblem & Braided Lineage Label (lowest priority unless selected/hovered)
          if (centerProj.visible) {
            const labelPrefix =
              face.ring === 'Z'
                ? 'ZENITH · POLARIS'
                : face.ring === 'N'
                ? 'NADIR · GALACTIC CORE'
                : isSelected || isHovered
                ? `${face.ring}: ${face.lineage.toUpperCase()} · ${face.gate.toUpperCase()}`
                : `${face.ring}: ${face.lineage.toUpperCase()}`

            labelCandidates.push({
              id: `face-${face.id}`,
              kind: 'face',
              priority: isHovered
                ? LABEL_PRIORITY.HOVERED
                : isSelected
                ? LABEL_PRIORITY.SELECTED
                : LABEL_PRIORITY.FACE,
              depth: centerProj.depth,
              ax: centerProj.sx,
              ay: centerProj.sy,
              markerRadius: 4,
              preferRight: centerProj.sx >= centerSplitX,
              text: labelPrefix,
              subtext: null,
              font: isSelected || isHovered || isVowFace
                ? '600 9.5px "JetBrains Mono", monospace'
                : '500 9px "JetBrains Mono", monospace',
              color: isSelected || isHovered
                ? '#f5d77f'
                : hexToRgba(face.color, isVowFace ? 0.72 : 0.44),
              pill: isSelected || isHovered,
              pillBorder: 'rgba(245, 215, 127, 0.38)',
              isHovered,
              isSelected,
              lineHeight: 12,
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

      // 10. Unified Priority-Ranked 2D Label Decluttering & Edge-Clamped Render Pass
      const keepOutBoxes = []
      if (sunProj.visible) {
        const sunKeepR = Math.max(14, sceneData.sun.sphereRadius * sunProj.scale + 5)
        keepOutBoxes.push({
          x: sunProj.sx - sunKeepR,
          y: sunProj.sy - sunKeepR,
          w: sunKeepR * 2,
          h: sunKeepR * 2,
        })
      }
      const labelStats = layoutAndRenderLabels(
        ctx,
        labelCandidates,
        {
          minX: 14,
          maxX: safeRight,
          minY: 52,
          maxY: height - 54,
          width,
          height,
        },
        textWidthCacheRef.current,
        keepOutBoxes
      )
      const prevStats = labelStatsRef.current
      if (
        prevStats.count !== labelStats.count ||
        prevStats.overlaps !== labelStats.overlaps ||
        prevStats.clipped !== labelStats.clipped
      ) {
        labelStatsRef.current = labelStats
        canvas.dataset.labelCount = String(labelStats.count)
        canvas.dataset.labelOverlaps = String(labelStats.overlaps)
        canvas.dataset.labelClipped = String(labelStats.clipped)
      }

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
        setDrawerTab('inspector')
        setIsInspectorOpen(true)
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
    setDrawerTab('inspector')
    setIsInspectorOpen(true)
  }

  const inspectVowCrown = () => {
    const targetNode =
      wheelAnchorMode === 'canonical' ? sceneData.vowCrownGate : sceneData.vowCrownNode
    if (targetNode) {
      setSelectedTarget({
        type: wheelAnchorMode === 'canonical' ? 'gate' : 'node',
        item: targetNode,
      })
      setDrawerTab('inspector')
      setIsInspectorOpen(true)
      selectCameraPreset(wheelAnchorMode === 'canonical' ? 'galacticCore' : 'vowCrown')
    }
  }

  const handlePresetSelectChange = (e) => {
    const preset = SKY_PRESETS.find(p => p.id === e.target.value)
    if (preset) applySkyPreset(preset)
  }

  return (
    <section
      id="observatory-frame"
      aria-label="3D Heliocentric Solar System, Vow Nodes, and Dodecahedral Lattice"
      className="relative w-full h-[calc(100dvh-180px)] min-h-[500px] max-h-[860px] rounded-xl bg-[#080B12] border border-slate-800/90 shadow-[0_20px_50px_rgba(8,11,18,0.35)] overflow-hidden flex flex-col text-[#F4EFE6]"
    >
      {/* Compact Single-Row Dark-Translucent Top Command Bezel */}
      <div
        className="relative z-20 min-h-12 px-3.5 py-1.5 bg-[#0B0F17]/92 backdrop-blur-md border-b border-amber-200/15 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 shrink-0"
        data-purpose="compact-command-bezel"
      >
        {/* Left: Serif Title + Sky Preset Selector */}
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="font-serif text-[18px] leading-tight text-[#F4EFE6] tracking-tight whitespace-nowrap font-medium">
            Solar Soul Root Orrery
          </h1>
          <span className="h-4 w-px bg-slate-700/80 hidden sm:inline-block shrink-0" aria-hidden="true" />
          <select
            aria-label="Sky Preset"
            value={activePresetId}
            onChange={handlePresetSelectChange}
            className="bg-[#111827]/95 border border-amber-200/25 text-amber-100/95 font-mono text-[11px] rounded-md px-2.5 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 focus:border-amber-400/60 cursor-pointer max-w-[220px]"
          >
            {SKY_PRESETS.map(preset => (
              <option key={preset.id} value={preset.id} className="bg-[#0B0F17] text-[#F4EFE6]">
                {preset.shortLabel}
              </option>
            ))}
            {activePresetId === 'custom' && (
              <option value="custom" className="bg-[#0B0F17] text-[#F4EFE6]">
                Custom Epoch
              </option>
            )}
          </select>
        </div>

        {/* Center: Playback, Speed, Day Steppers, Compact Epoch Scrubber & UTC Timestamp */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 justify-center min-w-0">
          <button
            type="button"
            onClick={() => setIsPlayingTime(p => !p)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
              isPlayingTime
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                : 'border-amber-400/50 bg-amber-500/12 text-amber-200 hover:bg-amber-500/22'
            }`}
          >
            {isPlayingTime ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlayingTime ? 'Pause Orbit' : 'Animate Orbits'}</span>
          </button>

          <select
            aria-label="Orbit Playback Speed"
            value={speedIndex}
            onChange={e => setSpeedIndex(Number(e.target.value))}
            className="bg-[#111827]/95 border border-slate-700/85 text-slate-200 font-mono text-[11px] rounded-md px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 focus:border-amber-400/50 cursor-pointer shrink-0"
          >
            {SPEED_OPTIONS.map((opt, idx) => (
              <option key={opt.label} value={idx} className="bg-[#0B0F17] text-[#F4EFE6]">
                {opt.label}
              </option>
            ))}
          </select>

          {/* Compact Day Steppers */}
          <div
            className="inline-flex items-center rounded-md border border-slate-700/80 bg-[#111827]/80 p-0.5 shrink-0"
            role="group"
            aria-label="Step epoch by days"
          >
            {[-30, -1, 1, 30].map(delta => (
              <button
                key={delta}
                type="button"
                onClick={() => stepTimeByDays(delta)}
                className="px-1.5 py-0.5 rounded text-[10.5px] font-mono text-slate-300 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                {delta > 0 ? `+${delta}d` : `${delta}d`}
              </button>
            ))}
          </div>

          {/* Continuous Time Scrubber */}
          <div className="hidden md:flex items-center flex-1 min-w-[72px] max-w-[165px]">
            <input
              type="range"
              min="-365"
              max="365"
              step="1"
              value={scrubDaysOffset}
              onChange={handleScrubberChange}
              aria-label="Orbital Time Scrubber"
              title="Scrub epoch (-365 to +365 days; minor-body markers appear at stored JPL anchors)"
              className="orrery-scrubber w-full"
            />
          </div>

          {/* UTC Timestamp Pill */}
          <span
            className="font-mono text-[11px] tabular-nums text-amber-200/95 bg-[#111827]/90 border border-slate-700/75 rounded-md px-2 py-0.5 whitespace-nowrap shrink-0"
            title="Timeline scrubbing shows planets between epochs; minor-body markers appear at stored JPL anchors."
          >
            {formatUtcTimestamp(orreryIso)}
          </span>
        </div>

        {/* Right: Collapsible Inspector Drawer Toggle */}
        <button
          type="button"
          onClick={() => setIsInspectorOpen(v => !v)}
          aria-expanded={isInspectorOpen}
          aria-controls="orrery-inspector-drawer"
          title={isInspectorOpen ? 'Collapse Inspector Drawer' : 'Expand Inspector Drawer'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[11px] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300 ${
            isInspectorOpen
              ? 'border-amber-400/45 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              : 'border-slate-700/80 bg-[#111827]/80 text-slate-200 hover:text-amber-200 hover:border-amber-400/40'
          }`}
        >
          <span>Inspector</span>
          <ChevronRight
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              isInspectorOpen ? '' : 'rotate-180'
            }`}
          />
        </button>
      </div>

      {/* Main 3D Deep-Space Optical Viewport & Floating Dark Controls */}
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
        className="relative flex-1 min-h-0 w-full bg-[#060709] overflow-hidden select-none cursor-grab active:cursor-grabbing"
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Top-Left Camera Preset & Auto-Orbit Controls */}
        <div
          className="absolute top-3 left-3.5 z-10 flex flex-wrap items-center gap-1.5 pointer-events-auto max-w-[calc(100%-400px)]"
          onMouseDown={e => e.stopPropagation()}
          onTouchStart={e => e.stopPropagation()}
        >
          {Object.values(CAMERA_PRESETS).map(preset => (
            <button
              key={preset.id}
              type="button"
              onClick={() => selectCameraPreset(preset.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono border backdrop-blur-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                activeCameraPreset === preset.id
                  ? 'border-amber-400/65 bg-[#0B0F17]/90 text-amber-200 font-medium shadow-sm'
                  : 'border-slate-700/80 bg-[#0B0F17]/75 text-slate-300 hover:text-white hover:border-slate-500'
              }`}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoOrbit(a => !a)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border backdrop-blur-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
              autoOrbit
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 font-medium'
                : 'border-slate-700/80 bg-[#0B0F17]/75 text-slate-400 hover:text-white hover:border-slate-500'
            }`}
          >
            Auto-Orbit {autoOrbit ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Top-Right Vertical Zoom Controls (tracks collapsible drawer edge) */}
        <div
          className={`absolute top-3 z-10 flex flex-col gap-1.5 transition-all duration-200 pointer-events-auto ${
            isInspectorOpen ? 'right-[344px]' : 'right-3.5'
          }`}
          onMouseDown={e => e.stopPropagation()}
          onTouchStart={e => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() =>
              setCamera(prev => ({ ...prev, zoom: Math.min(2.8, prev.zoom + 0.2) }))
            }
            className="w-8 h-8 rounded-md bg-[#0B0F17]/82 backdrop-blur-sm border border-slate-700/80 text-slate-300 hover:text-amber-200 hover:border-amber-400/45 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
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
            className="w-8 h-8 rounded-md bg-[#0B0F17]/82 backdrop-blur-sm border border-slate-700/80 text-slate-300 hover:text-amber-200 hover:border-amber-400/45 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            title="Zoom Out"
            aria-label="Zoom out 3D view"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => selectCameraPreset('isometric')}
            className="w-8 h-8 rounded-md bg-[#0B0F17]/82 backdrop-blur-sm border border-slate-700/80 text-slate-300 hover:text-amber-200 hover:border-amber-400/45 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            title="Reset 3D View"
            aria-label="Reset 3D camera view"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom-Left Sacred Geometry Layer Toggles & Hover Telemetry */}
        <div
          className={`absolute bottom-3 left-3.5 z-10 flex flex-wrap items-center gap-2 pointer-events-auto transition-all duration-200 ${
            isInspectorOpen ? 'right-[344px]' : 'right-12'
          }`}
          onMouseDown={e => e.stopPropagation()}
          onTouchStart={e => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-md border border-slate-700/75 bg-[#0B0F17]/86 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setShowDodecahedron(v => !v)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[10.5px] font-mono border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                showDodecahedron
                  ? 'bg-amber-500/15 text-amber-200 border-amber-400/45'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              <Hexagon className="w-3 h-3" />
              12-Face Lattice
            </button>

            <button
              type="button"
              onClick={() => setShowVowNodes(v => !v)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[10.5px] font-mono border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                showVowNodes
                  ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/45'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              <Compass className="w-3 h-3" />
              10 Vow Nodes
            </button>

            <button
              type="button"
              onClick={() =>
                setWheelAnchorMode(m =>
                  m === 'decagonal' ? 'canonical' : m === 'canonical' ? 'both' : 'decagonal'
                )
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-mono border border-slate-700/70 bg-white/5 text-slate-200 hover:border-amber-400/50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
              title="Switch between 0° Aries Decagonal Vow Wheel, 27° Sagittarius Canonical Gate Wheel, or Both"
            >
              Wheel:{' '}
              <span className="text-amber-200 font-semibold">
                {wheelAnchorMode === 'decagonal'
                  ? '0° Aries'
                  : wheelAnchorMode === 'canonical'
                  ? '27° Sag'
                  : 'Dual'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowChords(v => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-mono border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                showChords
                  ? 'bg-sky-500/15 text-sky-200 border-sky-400/45'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              5 Chords ({visibleChords.length})
            </button>

            <button
              type="button"
              onClick={() => setShowGlyphs(v => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-mono border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                showGlyphs
                  ? 'bg-white/10 text-slate-100 border-white/25'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              105 Glyphs
            </button>
          </div>

          {/* Live Hover Telemetry Pill */}
          {hoveredTarget && (
            <div className="px-2.5 py-1 rounded-md border border-amber-400/50 bg-[#0B0F17]/92 backdrop-blur-md text-[11px] font-mono text-[#F4EFE6] shadow-md">
              {hoveredTarget.type === 'planet' && (
                <span>
                  {hoveredTarget.item.symbol} <strong>{hoveredTarget.item.name}</strong> ·{' '}
                  {hoveredTarget.item.zodiacLabel} ({hoveredTarget.item.radiusAU} AU)
                </span>
              )}
              {hoveredTarget.type === 'glyph' && (
                <span>
                  ✦ <strong>{hoveredTarget.item.name}</strong> (Seat #{hoveredTarget.item.seat}) ·{' '}
                  {hoveredTarget.item.zodiacLabel} · Ring {hoveredTarget.item.ring}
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

        {/* Slim Right-Edge Tab when Inspector Drawer is Collapsed */}
        {!isInspectorOpen && (
          <button
            type="button"
            onClick={() => setIsInspectorOpen(true)}
            onMouseDown={e => e.stopPropagation()}
            onTouchStart={e => e.stopPropagation()}
            aria-label="Open Observatory Inspector Drawer"
            className="absolute top-1/2 -translate-y-1/2 right-0 z-20 px-1.5 py-3 rounded-l-md bg-[#0B0F17]/90 backdrop-blur-md border border-r-0 border-amber-200/25 text-amber-200 hover:bg-[#111827] hover:border-amber-400/50 transition-colors cursor-pointer flex flex-col items-center gap-1.5 shadow-lg focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="font-mono text-[10px] tracking-widest uppercase [writing-mode:vertical-rl] rotate-180">
              Inspector
            </span>
          </button>
        )}

        {/* Collapsible Dark-Surface Observatory Inspector Drawer */}
        <aside
          id="orrery-inspector-drawer"
          aria-label="3D Heliocentric Orrery Inspector"
          aria-hidden={!isInspectorOpen}
          onMouseDown={e => e.stopPropagation()}
          onTouchStart={e => e.stopPropagation()}
          onWheel={e => e.stopPropagation()}
          className={`absolute top-3 right-3 bottom-3 w-[320px] max-w-[calc(100%-24px)] z-20 rounded-lg bg-[#0B0F17]/90 backdrop-blur-md border border-amber-200/22 shadow-[0_12px_40px_rgba(0,0,0,0.55)] flex flex-col overflow-hidden transition-transform duration-200 pointer-events-auto ${
            isInspectorOpen ? 'translate-x-0' : 'translate-x-[360px] pointer-events-none'
          }`}
        >
          {/* Drawer Section Tabs: Inspector | Chords | Lineages */}
          <div
            role="tablist"
            aria-label="Observatory Drawer Sections"
            className="flex items-center gap-1 p-1.5 border-b border-amber-200/15 bg-[#080B12]/70 shrink-0"
          >
            {[
              { id: 'inspector', label: 'Inspector' },
              { id: 'chords', label: `Chords (${visibleChords.length})` },
              { id: 'lineages', label: '12 Faces' },
            ].map(tab => {
              const active = drawerTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDrawerTab(tab.id)}
                  className={`flex-1 py-1 px-2 rounded font-mono text-[10.5px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    active
                      ? 'bg-amber-500/15 text-amber-200 border border-amber-400/40 font-medium'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {/* Scrollable Drawer Body */}
          <div className="flex-1 min-h-0 overflow-y-auto orrery-scroll p-4 space-y-4">
            {drawerTab === 'inspector' && (
              <>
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
                  <div className="text-xs font-mono text-slate-400">
                    Click any Planet, Vow Node, Dodecahedral Face, or Codex Glyph in the 3D scene to inspect.
                  </div>
                )}

                {/* Compact Planet × Glyph Tethers List */}
                <div className="pt-3 border-t border-amber-200/12">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.1em] text-amber-300/85 font-semibold flex items-center gap-1.5">
                      <Orbit className="w-3 h-3" />
                      Planet × Glyph Tethers (≤ 3°)
                    </h3>
                    <span className="text-[10px] font-mono text-slate-400">
                      {sceneData.conjunctions.length} Active
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto orrery-scroll pr-1">
                    {sceneData.conjunctions.slice(0, 12).map(conj => (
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
                        className="w-full flex items-center justify-between p-2 rounded-md border border-slate-700/70 bg-[#111827]/70 hover:border-amber-400/50 hover:bg-[#162033] transition-colors text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono text-[#F4EFE6] font-medium truncate">
                            {conj.planetSymbol} {conj.planetName} ×{' '}
                            <span className="text-cyan-300">{conj.glyphName}</span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            Ring {conj.ring} ({conj.lineage}) · {conj.function}
                          </div>
                        </div>
                        <span className="ml-2 shrink-0 text-[10px] font-mono font-medium px-1.5 py-0.5 rounded border border-cyan-400/30 bg-cyan-950/60 text-cyan-200">
                          {conj.orbLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {drawerTab === 'chords' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-mono uppercase tracking-wider text-amber-300/90 font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Five Chords ({visibleChords.length})
                  </span>
                  <select
                    value={maxChordOrb}
                    onChange={e => setMaxChordOrb(Number(e.target.value))}
                    aria-label="Maximum Chord Orb"
                    className="bg-[#111827] border border-slate-700/85 rounded px-2 py-1 text-[10.5px] font-mono text-slate-200 cursor-pointer"
                  >
                    <option value={0.15} className="bg-[#0B0F17]">Orb ≤ 0.15°</option>
                    <option value={0.5} className="bg-[#0B0F17]">Orb ≤ 0.50°</option>
                    <option value={1.0} className="bg-[#0B0F17]">Orb ≤ 1.00°</option>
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
                        className={`px-2 py-1 rounded text-[10.5px] font-mono border transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 font-medium'
                            : 'border-slate-700/80 bg-[#111827]/75 text-slate-300 hover:border-amber-400/40 hover:text-white'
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

                {visibleChords.length > 0 ? (
                  <div className="pt-2.5 border-t border-amber-200/12 space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                      Tightest Active Chords
                    </span>
                    {visibleChords.slice(0, 12).map(chord => (
                      <button
                        key={chord.id}
                        type="button"
                        onClick={() => {
                          setSelectedTarget({ type: 'chord', item: chord })
                          setDrawerTab('inspector')
                        }}
                        className="w-full flex items-center justify-between text-[11px] font-mono px-2.5 py-1.5 rounded-md border border-slate-700/75 bg-[#111827]/70 hover:border-amber-400/50 hover:bg-[#162033] text-[#F4EFE6] transition-colors cursor-pointer"
                      >
                        <span className="truncate">
                          {chord.first.name} × {chord.second.name}
                        </span>
                        <span className="text-cyan-300 font-medium ml-2 shrink-0">
                          {chord.aspect} {chord.orbLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-mono text-slate-400 italic">
                    No active decagonal chords at this orb threshold.
                  </p>
                )}
              </div>
            )}

            {drawerTab === 'lineages' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-mono uppercase tracking-wider text-cyan-300 font-semibold flex items-center gap-1.5">
                    <Hexagon className="w-3.5 h-3.5" />
                    12-Face Lineages
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    20 Vertices · 30 Edges
                  </span>
                </div>

                <button
                  type="button"
                  onClick={inspectVowCrown}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-mono border border-cyan-400/40 bg-cyan-950/50 text-cyan-200 hover:bg-cyan-950/80 transition-colors cursor-pointer"
                  title="Focus Vow Crown (Vega · Ring I · 160.5 Hz)"
                >
                  <Radio className="w-3.5 h-3.5" />
                  Focus Vow Crown · Vega · 160.5 Hz
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  {dodecahedron.faces.map(face => {
                    const isSel =
                      resolvedSelectedTarget?.type === 'face' &&
                      resolvedSelectedTarget?.item?.id === face.id
                    return (
                      <button
                        key={face.id}
                        type="button"
                        onClick={() => inspectDodecaFace(face)}
                        className={`px-2 py-1.5 rounded-md border text-left transition-colors cursor-pointer truncate ${
                          isSel
                            ? 'border-amber-400/65 bg-amber-500/15 text-amber-200'
                            : face.isVowCrown
                            ? 'border-cyan-400/40 bg-cyan-950/45 text-cyan-200 hover:bg-cyan-950/75'
                            : 'border-slate-700/75 bg-[#111827]/75 text-slate-200 hover:border-amber-400/45 hover:text-white'
                        }`}
                        title={`Face ${face.ring}: ${face.lineage} (${face.gate})`}
                      >
                        <span
                          className="inline-block w-1.5 h-1.5 rounded-full mr-1.5"
                          style={{ backgroundColor: face.color }}
                        />
                        <span className="text-[10.5px] font-mono font-medium">
                          {face.ring}: {face.lineage}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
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
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-block px-2 py-0.5 rounded font-mono text-[10px] tracking-wider uppercase border ${
              isVow
                ? 'bg-cyan-950/60 border-cyan-400/35 text-cyan-300'
                : 'bg-amber-950/50 border-amber-400/35 text-amber-200'
            }`}
          >
            {type === 'gate' ? `Canonical Gate ${item.gate}` : `Decagonal Node ${item.index}`}
          </span>
          <span className="font-mono text-[10px] text-amber-300/85">
            {isVow ? '160.5 Hz' : `${chamber.hz} Hz`}
          </span>
        </div>

        <div>
          <h2 className="font-serif text-[25px] leading-tight text-[#F4EFE6]">
            {item.gate || item.name} · {item.lineage}
          </h2>
          <p className="font-mono text-[11px] text-slate-400 mt-1 leading-relaxed">
            Ring {item.ring} ({item.ringName}) · Ecliptic Anchor:{' '}
            <span className="text-cyan-300">{item.zodiacLabel}</span>
          </p>
        </div>

        {/* Vow Crown / Vega 160.5 Hz Highlighted Resonance Box */}
        {isVow && (
          <div className="rounded-lg bg-[#0F172A]/80 border border-cyan-400/25 p-3">
            <p className="font-mono text-[10px] tracking-[0.08em] text-cyan-300 uppercase mb-1.5">
              VOW CROWN · VEGA · RING I RESONANCE
            </p>
            <p className="text-[12px] leading-relaxed text-slate-200">
              The primary origin seal of the Decagonal Vow Wheel (0° Aries solar axis &amp; 27° Sagittarius Galactic Center gate). Braided to{' '}
              <strong className="text-amber-200 font-medium">Face I (Vega · Memory Keepers)</strong> at{' '}
              <strong className="text-cyan-200 font-medium">160.5 Hz ({chamber.chamber})</strong>.
            </p>
          </div>
        )}

        {item.essence && (
          <div className="pt-2 border-t border-amber-200/12">
            <span className="font-mono text-[10px] tracking-[0.12em] text-amber-300/80 uppercase block mb-1">
              Lineage Essence
            </span>
            <p className="font-serif text-[15.5px] leading-snug text-[#F4EFE6]/95">
              {item.essence}
            </p>
          </div>
        )}

        {item.mantra && (
          <blockquote className="p-2.5 rounded-md border border-amber-200/15 bg-[#111827]/70 italic font-serif text-sm text-[#F4EFE6]/90">
            “{item.mantra.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        {/* Active Contacts at this Vow Node / Gate */}
        <div className="pt-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/90 font-semibold block mb-1.5">
            Active Heliocentric Contacts ({item.contacts?.length || 0})
          </span>
          {item.contacts && item.contacts.length > 0 ? (
            <div className="space-y-1.5 max-h-40 overflow-y-auto orrery-scroll pr-1">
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
                  className="w-full flex items-center justify-between p-2 rounded-md border border-slate-700/70 bg-[#111827]/75 hover:border-amber-400/50 hover:bg-[#162033] text-left transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-[11px] font-mono text-[#F4EFE6] font-medium">
                      {c.kind === 'planet' ? `${c.symbol} ${c.name}` : `✦ ${c.name} (#${c.seat})`}
                    </div>
                    {c.function && (
                      <div className="text-[10px] font-mono text-slate-400">{c.function}</div>
                    )}
                  </div>
                  <span className="text-[10.5px] font-mono text-cyan-300 font-medium">{c.orbLabel}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[11px] font-mono text-slate-400 italic">
              Silent threshold in this instant (no body within 3° orb).
            </p>
          )}
        </div>

        {matchingFace && (
          <button
            type="button"
            onClick={() => onSelectTarget({ type: 'face', item: matchingFace })}
            className="w-full py-2 px-3 rounded-md border border-amber-200/25 bg-amber-500/10 hover:border-amber-400/55 hover:bg-amber-500/18 text-[11px] font-mono text-amber-200 font-medium flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Inspect Face {matchingFace.ring} ({matchingFace.lineage})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    )
  }

  if (type === 'face') {
    const faceGlyphs = sceneData.glyphs.filter(g => g.groupIndex === item.groupIndex)
    const chamber = CHAMBER_MAP[item.lineage] || CHAMBER_MAP.Pleiades

    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-cyan-400/35 bg-cyan-950/60 text-cyan-300 inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
            Face {item.ring} · {item.course.toUpperCase()}
          </span>
          <span className="text-[10px] font-mono text-amber-300/85">
            {chamber.hz} Hz
          </span>
        </div>

        <div>
          <h2 className="font-serif text-[24px] leading-tight text-[#F4EFE6]">
            {item.lineage} · {item.ringName}
          </h2>
          <p className="text-[11px] font-mono text-cyan-300 mt-1">
            Gate Axis: {item.gate} · Seats {item.seatRange[0]}–{item.seatRange[1]}
          </p>
        </div>

        {item.essence && (
          <div className="pt-2 border-t border-amber-200/12">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-amber-300/80 block mb-1">
              Star Lineage Transmission
            </span>
            <p className="font-serif text-[15px] leading-snug text-[#F4EFE6]/95">
              {item.essence}
            </p>
          </div>
        )}

        {item.crystals && (
          <div className="text-[11px] font-mono text-slate-300">
            <span className="text-slate-400">Crystal Allies:</span> {item.crystals}
          </div>
        )}

        {item.mantra && (
          <blockquote className="p-2.5 rounded-md border border-amber-200/15 bg-[#111827]/70 italic font-serif text-sm text-[#F4EFE6]/90">
            “{item.mantra.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/90 font-semibold block mb-1.5">
            Codex Voices on Face {item.ring} ({faceGlyphs.length} Measured)
          </span>
          <div className="space-y-1.5 max-h-44 overflow-y-auto orrery-scroll pr-1">
            {faceGlyphs.map(g => (
              <button
                key={g.seat}
                type="button"
                onClick={() => onSelectTarget({ type: 'glyph', item: g })}
                className="w-full flex items-center justify-between p-2 rounded-md border border-slate-700/70 bg-[#111827]/75 hover:border-amber-400/50 hover:bg-[#162033] text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-[#F4EFE6] truncate">
                    #{String(g.seat).padStart(3, '0')} <strong>{g.name}</strong>
                    {g.hostPlanet && (
                      <span className="ml-1.5 text-cyan-300">
                        (× {g.hostPlanet} {g.hostOrbLabel})
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">
                    {g.function}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-400 ml-2 shrink-0">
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
      <div className="space-y-3.5">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-amber-400/35 bg-amber-950/50 text-amber-200 font-medium">
            {isSun ? 'Heliocentric Sovereign Center' : `${item.kingLabel} · ${item.radiusAU} AU`}
          </span>
          <h2 className="font-serif text-[25px] leading-tight text-[#F4EFE6] mt-2 flex items-center gap-2">
            <span>{item.symbol}</span>
            <span>{item.name}</span>
          </h2>
          {!isSun && (
            <p className="text-[11px] font-mono text-cyan-300 mt-1">
              Heliocentric: {item.zodiacLabel} · Lat:{' '}
              {item.latitude >= 0 ? `+${item.latitude}°` : `${item.latitude}°`}
            </p>
          )}
        </div>

        {!isSun && (
          <div className="pt-2 border-t border-amber-200/12">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-amber-300/80 block mb-1">
              Planetary Court Domain
            </span>
            <p className="text-[12px] font-sans text-slate-200 leading-relaxed">
              <strong className="text-[#F4EFE6]">{item.subtitle}</strong>: governs {item.psych}.
            </p>
          </div>
        )}

        {!isSun && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/90 font-semibold block mb-1.5">
              Conjunct Codex Courtiers ({item.contacts?.length || 0})
            </span>
            {item.contacts && item.contacts.length > 0 ? (
              <div className="space-y-1.5 max-h-44 overflow-y-auto orrery-scroll pr-1">
                {item.contacts.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const g = sceneData.glyphs.find(gl => gl.seat === c.glyphSeat)
                      if (g) onSelectTarget({ type: 'glyph', item: g })
                    }}
                    className="w-full flex items-center justify-between p-2 rounded-md border border-slate-700/70 bg-[#111827]/75 hover:border-amber-400/50 hover:bg-[#162033] text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-[#F4EFE6] truncate">
                        ✦ <strong>{c.glyphName}</strong> (#{c.glyphSeat} · Ring {c.ring})
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        {c.lineage} · {c.function}
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono text-cyan-300 font-medium ml-2 shrink-0">
                      {c.orbLabel}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] font-mono text-slate-400 italic">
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
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-cyan-400/35 bg-cyan-950/60 text-cyan-300">
            Seat #{String(item.seat).padStart(3, '0')} · Ring {item.ring}
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-slate-700/80 bg-[#111827] text-slate-300">
            {item.lineage} · {item.gate}
          </span>
        </div>

        <div>
          <h2 className="font-serif text-[24px] leading-tight text-[#F4EFE6]">
            {item.name}
          </h2>
          <p className="text-[11px] font-mono text-cyan-300 mt-1">
            {item.zodiacLabel} · Lat: {item.latitude >= 0 ? `+${item.latitude}°` : `${item.latitude}°`} · ~{item.radiusAU} AU
          </p>
        </div>

        {item.hostPlanet && (
          <div className="p-2.5 rounded-md border border-cyan-400/30 bg-[#0F172A]/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 block">
                Active Conjunction Tether
              </span>
              <span className="text-[11px] font-mono text-[#F4EFE6] truncate block">
                {item.hostSymbol} {item.hostPlanet} × {item.name} ({item.hostOrbLabel})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const p = sceneData.planets.find(pl => pl.name === item.hostPlanet)
                if (p) onSelectTarget({ type: 'planet', item: p })
              }}
              className="px-2 py-1 rounded border border-amber-400/45 bg-amber-500/15 text-amber-200 text-[10px] font-mono hover:bg-amber-500/25 transition-colors cursor-pointer shrink-0"
            >
              Inspect {item.hostPlanet}
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-amber-200/12">
          <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-amber-300/80 block mb-1">
            Office &amp; Archetypal Function
          </span>
          <p className="text-[12px] font-sans text-slate-200 leading-relaxed">
            <strong className="text-[#F4EFE6]">{item.epithet}</strong>: {item.function}
          </p>
          {item.lore && (
            <p className="text-[12px] font-sans text-slate-300/90 mt-1.5 leading-relaxed">
              {item.lore}
            </p>
          )}
        </div>

        {item.mirror && (
          <blockquote className="p-2.5 rounded-md border border-amber-200/15 bg-[#111827]/70 italic font-serif text-sm text-[#F4EFE6]/90">
            “{item.mirror.replace(/^["“]+|["”]+$/g, '')}”
          </blockquote>
        )}

        {glyphChords.length > 0 && (
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/90 font-semibold block mb-1.5">
              Active 3D Decagonal Chords ({glyphChords.length})
            </span>
            <div className="space-y-1 max-h-36 overflow-y-auto orrery-scroll pr-1">
              {glyphChords.map(c => (
                <div
                  key={c.id}
                  className="text-[10.5px] font-mono px-2.5 py-1.5 rounded-md border border-slate-700/70 bg-[#111827]/75 text-[#F4EFE6] flex items-center justify-between"
                >
                  <span className="truncate">
                    {c.first.name} × {c.second.name}
                  </span>
                  <span className="text-cyan-300 font-medium ml-2 shrink-0">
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
        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-cyan-400/35 bg-cyan-950/60 text-cyan-300">
          Decagonal {item.aspect} Chord · {item.angle}°
        </span>
        <h2 className="font-serif text-[22px] leading-tight text-[#F4EFE6]">
          {item.first.name} × {item.second.name}
        </h2>
        <p className="text-[11px] font-mono text-cyan-300">
          Exact Separation: {item.separation}° · Orb: {item.orbLabel}
        </p>
      </div>
    )
  }

  return null
}
