import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { searchCities, searchOfflineCities } from '../../cities'
import { buildReceiptData, formatPlainTextReceipt } from '../../receipt-formatter'
import {
  playCalibrationAttunementTicks,
  playThermalPrinterSound,
  createSoundFieldPlayer,
  renderSoundFieldWav,
} from '../../sound-field'
import { printViaWebUsbOrSerial } from '../../escpos-printer'
import {
  Printer,
  Headphones,
  Download,
  Sparkles,
  Volume2,
  VolumeX,
  MapPin,
  Calendar,
  Clock,
  User,
  Copy,
  Check,
  RotateCcw,
  Radio,
  Disc,
  FileText,
  Maximize2,
  Minimize2,
  Loader2,
} from 'lucide-react'

const PRESET_TOKENS = [
  {
    id: 'j2000-ref',
    label: 'J2000 Epoch (Geo)',
    sub: 'Jan 1, 2000 · 12:00 UTC',
    date: '2000-01-01',
    time: '12:00',
    perspective: 'geocentric',
    name: 'GREENWICH J2000',
    city: 'Greenwich, United Kingdom',
    latitude: 51.4769,
    longitude: -0.0005,
    timezone: 'UTC',
  },
  {
    id: 'j2000-helio',
    label: 'J2000 Solar Root',
    sub: 'Jan 1, 2000 · Heliocentric',
    date: '2000-01-01',
    time: '12:00',
    perspective: 'heliocentric',
    name: 'J2000 SOLAR ROOT',
    city: 'Greenwich, United Kingdom',
    latitude: 51.4769,
    longitude: -0.0005,
    timezone: 'UTC',
  },
  {
    id: 'j2026-epoch',
    label: '2026 New Year Sky',
    sub: 'Jan 1, 2026 · 00:00 UTC',
    date: '2026-01-01',
    time: '00:00',
    perspective: 'geocentric',
    name: 'EPOCH 2026 · UTC',
    city: 'Greenwich, United Kingdom',
    latitude: 51.4769,
    longitude: -0.0005,
    timezone: 'UTC',
  },
  {
    id: 'waterworks-now',
    label: 'Now @ Waterworks',
    sub: 'Live Sky · Toronto',
    isNow: true,
    perspective: 'geocentric',
    name: 'WATERWORKS VISITOR',
    city: 'Toronto, Ontario, Canada',
    latitude: 43.6479,
    longitude: -79.4001,
    timezone: 'America/Toronto',
  },
]

const PAPER_STOCKS = [
  {
    id: 'bone',
    label: '80mm Bone Thermal',
    bg: 'bg-[#f6f1e5]',
    text: 'text-[#181614]',
    muted: 'text-[#5c564e]',
    border: 'border-[#181614]/25',
    accentBg: 'bg-[#181614]',
    accentText: 'text-[#f6f1e5]',
    svgStroke: '#181614',
    fillHex: '#f6f1e5',
  },
  {
    id: 'cyan',
    label: 'Astral Cyan Blueprint',
    bg: 'bg-[#dff2f6]',
    text: 'text-[#0c2330]',
    muted: 'text-[#395b6d]',
    border: 'border-[#0c2330]/25',
    accentBg: 'bg-[#0c2330]',
    accentText: 'text-[#dff2f6]',
    svgStroke: '#0c2330',
    fillHex: '#dff2f6',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Gold Foil',
    bg: 'bg-[#11131a]',
    text: 'text-[#f3dfb2]',
    muted: 'text-[#a39268]',
    border: 'border-[#d4af37]/30',
    accentBg: 'bg-[#d4af37]',
    accentText: 'text-[#11131a]',
    svgStroke: '#f3dfb2',
    fillHex: '#11131a',
  },
]

// Monochrome thermal-printer style Ecliptic Natal Wheel SVG
function ThermalNatalWheel({ majorPlacements, skyPlacements, chartAngles, strokeColor }) {
  const cx = 140
  const cy = 140
  const outerR = 122
  const zodiacR = 102
  const glyphR = 82
  const innerR = 46

  const polar = (r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return {
      x: cx + Math.cos(rad) * r,
      y: cy + Math.sin(rad) * r,
    }
  }

  const signGlyphs = [
    '♈\uFE0E', '♉\uFE0E', '♊\uFE0E', '♋\uFE0E', '♌\uFE0E', '♍\uFE0E',
    '♎\uFE0E', '♏\uFE0E', '♐\uFE0E', '♑\uFE0E', '♒\uFE0E', '♓\uFE0E',
  ]
  const glyphPoints = useMemo(() => {
    if (!skyPlacements) return []
    return [...skyPlacements.values()]
  }, [skyPlacements])

  return (
    <svg
      viewBox="0 0 280 280"
      className="w-48 h-48 mx-auto my-1"
      aria-label="Thermal Ecliptic Star Wheel"
    >
      {/* Outer double ring */}
      <circle cx={cx} cy={cy} r={outerR} fill="none" stroke={strokeColor} strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={zodiacR} fill="none" stroke={strokeColor} strokeWidth="1" />
      <circle cx={cx} cy={cy} r={glyphR} fill="none" stroke={strokeColor} strokeWidth="0.6" strokeDasharray="2 2" />
      <circle cx={cx} cy={cy} r={innerR} fill="none" stroke={strokeColor} strokeWidth="1" />

      {/* 12 Zodiac Sign Spokes & Symbols */}
      {signGlyphs.map((sym, idx) => {
        const angle = idx * 30
        const p1 = polar(zodiacR, angle)
        const p2 = polar(outerR, angle)
        const labelPos = polar((zodiacR + outerR) / 2, angle + 15)
        return (
          <g key={`sign-${idx}`}>
            <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={strokeColor} strokeWidth="0.8" />
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={strokeColor}
              fontSize="10"
              fontFamily="'Apple Symbols', 'Segoe UI Symbol', 'Noto Sans Symbols 2', Georgia, serif"
            >
              {sym}
            </text>
          </g>
        )
      })}

      {/* 10 Decagonal Gate Star-Polygon (10-pointed decagram in center) */}
      {Array.from({ length: 10 }, (_, idx) => {
        const deg1 = 267 + idx * 36
        const deg2 = 267 + ((idx + 3) % 10) * 36
        const a = polar(innerR, deg1)
        const b = polar(innerR, deg2)
        return (
          <line
            key={`dec-${idx}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={strokeColor}
            strokeWidth="0.5"
            strokeOpacity="0.55"
          />
        )
      })}

      {/* 108 Codex Glyph Seats plotted along glyphR */}
      {glyphPoints.map((pt, i) => {
        const pos = polar(glyphR, pt.longitude)
        return (
          <circle
            key={`g-${pt.seat || i}`}
            cx={pos.x}
            cy={pos.y}
            r="1.35"
            fill={strokeColor}
            fillOpacity="0.75"
          />
        )
      })}

      {/* Ascendant & Midheaven Axes if available */}
      {chartAngles?.ascendant != null && (
        <g>
          {(() => {
            const a1 = polar(innerR, chartAngles.ascendant)
            const a2 = polar(outerR + 4, chartAngles.ascendant)
            return <line x1={a1.x} y1={a1.y} x2={a2.x} y2={a2.y} stroke={strokeColor} strokeWidth="1.5" />
          })()}
        </g>
      )}

      {/* Major Planets */}
      {(majorPlacements || []).map((planet) => {
        const p = polar((glyphR + innerR) / 2, planet.longitude)
        const tick1 = polar(zodiacR, planet.longitude)
        const tick2 = polar(zodiacR - 5, planet.longitude)
        return (
          <g key={`pl-${planet.command}`}>
            <line x1={tick1.x} y1={tick1.y} x2={tick2.x} y2={tick2.y} stroke={strokeColor} strokeWidth="1.1" />
            <circle cx={p.x} cy={p.y} r="7.5" fill="none" stroke={strokeColor} strokeWidth="0.9" />
            <text
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={strokeColor}
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {planet.symbol || planet.name[0]}
            </text>
          </g>
        )
      })}

      {/* Center Seal */}
      <circle cx={cx} cy={cy} r="13" fill="none" stroke={strokeColor} strokeWidth="1" />
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        fill={strokeColor}
        fontSize="7.5"
        fontWeight="bold"
        fontFamily="monospace"
      >
        108
      </text>
    </svg>
  )
}

export default function VendingKiosk() {
  const {
    readingData,
    majorPlacements,
    skyPlacements,
    chartAngles,
    angleConfidence,
    birthParams,
    setBirthParams,
    skyTimestamp,
    skyMode,
    setSkyMode,
    perspective,
    setPerspective,
    ephemerisSource,
    isCalculating,
    calculateSky,
    setSelectedSeat,
    setActiveTab,
    isSynthesizingAi,
    aiSynthesisEnabled,
    aiEnginePreference,
    setAiEnginePreference,
    aiSynthesisError,
    triggerStage2Alchemy,
  } = useCodex()

  const {
    configured: vaultConfigured,
    user: vaultUser,
    credits: vaultCredits,
    getChartUnlock,
    openPaywallModal,
    refreshAccount,
  } = useAccount()

  // Form state
  const [seekerName, setSeekerName] = useState(birthParams.name || 'GREENWICH J2000')
  const [momentDate, setMomentDate] = useState(() => (birthParams.moment || '2000-01-01T12:00').slice(0, 10))
  const [momentTime, setMomentTime] = useState(() => (birthParams.moment || '2000-01-01T12:00').slice(11, 16) || '12:00')
  const [cityQuery, setCityQuery] = useState(birthParams.city || 'Greenwich, United Kingdom')
  const [citySuggestions, setCitySuggestions] = useState([])
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [activeCityIndex, setActiveCityIndex] = useState(-1)
  const [paperStockId, setPaperStockId] = useState('bone')
  const [soundEffectsMuted, setSoundEffectsMuted] = useState(false)
  const [kioskFullscreen, setKioskFullscreen] = useState(false)

  // Receipt printing animation state
  const [isPrintingReceipt, setIsPrintingReceipt] = useState(false)
  const [isCalibratingHold, setIsCalibratingHold] = useState(false)
  const [printProgress, setPrintProgress] = useState(100)
  const [copiedSlip, setCopiedSlip] = useState(false)
  const [activeThreadIds, setActiveThreadIds] = useState([])
  const [pocketSouvenirMode, setPocketSouvenirMode] = useState(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('souvenir') === '1'
  })
  const [printerStatusMsg, setPrinterStatusMsg] = useState('')
  const pendingPrintAfterAiRef = useRef(false)
  const stopCalibrationTicksRef = useRef(null)
  const isSynthesizingAiRef = useRef(isSynthesizingAi)
  isSynthesizingAiRef.current = isSynthesizingAi
  const feedRafRef = useRef(null)
  const feedFallbackTimerRef = useRef(null)
  const holdReleaseTimerRef = useRef(null)

  // Headphone / Sound Field state
  const [isListening, setIsListening] = useState(false)
  const [isRenderingWav, setIsRenderingWav] = useState(false)
  const playerRef = useRef(null)
  const canvasRef = useRef(null)
  const animFrameRef = useRef(null)
  const dropdownRef = useRef(null)
  const fullscreenButtonRef = useRef(null)

  const isCityListboxOpen = dropdownOpen && citySuggestions.length > 0

  const paperStock = PAPER_STOCKS.find(s => s.id === paperStockId) || PAPER_STOCKS[0]

  // Assemble structured receipt
  const receipt = useMemo(() => {
    return buildReceiptData({
      readingData,
      majorPlacements,
      skyPlacements,
      chartAngles,
      angleConfidence,
      birthParams: { ...birthParams, name: seekerName, moment: `${momentDate}T${momentTime}` },
      skyTimestamp,
      skyMode,
      perspective,
      ephemerisSource,
    })
  }, [
    readingData,
    majorPlacements,
    skyPlacements,
    chartAngles,
    angleConfidence,
    birthParams,
    seekerName,
    momentDate,
    momentTime,
    skyTimestamp,
    skyMode,
    perspective,
    ephemerisSource,
  ])

  // City search autocomplete (online + offline fallback)
  useEffect(() => {
    if (!dropdownOpen || !cityQuery || cityQuery.trim().length < 2) {
      setCitySuggestions([])
      setActiveCityIndex(-1)
      return
    }
    let cancelled = false
    const trimmed = cityQuery.trim()
    setCitySuggestions(searchOfflineCities(trimmed, { limit: 6 }))
    setActiveCityIndex(-1)
    const timer = setTimeout(async () => {
      try {
        const results = await searchCities(trimmed, { limit: 6 })
        if (!cancelled && results?.length) {
          setCitySuggestions(results)
          setActiveCityIndex(-1)
        }
      } catch {
        // Offline suggestions already shown
      }
    }, 220)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [cityQuery, dropdownOpen])

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
        setActiveCityIndex(-1)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // Dismiss city dropdown first, otherwise exit fullscreen dialog on Escape and restore focus
  useEffect(() => {
    if (!kioskFullscreen) return
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (isCityListboxOpen) {
        e.preventDefault()
        setDropdownOpen(false)
        setActiveCityIndex(-1)
        return
      }
      setDropdownOpen(false)
      setActiveCityIndex(-1)
      setKioskFullscreen(false)
      requestAnimationFrame(() => {
        fullscreenButtonRef.current?.focus()
      })
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [kioskFullscreen, isCityListboxOpen])

  // Cleanup audio and feed animation timers on unmount
  useEffect(() => {
    return () => {
      if (playerRef.current) {
        playerRef.current.stop()
      }
      if (stopCalibrationTicksRef.current) {
        stopCalibrationTicksRef.current()
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
      }
      if (feedRafRef.current) {
        cancelAnimationFrame(feedRafRef.current)
      }
      if (feedFallbackTimerRef.current) {
        clearTimeout(feedFallbackTimerRef.current)
      }
      if (holdReleaseTimerRef.current) {
        clearTimeout(holdReleaseTimerRef.current)
      }
    }
  }, [])

  // Hydrate from QR Code Souvenir URL params if scanned on a visitor's phone
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('souvenir') !== '1') return
    const qName = params.get('name') || 'GREENWICH J2000'
    const qMoment = params.get('moment') || '2000-01-01T12:00'
    const qCity = params.get('city') || 'Greenwich, United Kingdom'
    const qLat = Number(params.get('lat') ?? 51.4769)
    const qLon = Number(params.get('lon') ?? -0.0005)
    const qTz = params.get('tz') || 'UTC'
    const qPersp = params.get('persp') === 'heliocentric' ? 'heliocentric' : 'geocentric'

    setSeekerName(qName)
    setMomentDate(qMoment.slice(0, 10))
    setMomentTime(qMoment.slice(11, 16) || '12:00')
    setCityQuery(qCity)
    setPerspective(qPersp)
    setBirthParams(prev => ({
      ...prev,
      name: qName,
      moment: qMoment,
      city: qCity,
      latitude: qLat,
      longitude: qLon,
      timezone: qTz,
      confidence: 'exact',
    }))
    calculateSky({
      mode: 'birth',
      momentIso: qMoment,
      ianaTimezone: qTz,
      coords: { latitude: qLat, longitude: qLon },
      confidence: 'exact',
      persp: qPersp,
      engine: 'horizons',
    })
  }, [])

  // Trigger paper extrusion animation + stepper motor sound
  const triggerReceiptFeed = () => {
    if (stopCalibrationTicksRef.current) {
      stopCalibrationTicksRef.current()
      stopCalibrationTicksRef.current = null
    }
    if (holdReleaseTimerRef.current) {
      clearTimeout(holdReleaseTimerRef.current)
      holdReleaseTimerRef.current = null
    }
    if (feedRafRef.current) {
      cancelAnimationFrame(feedRafRef.current)
      feedRafRef.current = null
    }
    if (feedFallbackTimerRef.current) {
      clearTimeout(feedFallbackTimerRef.current)
      feedFallbackTimerRef.current = null
    }

    setIsCalibratingHold(false)
    setIsPrintingReceipt(true)
    setPrintProgress(6)
    try {
      playThermalPrinterSound({ durationMs: 2100, muted: soundEffectsMuted })
    } catch {
      // Never allow Web Audio restrictions to freeze Phase 2 receipt feed
    }

    const start = performance.now()
    const duration = 2050
    const finishFeed = () => {
      if (feedRafRef.current) {
        cancelAnimationFrame(feedRafRef.current)
        feedRafRef.current = null
      }
      if (feedFallbackTimerRef.current) {
        clearTimeout(feedFallbackTimerRef.current)
        feedFallbackTimerRef.current = null
      }
      setPrintProgress(100)
      setIsPrintingReceipt(false)
    }

    const step = (now) => {
      const elapsed = now - start
      const pct = Math.min(100, Math.round((elapsed / duration) * 100))
      setPrintProgress(pct)
      if (pct < 100) {
        feedRafRef.current = requestAnimationFrame(step)
      } else {
        finishFeed()
      }
    }
    feedRafRef.current = requestAnimationFrame(step)
    // Guarantee completion even if requestAnimationFrame is throttled in a background tab
    feedFallbackTimerRef.current = setTimeout(finishFeed, duration + 250)
  }

  // Choreograph Phase 1 (Sound Field Attunement while Stage-2 AI improvises) -> Phase 2 (Single Dramatic Receipt Roll)
  useEffect(() => {
    if (!pendingPrintAfterAiRef.current) return
    if (isSynthesizingAi) return
    pendingPrintAfterAiRef.current = false
    triggerReceiptFeed()
  }, [isSynthesizingAi])

  const startSoundFieldInHeadphones = () => {
    if (playerRef.current) {
      playerRef.current.stop()
      playerRef.current = null
    }
    let player
    try {
      player = createSoundFieldPlayer(receipt.soundPrescription)
    } catch {
      return
    }
    playerRef.current = player
    setIsListening(true)

    const drawScope = () => {
      const canvas = canvasRef.current
      if (!canvas || !playerRef.current) return
      const ctx = canvas.getContext('2d')
      const { width, height } = canvas
      const bufferLength = player.analyser.frequencyBinCount
      const dataArray = new Uint8Array(bufferLength)
      player.analyser.getByteTimeDomainData(dataArray)

      ctx.clearRect(0, 0, width, height)
      ctx.lineWidth = 1.8
      ctx.strokeStyle = '#f5d77f'
      ctx.beginPath()

      const sliceWidth = width / bufferLength
      let x = 0
      for (let i = 0; i < bufferLength; i += 1) {
        const v = dataArray[i] / 128.0
        const y = (v * height) / 2
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
        x += sliceWidth
      }
      ctx.lineTo(width, height / 2)
      ctx.stroke()
      animFrameRef.current = requestAnimationFrame(drawScope)
    }
    drawScope()
  }

  const beginAttunementAndHoldForStage2 = () => {
    setActiveThreadIds([])
    setIsCalibratingHold(true)
    setPrintProgress(4)
    pendingPrintAfterAiRef.current = true
    if (holdReleaseTimerRef.current) {
      clearTimeout(holdReleaseTimerRef.current)
      holdReleaseTimerRef.current = null
    }
    if (!soundEffectsMuted) {
      startSoundFieldInHeadphones()
    }
    if (stopCalibrationTicksRef.current) {
      stopCalibrationTicksRef.current()
    }
    try {
      stopCalibrationTicksRef.current = playCalibrationAttunementTicks({
        rootHz: receipt.soundPrescription.rootHz,
        durationMs: 6500,
        muted: soundEffectsMuted,
      })
    } catch {
      stopCalibrationTicksRef.current = null
    }
    // Safety release if Stage 2 was already cached or finishes in <500ms
    holdReleaseTimerRef.current = setTimeout(() => {
      holdReleaseTimerRef.current = null
      if (pendingPrintAfterAiRef.current && !isSynthesizingAiRef.current) {
        pendingPrintAfterAiRef.current = false
        triggerReceiptFeed()
      }
    }, 650)
  }

  // Handle dispensing a new receipt
  const handleDispense = async (e) => {
    if (e) e.preventDefault()

    const dtIso = `${momentDate}T${momentTime || '12:00'}`
    setBirthParams(prev => ({
      ...prev,
      name: seekerName,
      moment: dtIso,
    }))

    beginAttunementAndHoldForStage2()

    await calculateSky({
      mode: 'birth',
      momentIso: dtIso,
      ianaTimezone: birthParams.timezone || 'America/Toronto',
      coords: birthParams.latitude !== ''
        ? { latitude: Number(birthParams.latitude), longitude: Number(birthParams.longitude) }
        : { latitude: 43.6479, longitude: -79.4001 },
      confidence: birthParams.confidence || 'exact',
      persp: perspective,
      engine: 'horizons',
    })
  }

  // Handle inserting a quick preset token
  const handleSelectPreset = async (preset) => {
    let d = preset.date
    let t = preset.time
    if (preset.isNow) {
      const now = new Date()
      const yyyy = now.getFullYear()
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const dd = String(now.getDate()).padStart(2, '0')
      const hh = String(now.getHours()).padStart(2, '0')
      const min = String(now.getMinutes()).padStart(2, '0')
      d = `${yyyy}-${mm}-${dd}`
      t = `${hh}:${min}`
    }

    const targetPersp = preset.perspective || perspective
    setSeekerName(preset.name)
    setMomentDate(d)
    setMomentTime(t)
    setCityQuery(preset.city)
    setSkyMode(preset.isNow ? 'live' : 'birth')
    setPerspective(targetPersp)
    setBirthParams(prev => ({
      ...prev,
      name: preset.name,
      moment: `${d}T${t}`,
      city: preset.city,
      latitude: preset.latitude,
      longitude: preset.longitude,
      timezone: preset.timezone,
      confidence: 'exact',
    }))

    beginAttunementAndHoldForStage2()

    await calculateSky({
      mode: preset.isNow ? 'live' : 'birth',
      momentIso: `${d}T${t}`,
      ianaTimezone: preset.timezone,
      coords: { latitude: preset.latitude, longitude: preset.longitude },
      confidence: 'exact',
      persp: targetPersp,
      engine: 'horizons',
    })
  }

  const handleSelectCity = (city) => {
    const label = city.displayName || city.name
    setCityQuery(label)
    setBirthParams(prev => ({
      ...prev,
      city: label,
      latitude: city.latitude,
      longitude: city.longitude,
      timezone: city.timezone || 'UTC',
      placeResolved: city,
    }))
    setDropdownOpen(false)
    setActiveCityIndex(-1)
  }

  const handleCityKeyDown = (e) => {
    if (!isCityListboxOpen) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveCityIndex(prev => (prev < 0 ? 0 : (prev + 1) % citySuggestions.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveCityIndex(prev => (prev <= 0 ? citySuggestions.length - 1 : prev - 1))
    } else if (e.key === 'Enter' && activeCityIndex >= 0 && citySuggestions[activeCityIndex]) {
      e.preventDefault()
      handleSelectCity(citySuggestions[activeCityIndex])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setDropdownOpen(false)
      setActiveCityIndex(-1)
    }
  }

  // Toggle live Headphone / Handset Sound Field
  const toggleHeadphoneListen = () => {
    if (isListening) {
      if (playerRef.current) {
        playerRef.current.stop()
        playerRef.current = null
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
      }
      setIsListening(false)
      return
    }

    const player = createSoundFieldPlayer(receipt.soundPrescription)
    playerRef.current = player
    setIsListening(true)

    // Draw live waveform on kiosk oscilloscope canvas
    const drawScope = () => {
      const canvas = canvasRef.current
      if (!canvas || !playerRef.current) return
      const ctx = canvas.getContext('2d')
      const { width, height } = canvas
      const bufferLength = player.analyser.frequencyBinCount
      const dataArray = new Uint8Array(bufferLength)
      player.analyser.getByteTimeDomainData(dataArray)

      ctx.clearRect(0, 0, width, height)
      ctx.lineWidth = 1.8
      ctx.strokeStyle = '#f5d77f'
      ctx.beginPath()

      const sliceWidth = width / bufferLength
      let x = 0
      for (let i = 0; i < bufferLength; i += 1) {
        const v = dataArray[i] / 128.0
        const y = (v * height) / 2
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
        x += sliceWidth
      }
      ctx.lineTo(width, height / 2)
      ctx.stroke()
      animFrameRef.current = requestAnimationFrame(drawScope)
    }
    drawScope()
  }

  // Download .WAV sound field
  const handleDownloadWav = async () => {
    setIsRenderingWav(true)
    try {
      const wavBlob = await renderSoundFieldWav(receipt.soundPrescription, 18)
      const url = URL.createObjectURL(wavBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${receipt.serialNumber}-${receipt.soundPrescription.chamber.toLowerCase()}-${receipt.soundPrescription.rootHz}Hz.wav`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setIsRenderingWav(false)
    }
  }

  // Download raw 48-col thermal text slip
  const handleDownloadTxt = () => {
    const text = formatPlainTextReceipt(receipt)
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${receipt.serialNumber}-thermal-slip.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleCopyTxt = () => {
    const text = formatPlainTextReceipt(receipt)
    navigator.clipboard.writeText(text)
    setCopiedSlip(true)
    setTimeout(() => setCopiedSlip(false), 2000)
  }

  const handlePrintThermal = () => {
    window.print()
  }

  const handleHardwareEscPosPrint = async () => {
    setPrinterStatusMsg('Connecting to USB/Serial ESC/POS printer…')
    try {
      const slipText = formatPlainTextReceipt(receipt)
      const res = await printViaWebUsbOrSerial(slipText)
      setPrinterStatusMsg(`Printed via ${res.transport} (${res.deviceName})`)
      setTimeout(() => setPrinterStatusMsg(''), 4000)
    } catch (err) {
      setPrinterStatusMsg(err.message)
      setTimeout(() => setPrinterStatusMsg(''), 5000)
    }
  }

  const handleToggleFollowUpThread = (threadId) => {
    const isOpening = !activeThreadIds.includes(threadId)
    if (isOpening) {
      playThermalPrinterSound({ durationMs: 750, muted: soundEffectsMuted })
      setActiveThreadIds(prev => [...prev, threadId])
    } else {
      setActiveThreadIds(prev => prev.filter(id => id !== threadId))
    }
  }

  return (
    <div
      role={kioskFullscreen ? 'dialog' : undefined}
      aria-modal={kioskFullscreen ? 'true' : undefined}
      aria-label={kioskFullscreen ? 'Galactic Ephemeris & Sound Field Dispenser Kiosk' : undefined}
      className={`${kioskFullscreen ? 'fixed inset-0 z-50 overflow-y-auto bg-[#faf8f4] p-4 sm:p-8' : ''}`}
    >
      {/* Top Kiosk Marquee Banner */}
      <div className="mb-6 rounded-md border border-[#c9c6be] bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded border border-[#b8c8ef] bg-[#e9eefb] flex items-center justify-center text-[#0037b0]">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] px-2 py-0.5 rounded bg-[#0037b0] text-white font-semibold">
                Public Kiosk Prototype
              </span>
              <span className="text-xs font-mono text-[#5e606e]">
                UNIT #0172 · WATERWORKS TORONTO (505 BRANT ST)
              </span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-medium text-[#141413] mt-1">
              Galactic Ephemeris &amp; Sound Field Dispenser
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEffectsMuted(m => !m)}
            aria-label={soundEffectsMuted ? 'Mech SFX Muted' : 'Mech SFX On'}
            aria-pressed={!soundEffectsMuted}
            className="flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded border border-[#c9c6be] bg-[#faf8f4] text-xs font-mono text-[#141413] hover:border-[#0037b0] hover:bg-white transition-colors cursor-pointer"
            title="Toggle mechanical printer stepper sound"
          >
            {soundEffectsMuted ? <VolumeX className="w-4 h-4 text-[#b51d04]" /> : <Volume2 className="w-4 h-4 text-[#0037b0]" />}
            <span className="hidden sm:inline">{soundEffectsMuted ? 'Mech SFX Muted' : 'Mech SFX On'}</span>
          </button>

          <button
            ref={fullscreenButtonRef}
            type="button"
            onClick={() => setKioskFullscreen(f => !f)}
            className="flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded border border-[#b8c8ef] bg-[#e9eefb] text-xs font-mono text-[#0037b0] font-medium hover:bg-[#dce5f9] transition-colors cursor-pointer"
            title="Toggle dedicated Kiosk installation screen"
          >
            {kioskFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span>{kioskFullscreen ? 'Exit Kiosk Frame' : 'Full Kiosk Mode'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: THE ARCHIVAL VENDING MACHINE CONSOLE */}
        <div className="lg:col-span-5 space-y-5 print:hidden">
          {/* 1. Token Slot & Quick Demo Tokens */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] relative">
            <div className="flex items-center justify-between border-b border-[#dfdcd4] pb-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#166534]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#0037b0] font-semibold">
                  01 · Quick Tokens (Demo Presets)
                </span>
              </div>
              <span className="text-[10px] font-mono text-[#5e606e]">NO COIN REQUIRED</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {PRESET_TOKENS.map(token => (
                <button
                  key={token.id}
                  type="button"
                  onClick={() => handleSelectPreset(token)}
                  className="group p-2.5 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-[#e9eefb]/55 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-[#141413] group-hover:text-[#0037b0]">
                      {token.label}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-[#5e606e] mt-0.5 truncate">
                    {token.sub}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Birth Moment Keypad & Controls */}
          <form
            onSubmit={handleDispense}
            className="rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#dfdcd4] pb-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#0037b0] font-semibold">
                02 · Enter Natal Coordinates
              </span>
              <span className="text-[10px] font-mono text-[#5e606e]">108-SEAT EPHEMERIS</span>
            </div>

            {/* Seeker Stamp */}
            <div>
              <label
                htmlFor="kiosk-seeker-name"
                className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
              >
                <User className="w-3.5 h-3.5 text-[#0037b0]" />
                Seeker Name / Receipt Stamp
              </label>
              <input
                id="kiosk-seeker-name"
                type="text"
                maxLength={28}
                value={seekerName}
                onChange={(e) => setSeekerName(e.target.value)}
                placeholder="e.g. WANDERER #0172"
                className="w-full min-h-[42px] px-3.5 py-2 rounded border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] uppercase tracking-wider focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 transition-colors"
              />
            </div>

            {/* Date & Time Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="kiosk-birth-date"
                  className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#0037b0]" />
                  Birth Date
                </label>
                <input
                  id="kiosk-birth-date"
                  type="date"
                  required
                  value={momentDate}
                  onChange={(e) => setMomentDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="kiosk-local-time"
                  className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-[#0037b0]" />
                  Exact Local Time
                </label>
                <input
                  id="kiosk-local-time"
                  type="time"
                  required
                  value={momentTime}
                  onChange={(e) => setMomentTime(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 transition-colors"
                />
              </div>
            </div>

            {/* Birthplace City Search */}
            <div className="relative" ref={dropdownRef}>
              <label
                htmlFor="kiosk-birthplace-city"
                className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5 text-[#0037b0]" />
                Birthplace City
              </label>
              <input
                id="kiosk-birthplace-city"
                type="text"
                autoComplete="off"
                role="combobox"
                aria-expanded={isCityListboxOpen}
                aria-autocomplete="list"
                aria-controls="kiosk-city-listbox"
                aria-activedescendant={
                  isCityListboxOpen && activeCityIndex >= 0
                    ? `kiosk-city-option-${activeCityIndex}`
                    : undefined
                }
                value={cityQuery}
                onFocus={() => cityQuery.trim().length >= 2 && setDropdownOpen(true)}
                onChange={(e) => {
                  setCityQuery(e.target.value)
                  setDropdownOpen(true)
                  setActiveCityIndex(-1)
                }}
                onKeyDown={handleCityKeyDown}
                placeholder="Search city (e.g. Toronto, Kyoto, Paris)"
                className="w-full min-h-[42px] px-3.5 py-2 rounded border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] placeholder:text-[#8b8d99] focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 transition-colors"
              />

              {isCityListboxOpen && (
                <div
                  id="kiosk-city-listbox"
                  role="listbox"
                  aria-label="Birthplace city suggestions"
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded border border-[#c9c6be] bg-white shadow-[0_12px_32px_rgba(20,20,19,0.12)] max-h-52 overflow-y-auto divide-y divide-[#ece8e0]"
                >
                  {citySuggestions.map((city, idx) => {
                    const isActive = idx === activeCityIndex
                    return (
                      <button
                        key={`${city.name}-${idx}`}
                        id={`kiosk-city-option-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveCityIndex(idx)}
                        onClick={() => handleSelectCity(city)}
                        className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 text-xs font-mono transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#e9eefb] text-[#0037b0]'
                            : 'bg-white text-[#141413] hover:bg-[#e9eefb] hover:text-[#0037b0]'
                        }`}
                      >
                        <span className="font-medium truncate">{city.displayName || city.name}</span>
                        <span className={`text-[10.5px] shrink-0 ${isActive ? 'text-[#0037b0]' : 'text-[#5e606e]'}`}>
                          {city.timezone}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}

              <div className="mt-1.5 flex items-center justify-between text-[10.5px] font-mono text-[#5e606e]">
                <span>Coords: {receipt.coordsDisplay}</span>
                <span>TZ: {receipt.timezoneDisplay}</span>
              </div>
            </div>

            {/* Frame & Paper Stock Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <span
                  id="kiosk-celestial-frame-label"
                  className="block text-[10.5px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5"
                >
                  Celestial Frame
                </span>
                <div
                  role="group"
                  aria-labelledby="kiosk-celestial-frame-label"
                  className="grid grid-cols-2 gap-1 p-1 rounded border border-[#c9c6be] bg-[#f3f0ea]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPerspective('geocentric')
                      calculateSky({
                        mode: skyMode,
                        momentIso: `${momentDate}T${momentTime || '12:00'}`,
                        ianaTimezone: birthParams.timezone || 'America/Toronto',
                        coords: birthParams.latitude !== ''
                          ? { latitude: Number(birthParams.latitude), longitude: Number(birthParams.longitude) }
                          : { latitude: 43.6479, longitude: -79.4001 },
                        confidence: birthParams.confidence || 'exact',
                        persp: 'geocentric',
                        engine: 'horizons',
                      })
                    }}
                    className={`py-1.5 rounded-xs text-[11px] font-mono transition-colors cursor-pointer ${
                      perspective === 'geocentric'
                        ? 'bg-[#0037b0] text-white font-semibold'
                        : 'text-[#5e606e] hover:text-[#141413]'
                    }`}
                  >
                    ⊕ Earth
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPerspective('heliocentric')
                      calculateSky({
                        mode: skyMode,
                        momentIso: `${momentDate}T${momentTime || '12:00'}`,
                        ianaTimezone: birthParams.timezone || 'America/Toronto',
                        coords: birthParams.latitude !== ''
                          ? { latitude: Number(birthParams.latitude), longitude: Number(birthParams.longitude) }
                          : { latitude: 43.6479, longitude: -79.4001 },
                        confidence: birthParams.confidence || 'exact',
                        persp: 'heliocentric',
                        engine: 'horizons',
                      })
                    }}
                    className={`py-1.5 rounded-xs text-[11px] font-mono transition-colors cursor-pointer ${
                      perspective === 'heliocentric'
                        ? 'bg-[#5800c0] text-white font-semibold'
                        : 'text-[#5e606e] hover:text-[#141413]'
                    }`}
                  >
                    ☉ Solar
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="kiosk-paper-roll"
                  className="block text-[10.5px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5"
                >
                  Thermal Paper Roll
                </label>
                <select
                  id="kiosk-paper-roll"
                  value={paperStockId}
                  onChange={(e) => setPaperStockId(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 py-2 rounded border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] focus:outline-none focus:border-[#0037b0] cursor-pointer"
                >
                  {PAPER_STOCKS.map(stock => (
                    <option key={stock.id} value={stock.id}>
                      {stock.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Big Tactile Mechanical Dispense Button */}
            <button
              type="submit"
              disabled={isCalculating || isPrintingReceipt || isCalibratingHold}
              className="w-full min-h-[48px] py-3.5 px-5 rounded-md border border-[#002b8a] bg-[#0037b0] hover:bg-[#002b8a] active:translate-y-0.5 text-white font-mono text-xs sm:text-sm font-semibold tracking-[0.12em] uppercase shadow-[0_4px_0_#001e63] active:shadow-[0_1px_0_#001e63] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
            >
              <Printer className={`w-4 h-4 ${isPrintingReceipt || isCalibratingHold ? 'animate-bounce' : ''}`} />
              <span>
                {isCalibratingHold
                  ? 'Phase 1: Sounding 108 Seats & Alchemy…'
                  : isPrintingReceipt
                    ? `Phase 2: Feeding Thermal Paper (${printProgress}%)…`
                    : 'Dispense Natal Receipt'}
              </span>
            </button>

            {/* 2-STAGE HYBRID AI ALCHEMIST CONSOLE */}
            <div className="pt-3 border-t border-[#dfdcd4] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className={`w-3.5 h-3.5 ${isSynthesizingAi ? 'text-[#8f671e] animate-spin' : 'text-[#166534]'}`} />
                  <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold">
                    2-Stage Hybrid Alchemist
                  </span>
                </div>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded border font-medium ${
                    isSynthesizingAi
                      ? 'border-[#e0c389] bg-[#fdf6e7] text-[#8f671e]'
                      : receipt.deepSynthesis?.stage === 2
                        ? 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
                        : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]'
                  }`}
                >
                  {isSynthesizingAi
                    ? 'Improvising Metaphors…'
                    : receipt.deepSynthesis?.stage === 2
                      ? `Stage 2 · ${(receipt.deepSynthesis.aiModel || 'AI').toUpperCase()}`
                      : 'Stage 1 · Deterministic Seed'}
                </span>
              </div>

              {(() => {
                const chartUnlock = readingData?.chartKey ? getChartUnlock(readingData.chartKey) : null
                const isStage2 = receipt.deepSynthesis?.stage === 2
                const aiAvailable = vaultConfigured || aiSynthesisEnabled
                const runKioskAlchemy = async ({ bypassCache = false, engineOverride = null } = {}) => {
                  if (vaultConfigured && !chartUnlock && (!vaultUser || vaultCredits < 1)) {
                    openPaywallModal(readingData?.chartKey)
                    return
                  }
                  const res = await triggerStage2Alchemy({ bypassCache, engineOverride, manual: true })
                  if (res?.authRequired || res?.paymentRequired) {
                    openPaywallModal(readingData?.chartKey)
                  } else if (res?.ok) {
                    if (vaultConfigured) refreshAccount()
                    triggerReceiptFeed()
                  }
                }
                const buttonLabel = isSynthesizingAi
                  ? 'Improvising…'
                  : vaultConfigured
                    ? isStage2
                      ? `Re-Improvise (${chartUnlock?.reimproviseRemaining ?? 0} left)`
                      : chartUnlock
                        ? 'Generate Stage-2 Alchemy'
                        : vaultUser && vaultCredits > 0
                          ? 'Unlock with 1 Credit'
                          : 'Unlock Alchemy · $12'
                    : aiSynthesisEnabled
                      ? 'Re-Improvise Alchemy'
                      : 'AI synthesis off'

                return (
                  <>
                    <label htmlFor="kiosk-ai-engine" className="sr-only">
                      AI Engine
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        id="kiosk-ai-engine"
                        value={aiEnginePreference}
                        disabled={!aiAvailable || isSynthesizingAi}
                        onChange={(e) => {
                          const nextEngine = e.target.value
                          setAiEnginePreference(nextEngine)
                          if (!vaultConfigured || chartUnlock) {
                            runKioskAlchemy({ bypassCache: false, engineOverride: nextEngine })
                          }
                        }}
                        className="px-2.5 py-2 rounded border border-[#c9c6be] bg-white text-[11px] font-mono text-[#141413] focus:outline-none focus:border-[#0037b0] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="auto">Auto · Primary Alchemist</option>
                        <option value="openrouter">OpenRouter (Gemini 4 Hydrogen)</option>
                        {typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && (
                          <option value="lmstudio">Local LM Studio (127.0.0.1:1234)</option>
                        )}
                      </select>

                      <button
                        type="button"
                        disabled={isSynthesizingAi || !aiAvailable || (vaultConfigured && isStage2 && (chartUnlock?.reimproviseRemaining ?? 0) <= 0)}
                        onClick={() => runKioskAlchemy({ bypassCache: Boolean(isStage2) })}
                        className="px-3 py-2 rounded border border-[#b8c8ef] bg-[#e9eefb] hover:bg-[#dce5f9] text-[11px] font-mono text-[#0037b0] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        title={
                          vaultConfigured
                            ? 'Generate or re-improvise Dual-Mirror Stage-2 Alchemy'
                            : aiSynthesisEnabled
                              ? 'Generate a brand-new set of improvised metaphors for this chart'
                              : 'AI synthesis is disabled until configured for this deployment'
                        }
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${isSynthesizingAi ? 'animate-spin' : ''}`} />
                        <span>{buttonLabel}</span>
                      </button>
                    </div>
                  </>
                )
              })()}

              {aiSynthesisError && (
                <div
                  role="alert"
                  className="text-[10.5px] font-mono text-[#9c503d] bg-[#fdf0ed] border border-[#e7b5ab] rounded px-2.5 py-1.5"
                >
                  Stage-1 Deterministic Seed active — {aiSynthesisError}
                </div>
              )}
            </div>
          </form>

          {/* 3. Built-In Headphone / Handset Sound Field Station */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] space-y-4">
            <div className="flex items-center justify-between border-b border-[#dfdcd4] pb-3">
              <div className="flex items-center gap-2">
                <Headphones className="w-4 h-4 text-[#0037b0]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#0037b0] font-semibold">
                  03 · Sound Field Station
                </span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-medium">
                {receipt.soundPrescription.signatureCode}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded border border-[#dfdcd4] bg-[#faf8f4]">
                <div className="text-[9.5px] font-mono text-[#5e606e]">CHAMBER</div>
                <div className="font-serif text-sm text-[#0037b0] font-semibold mt-0.5">
                  {receipt.soundPrescription.chamber}
                </div>
                <div className="text-[10px] font-mono text-[#5e606e]">
                  {receipt.soundPrescription.lineage}
                </div>
              </div>
              <div className="p-2.5 rounded border border-[#dfdcd4] bg-[#faf8f4]">
                <div className="text-[9.5px] font-mono text-[#5e606e]">CARRIER ROOT</div>
                <div className="font-mono text-sm text-[#141413] font-bold mt-0.5">
                  {receipt.soundPrescription.rootHz} Hz
                </div>
                <div className="text-[10px] font-mono text-[#166534] font-medium">
                  +{receipt.soundPrescription.binauralHz} Hz Binaural
                </div>
              </div>
              <div className="p-2.5 rounded border border-[#dfdcd4] bg-[#faf8f4]">
                <div className="text-[9.5px] font-mono text-[#5e606e]">PARTIALS</div>
                <div className="font-mono text-sm text-[#141413] font-bold mt-0.5">
                  {receipt.soundPrescription.overtones.length} Voices
                </div>
                <div className="text-[10px] font-mono text-[#5e606e]">
                  + Planetary Bells
                </div>
              </div>
            </div>

            {/* Live Oscilloscope Monitor — intentionally dark optical phosphor screen */}
            <div className="relative h-16 rounded border border-[#1f2433] bg-[#0a0e17] overflow-hidden flex items-center justify-center">
              <canvas ref={canvasRef} width={360} height={64} className="w-full h-full" />
              {!isListening && (
                <div className="absolute inset-0 flex items-center justify-center text-[10.5px] font-mono text-[#a6a39a] gap-2 px-3 text-center">
                  <Radio className="w-3.5 h-3.5 text-[#f5d77f] shrink-0" />
                  <span>PUT ON HEADPHONES TO MONITOR LIVE SOUND FIELD</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={toggleHeadphoneListen}
                className={`min-h-[42px] py-2.5 px-3 rounded font-mono text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-[#b51d04] border border-[#b51d04] text-white hover:bg-[#961703]'
                    : 'bg-[#e9eefb] border border-[#b8c8ef] text-[#0037b0] hover:bg-[#dce5f9]'
                }`}
              >
                <Headphones className="w-4 h-4" />
                <span>{isListening ? 'Stop Monitor' : 'Listen Live'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadWav}
                disabled={isRenderingWav}
                className="min-h-[42px] py-2.5 px-3 rounded border border-[#c9c6be] bg-[#faf8f4] hover:bg-white hover:border-[#0037b0] hover:text-[#0037b0] font-mono text-xs text-[#141413] uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isRenderingWav ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#0037b0]" />
                    <span>Synthesizing…</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-[#0037b0]" />
                    <span>Download .WAV</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: THE 80MM THERMAL RECEIPT DISPENSER CHUTE */}
        <div className="lg:col-span-7 flex flex-col items-center">
          {/* Recessed Machined Thermal Printer Mouth */}
          <div className="w-full max-w-[430px] rounded-t-lg border border-[#2d2e33] bg-[#1c1d21] p-3.5 shadow-[0_10px_24px_rgba(20,20,19,0.22)] relative z-20 print:hidden">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#c5c2b9] mb-2 px-1">
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${isPrintingReceipt || isCalibratingHold ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`} />
                {isCalibratingHold
                  ? 'PHASE 1 · SOUNDING 108 SEATS…'
                  : isPrintingReceipt
                    ? 'PHASE 2 · STEPPER FEED · 203 DPI'
                    : 'THERMAL HEAD READY · 80MM ROLL'}
              </span>
              <span>ESC/POS READY</span>
            </div>
            {/* The dark paper slot opening */}
            <div className="h-3 w-full rounded-full bg-[#09090b] border border-white/10 shadow-inner" />
          </div>

          {/* THE EXTRUDED 80MM THERMAL RECEIPT */}
          <div
            style={{
              maxHeight: isCalibratingHold
                ? '220px'
                : isPrintingReceipt
                  ? `${Math.max(12, printProgress) * 34}px`
                  : '14000px',
              transition: isPrintingReceipt || isCalibratingHold ? 'none' : 'max-height 0.4s ease-out',
            }}
            className="w-full max-w-[424px] overflow-hidden -mt-1.5 relative z-10 shadow-[0_18px_48px_rgba(20,20,19,0.16)] border-x border-[#c9c6be]/60 print:max-w-none print:w-[80mm] print:shadow-none print:border-0 print:m-0"
          >
            <article
              id="galactic-thermal-receipt"
              className={`${paperStock.bg} ${paperStock.text} font-mono text-[11px] leading-snug px-5 py-5 relative select-text`}
            >
              {/* Top Perforated Tear-Off Edge */}
              <div
                className="w-full h-2.5 mb-3 opacity-35 print:hidden"
                style={{
                  backgroundImage: `radial-gradient(circle at 6px 0px, transparent 5px, ${paperStock.svgStroke} 5.5px, transparent 6.5px)`,
                  backgroundSize: '12px 10px',
                }}
              />

              {/* Receipt Header */}
              <header className={`text-center border-b-2 border-dashed ${paperStock.border} pb-3`}>
                <div className="text-[10px] tracking-[0.25em] uppercase font-bold">
                  ✦ GALACTIC ASTROLOGY CODEX ✦
                </div>
                <h3 className="text-base font-extrabold tracking-widest uppercase mt-0.5">
                  CELESTIAL EPHEMERIS RECEIPT
                </h3>
                <div className={`text-[10px] ${paperStock.muted} mt-0.5`}>
                  DISPENSER: {receipt.kioskId}
                </div>

                {/* Dithered Monochrome Natal Ecliptic Wheel */}
                <ThermalNatalWheel
                  majorPlacements={majorPlacements}
                  skyPlacements={skyPlacements}
                  chartAngles={chartAngles}
                  strokeColor={paperStock.svgStroke}
                />

                <div className="grid grid-cols-2 text-left text-[10px] gap-y-0.5 pt-2 border-t border-dotted border-current/25">
                  <div><span className={paperStock.muted}>RECEIPT:</span> <b>{receipt.serialNumber}</b></div>
                  <div className="text-right"><span className={paperStock.muted}>JD:</span> <b>{receipt.julianDay}</b></div>
                  <div className="col-span-2"><span className={paperStock.muted}>SEEKER:</span> <b>{receipt.recipientName}</b></div>
                  <div className="col-span-2"><span className={paperStock.muted}>MOMENT:</span> {receipt.localMomentDisplay} ({receipt.timezoneDisplay})</div>
                  <div className="col-span-2"><span className={paperStock.muted}>LOCUS:</span> {receipt.cityDisplay}</div>
                  <div><span className={paperStock.muted}>COORDS:</span> {receipt.coordsDisplay}</div>
                  <div className="text-right uppercase"><span className={paperStock.muted}>FRAME:</span> <b>{receipt.perspective}</b></div>
                  <div className="col-span-2 flex items-center justify-between pt-0.5 border-t border-dotted border-current/20">
                    <span className={paperStock.muted}>SYNTHESIS ENGINE:</span>
                    <b>
                      {isSynthesizingAi
                        ? '⚡ STAGE 2 AI IMPROVISING…'
                        : (receipt.deepSynthesis?.engineLabel || 'STAGE 1 CODEX SEED').toUpperCase()}
                    </b>
                  </div>
                </div>
              </header>

              {/* SECTION I: THE POPULATED PLANETARY COURTS */}
              <section className={`py-3 border-b-2 border-dashed ${paperStock.border}`}>
                <div className={`${paperStock.accentBg} ${paperStock.accentText} text-[10px] font-bold tracking-[0.16em] uppercase px-2 py-0.5 text-center mb-1.5`}>
                  🏛️ I. THE POPULATED PLANETARY COURTS
                </div>
                <p className={`text-[9.5px] ${paperStock.muted} mb-2 leading-tight`}>
                  The Courts group your asteroids by the major planet they answer to via proximity, showing which archetypal King or Queen directs their specialized labor.
                </p>

                {/* Compact Ecliptic Coordinate Ledger */}
                <div className={`p-2 mb-2.5 border border-dotted ${paperStock.border} space-y-0.5`}>
                  <div className={`flex justify-between text-[9px] font-bold uppercase ${paperStock.muted} pb-0.5 border-b border-dotted ${paperStock.border}`}>
                    <span>PLANETARY LONGITUDE</span>
                    <span>LEADING COURTIER (ORB)</span>
                  </div>
                  {receipt.planetaryRows.map((row) => (
                    <div key={row.name} className="flex items-baseline justify-between text-[10px]">
                      <span className="font-bold">
                        {row.symbol} {row.name.padEnd(7, '\u00A0')} <span className="font-normal">{row.degree}</span>
                      </span>
                      <span className="text-right truncate max-w-[180px]">
                        {row.seatNumber ? (
                          <>
                            <b>{row.seatName}</b> <span className={paperStock.muted}>({row.orb})</span>
                          </>
                        ) : (
                          <span className={paperStock.muted}>· SILENT COURT ·</span>
                        )}
                      </span>
                    </div>
                  ))}
                  {receipt.angleRows.length > 0 && (
                    <div className={`pt-1 mt-1 border-t border-dotted ${paperStock.border} space-y-0.5`}>
                      {receipt.angleRows.map((ang) => (
                        <div key={ang.name} className="flex items-baseline justify-between text-[10px]">
                          <span className="font-bold">
                            ⌖ {ang.name.padEnd(7, '\u00A0')} <span className="font-normal">{ang.degree}</span>
                          </span>
                          <span className="text-right truncate max-w-[180px]">
                            {ang.seatNumber ? (
                              <>
                                <b>{ang.seatName}</b> <span className={paperStock.muted}>({ang.orb})</span>
                              </>
                            ) : (
                              <span className={paperStock.muted}>{ang.seatName}</span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Detailed Court Archetype Synthesis Cards */}
                <div className="space-y-3">
                  {(receipt.deepSynthesis?.synthesizedCourts || []).map((court) => (
                    <div
                      key={court.planetName}
                      className={`p-2.5 border ${paperStock.border} space-y-1.5`}
                    >
                      <div className={`flex items-baseline justify-between border-b border-dotted ${paperStock.border} pb-1`}>
                        <div>
                          <div className="font-extrabold text-[11px] uppercase tracking-wide">
                            {court.planetSymbol} {court.planetName}’s Court
                          </div>
                          <div className={`text-[9.5px] ${paperStock.muted}`}>
                            ({court.planetSubtitle})
                          </div>
                        </div>
                        <span className="text-[9.5px] font-bold uppercase">
                          {court.courtiers.length} {court.courtiers.length === 1 ? 'Voice' : 'Voices'}
                        </span>
                      </div>

                      {/* Courtiers & Orbs Table */}
                      <div className="space-y-0.5 py-0.5">
                        {court.courtiers.map((ct) => (
                          <div
                            key={`${court.planetName}-${ct.seatNumber}`}
                            onClick={() => setSelectedSeat(Number(ct.seatNumber))}
                            className="flex items-baseline justify-between text-[10px] cursor-pointer hover:opacity-70"
                            title="Inspect Seat in Codex"
                          >
                            <span className="font-bold">
                              • {ct.name} <span className={`font-normal ${paperStock.muted}`}>({ct.cat})</span>
                            </span>
                            <span className={paperStock.muted}>
                              <b>{ct.orbLabel}</b> ({ct.tier})
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Core Archetypal Focus & Unified Synthesis */}
                      <div className={`pt-1 border-t border-dotted ${paperStock.border} text-[10px] leading-relaxed`}>
                        <div className="font-extrabold uppercase tracking-wide mb-0.5">
                          ▸ {court.focusTitle}
                        </div>
                        <p className="font-sans text-[10.5px] leading-snug">
                          {court.narrative}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* DUAL-MIRROR BRIDGE: EARTH VESSEL <-> SOLAR SOUL ROOT */}
                {receipt.deepSynthesis?.companionCourts?.length > 0 && (
                  <div className={`mt-3 pt-2.5 border-t-2 border-dotted ${paperStock.border} space-y-1.5`}>
                    <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
                      <span>🪞 DUAL-MIRROR: {receipt.deepSynthesis.companionFrameLabel}</span>
                      <span className={paperStock.muted}>COMPANION COURTS</span>
                    </div>
                    <div className="space-y-1 text-[9.5px]">
                      {receipt.deepSynthesis.companionCourts.map((cc) => (
                        <div key={`comp-${cc.planetName}`} className="flex items-baseline justify-between">
                          <span className="font-bold">
                            {cc.planetSymbol} {cc.planetName}’s Court:
                          </span>
                          <span className="text-right truncate max-w-[215px]">
                            {cc.courtiers.map(m => `${m.name} (${m.orbLabel})`).join(' · ')}
                          </span>
                        </div>
                      ))}
                    </div>
                    {receipt.deepSynthesis.dualMirrorBridge && (
                      <p className="font-sans text-[10px] leading-snug pt-0.5 italic">
                        {receipt.deepSynthesis.dualMirrorBridge}
                      </p>
                    )}
                  </div>
                )}
              </section>

              {/* SECTION II: THE ECLIPTIC LATTICE (STRUCTURAL IRONWORK) */}
              {receipt.deepSynthesis?.eclipticLattice?.length > 0 && (
                <section className={`py-3 border-b-2 border-dashed ${paperStock.border}`}>
                  <div className={`${paperStock.accentBg} ${paperStock.accentText} text-[10px] font-bold tracking-[0.16em] uppercase px-2 py-0.5 text-center mb-1.5`}>
                    🕸️ II. THE ECLIPTIC LATTICE (STRUCTURAL IRON)
                  </div>
                  <p className={`text-[9.5px] ${paperStock.muted} mb-2.5 leading-tight`}>
                    The Lattice maps the tightest decagonal geometry in your chart (36° · 72° · 108° · 144° · 180°). These are not passing themes; they are structural ironwork.
                  </p>

                  <div className="space-y-3">
                    {receipt.deepSynthesis.eclipticLattice.map((group) => (
                      <div key={group.family} className={`pb-2.5 border-b border-dotted ${paperStock.border} last:border-0 last:pb-0`}>
                        <div className="font-extrabold text-[10.5px] uppercase tracking-wide">
                          {group.icon} {group.title}
                        </div>
                        <div className={`text-[9.5px] ${paperStock.muted} mb-1.5 leading-tight`}>
                          {group.subtitle}
                        </div>

                        <div className="space-y-2 pl-1">
                          {group.aspects.map((asp, idx) => (
                            <div key={`${group.family}-${idx}`} className="text-[10px] leading-snug">
                              <div>
                                <span className="font-extrabold">
                                  • {asp.pairTitle} ({asp.orbLabel}):
                                </span>{' '}
                                <span className="font-bold underline decoration-dotted">
                                  {asp.headline}
                                </span>
                              </div>
                              <p className="font-sans text-[10px] mt-0.5 leading-snug opacity-95">
                                {asp.bodyText}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* SECTION III: TIGHTEST & WORKING ASTEROID CONJUNCTIONS */}
              {(receipt.deepSynthesis?.tightConjunctions?.length > 0 ||
                receipt.deepSynthesis?.workingConjunctions?.length > 0) && (
                <section className={`py-3 border-b-2 border-dashed ${paperStock.border}`}>
                  <div className={`${paperStock.accentBg} ${paperStock.accentText} text-[10px] font-bold tracking-[0.16em] uppercase px-2 py-0.5 text-center mb-2`}>
                    🪐 III. TIGHTEST &amp; WORKING CONJUNCTIONS
                  </div>

                  {/* Under 1° — Highly Potent */}
                  {receipt.deepSynthesis?.tightConjunctions?.length > 0 && (
                    <div className="mb-3">
                      <div className={`font-extrabold text-[10.5px] uppercase border-b border-dotted ${paperStock.border} pb-1 mb-1.5`}>
                        🪐 The Tightest Orbs (&lt; 1° — Highly Potent)
                      </div>
                      <div className="space-y-2.5">
                        {receipt.deepSynthesis.tightConjunctions.map((c) => (
                          <div
                            key={`tight-${c.seatNumber}-${c.hostName}`}
                            onClick={() => setSelectedSeat(Number(c.seatNumber))}
                            className="text-[10px] leading-snug cursor-pointer hover:opacity-80"
                          >
                            <div className="font-extrabold text-[10.5px]">
                              • {c.title}
                            </div>
                            <p className="font-sans text-[10px] mt-0.5 leading-snug">
                              {c.prose}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 1° to 2.6° — Active Themes */}
                  {receipt.deepSynthesis?.workingConjunctions?.length > 0 && (
                    <div>
                      <div className={`font-extrabold text-[10.5px] uppercase border-b border-dotted ${paperStock.border} pb-1 mb-1.5`}>
                        ⚡ The Working Orbs (1° to 2.6° — Active Themes)
                      </div>
                      <div className="space-y-2.5">
                        {receipt.deepSynthesis.workingConjunctions.map((c) => (
                          <div
                            key={`work-${c.seatNumber}-${c.hostName}`}
                            onClick={() => setSelectedSeat(Number(c.seatNumber))}
                            className="text-[10px] leading-snug cursor-pointer hover:opacity-80"
                          >
                            <div className="font-extrabold text-[10.5px]">
                              • {c.title}
                            </div>
                            <p className="font-sans text-[10px] mt-0.5 leading-snug">
                              {c.prose}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* SECTION IV: THE 10-GATE WALK & STAR LINEAGE BRAID */}
              <section className={`py-3 border-b-2 border-dashed ${paperStock.border}`}>
                <div className={`${paperStock.accentBg} ${paperStock.accentText} text-[10px] font-bold tracking-[0.18em] uppercase px-2 py-0.5 text-center mb-2`}>
                  IV. 10-GATE WALK ({receipt.speakingGatesCount}/10 SPEAKING)
                </div>

                <div className="space-y-1 text-[10px]">
                  {receipt.gateWalkRows.map((g) => (
                    <div key={g.gate} className="flex items-center justify-between">
                      <span>
                        <b>G{g.gate}</b> {g.name.slice(0, 14).padEnd(14, '\u00A0')}
                      </span>
                      <span className="font-bold">
                        {g.speaking ? '████' : '····'}
                      </span>
                      <span className={`text-right truncate w-36 ${g.speaking ? 'font-semibold' : paperStock.muted}`}>
                        {g.speaking ? g.voiceLabel : 'MEASURED SILENCE'}
                      </span>
                    </div>
                  ))}
                </div>

                {receipt.deepSynthesis?.braidLineage && (
                  <div className={`mt-2.5 pt-2 border-t border-dotted ${paperStock.border} space-y-1.5 text-[10px]`}>
                    <div className="flex justify-between">
                      <span className={paperStock.muted}>STAR LINEAGE BRAID:</span>
                      <b>{receipt.deepSynthesis.braidLineageName.toUpperCase()} · RING {receipt.deepSynthesis.braidLineage.ring}</b>
                    </div>
                    <div className="italic text-[10px]">
                      “{receipt.deepSynthesis.braidLineage.quote}”
                    </div>
                    <div className={`text-[9.5px] ${paperStock.muted}`}>
                      <b>TALISMANS:</b> {receipt.deepSynthesis.braidLineage.crystals}
                    </div>
                  </div>
                )}
              </section>

              {/* SECTION V: ACOUSTIC SOUND FIELD PRESCRIPTION */}
              <section className={`py-3 border-b-2 border-dashed ${paperStock.border}`}>
                <div className={`${paperStock.accentBg} ${paperStock.accentText} text-[10px] font-bold tracking-[0.18em] uppercase px-2 py-0.5 text-center mb-2`}>
                  V. DISPENSED SOUND FIELD RECIPE
                </div>

                <div className="space-y-1 text-[10px]">
                  <div className="flex justify-between">
                    <span className={paperStock.muted}>CHAMBER / LINEAGE:</span>
                    <b>{receipt.soundPrescription.chamber.toUpperCase()} · {receipt.soundPrescription.lineage.toUpperCase()}</b>
                  </div>
                  <div className="flex justify-between">
                    <span className={paperStock.muted}>FUNDAMENTAL CARRIER:</span>
                    <b>{receipt.soundPrescription.rootHz} Hz (BINAURAL +{receipt.soundPrescription.binauralHz} Hz)</b>
                  </div>
                  <div className={`pt-1 mt-1 border-t border-dotted ${paperStock.border}`}>
                    {receipt.soundPrescription.overtones.map((ov) => (
                      <div key={ov.name} className="flex justify-between text-[9.5px]">
                        <span>▸ {ov.name}</span>
                        <span><b>{ov.hz} Hz</b> ({ov.ratioLabel.split('·')[0].trim()})</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* SECTION VI: STARLINE SEED VOW & MIRROR CONSECRATION */}
              <section className={`py-3 border-b-2 border-dashed ${paperStock.border}`}>
                <div className="text-center text-[10px] font-bold uppercase tracking-widest mb-1.5">
                  ✦ VI. STARLINE VOW &amp; CONSECRATION ✦
                </div>

                <blockquote className={`p-2.5 border ${paperStock.border} text-[10.5px] font-bold italic text-center leading-relaxed mb-2`}>
                  “{receipt.sentence}”
                </blockquote>

                {receipt.deepSynthesis?.alchemicalCrucible && (
                  <div className="font-sans text-[10px] leading-snug mb-2.5 px-1">
                    {receipt.deepSynthesis.alchemicalCrucible}
                  </div>
                )}

                {receipt.deepSynthesis?.starlineSeedVow && (
                  <div className={`p-2 border border-dotted ${paperStock.border} text-[10px] leading-snug mb-2`}>
                    <div className={`text-[9px] uppercase tracking-widest font-bold ${paperStock.muted} mb-0.5`}>
                      THE STARLINE SEED VOW
                    </div>
                    <div className="font-serif italic font-semibold">
                      “{receipt.deepSynthesis.starlineSeedVow}”
                    </div>
                  </div>
                )}

                {receipt.primaryMirrorSeat?.mirror && (
                  <div className={`mt-2 pt-2 border-t border-dotted ${paperStock.border} text-center`}>
                    <div className={`text-[9px] uppercase tracking-widest ${paperStock.muted}`}>
                      SEAT #{receipt.primaryMirrorSeat.seatNumber} ({receipt.primaryMirrorSeat.name.toUpperCase()}) MIRROR CONSECRATION
                    </div>
                    <div className="text-[10.5px] font-bold mt-0.5">
                      “{receipt.primaryMirrorSeat.mirror}”
                    </div>
                  </div>
                )}
              </section>

              {/* SECTION VII: INTERACTIVE "DEEPEN THIS THREAD" ADDENDUM DISPENSER */}
              {receipt.deepSynthesis?.followUpThreads?.length > 0 && (
                <section className={`py-3 border-b-2 border-dashed ${paperStock.border}`}>
                  <div className={`${paperStock.accentBg} ${paperStock.accentText} text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-0.5 text-center mb-1.5`}>
                    ✦ VII. LOOK CLOSER · DEEPEN THIS THREAD ✦
                  </div>
                  <p className={`text-[9.5px] ${paperStock.muted} mb-2 leading-tight text-center`}>
                    Tap any question below to dispense an Alchemical Addendum Slip for this layer:
                  </p>

                  <div className="space-y-2">
                    {receipt.deepSynthesis.followUpThreads.map((thread, idx) => {
                      const isExpanded = activeThreadIds.includes(thread.id)
                      return (
                        <div key={thread.id} className={`border ${paperStock.border} p-2 transition-all`}>
                          <button
                            type="button"
                            onClick={() => handleToggleFollowUpThread(thread.id)}
                            className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <div className="font-extrabold text-[10px] uppercase tracking-wide">
                                [{idx + 1}] {thread.label}
                              </div>
                              <div className={`text-[9.5px] ${paperStock.muted} leading-tight mt-0.5`}>
                                {thread.promptQuestion}
                              </div>
                            </div>
                            <span className="text-[10px] font-extrabold shrink-0 px-1.5 py-0.5 border border-current">
                              {isExpanded ? '−' : '+ PRINT'}
                            </span>
                          </button>

                          {isExpanded && (
                            <div className={`mt-2 pt-2 border-t border-dotted ${paperStock.border} font-sans text-[10px] leading-snug space-y-1 animate-in fade-in duration-200`}>
                              <div className={`font-mono text-[9px] uppercase font-bold ${paperStock.muted}`}>
                                ▸ DISPENSED ADDENDUM TRANSMISSION:
                              </div>
                              <p>{thread.transmission}</p>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

              {/* FOOTER: QR CODE & BARCODE */}
              <footer className="pt-3 text-center">
                <div className="flex items-center justify-between gap-3 px-2">
                  {/* Deterministic 21x21 QR Code SVG */}
                  <div className={`p-1.5 border ${paperStock.border} shrink-0`}>
                    <svg viewBox="0 0 21 21" className="w-20 h-20" shapeRendering="crispEdges">
                      {receipt.qrMatrix.map((row, rIdx) =>
                        row.map((cell, cIdx) =>
                          cell ? (
                            <rect
                              key={`${rIdx}-${cIdx}`}
                              x={cIdx}
                              y={rIdx}
                              width={1}
                              height={1}
                              fill={paperStock.svgStroke}
                            />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>

                  <div className="text-left text-[9.5px] space-y-1 flex-1">
                    <div className="font-bold uppercase tracking-wider">
                      🎧 AUDIO VIAL UNSEALED
                    </div>
                    <p className={paperStock.muted}>
                      Scan QR or plug headphones into the kiosk jack to hear your {receipt.soundPrescription.rootHz} Hz {receipt.soundPrescription.lineage} Sound Field.
                    </p>
                    <div className="font-bold pt-0.5">
                      ID: {receipt.serialNumber}
                    </div>
                  </div>
                </div>

                {/* 1D Barcode Strip */}
                <div className="mt-3 pt-2 border-t border-dotted border-current/25">
                  <svg viewBox="0 0 240 28" className="w-full h-7" preserveAspectRatio="none">
                    {Array.from({ length: 58 }, (_, i) => {
                      const code = receipt.serialNumber.charCodeAt(i % receipt.serialNumber.length)
                      const w = ((i * 7 + code) % 3) + 1
                      const show = (i + code) % 2 === 0
                      return show ? (
                        <rect
                          key={i}
                          x={i * 4.1}
                          y={0}
                          width={w * 1.1}
                          height={28}
                          fill={paperStock.svgStroke}
                        />
                      ) : null
                    })}
                  </svg>
                  <div className={`text-[9px] tracking-[0.28em] uppercase mt-1 ${paperStock.muted}`}>
                    *{receipt.serialNumber}-{receipt.soundPrescription.signatureCode}*
                  </div>
                </div>
              </footer>

              {/* Bottom Perforated Tear-Off Teeth */}
              <div
                className="w-full h-3 mt-4 opacity-40 print:hidden"
                style={{
                  backgroundImage: `radial-gradient(circle at 6px 10px, transparent 5px, ${paperStock.svgStroke} 5.5px, transparent 6.5px)`,
                  backgroundSize: '12px 10px',
                }}
              />
            </article>
          </div>

          {/* Receipt Action Controls Bar */}
          <div className="w-full max-w-[424px] mt-4 space-y-2 print:hidden">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={handlePrintThermal}
                className="min-h-[38px] py-2 px-2.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] hover:bg-[#dce5f9] font-mono text-[10.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                title="Standard 80mm OS Print Dialog"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>OS Print</span>
              </button>

              <button
                type="button"
                onClick={handleHardwareEscPosPrint}
                className="min-h-[38px] py-2 px-2.5 rounded border border-[#b9dfc7] bg-[#eef7f1] text-[#166534] hover:bg-[#dff0e5] font-mono text-[10.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                title="Direct WebUSB / WebSerial ESC/POS Hardware Thermal Printer (Epson / Star)"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>USB POS</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTxt}
                className="min-h-[38px] py-2 px-2.5 rounded border border-[#c9c6be] bg-white text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] font-mono text-[10.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#0037b0]" />
                <span>.TXT Slip</span>
              </button>

              <button
                type="button"
                onClick={handleCopyTxt}
                className="min-h-[38px] py-2 px-2.5 rounded border border-[#c9c6be] bg-white text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] font-mono text-[10.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedSlip ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5 text-[#0037b0]" />}
                <span>{copiedSlip ? 'Copied!' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={triggerReceiptFeed}
                className="min-h-[38px] py-2 px-2.5 rounded border border-[#c9c6be] bg-white text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] font-mono text-[10.5px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#0037b0]" />
                <span>Re-Feed</span>
              </button>
            </div>

            {printerStatusMsg && (
              <div className="text-center text-[10.5px] font-mono text-[#0037b0] bg-[#e9eefb] border border-[#b8c8ef] rounded py-1.5 px-3">
                {printerStatusMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
