import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react'
import precompiledGlyphs from 'virtual:codex-glyphs'
import {
  GROUPS,
  CHORDS,
} from '../codex.js'
import {
  DECAGONAL_NODES,
  HELIOCENTRIC_MAJOR_BODIES,
  MAJOR_BODIES,
  chartAngles,
  wholeSignHouses,
  zonedDateTime,
} from '../chart.js'
import { fetchEphemerisInBatches, placementsBySeat, uniqueMeasuredBodies } from '../sky.js'

const READING_TABS = new Set(['reading', 'vending', 'walk'])

let readingEnginePromise = null
function importReadingEngine() {
  if (!readingEnginePromise) {
    readingEnginePromise = import('../reading-engine.js')
  }
  return readingEnginePromise
}

const CodexContext = createContext(null)

export function CodexProvider({ children }) {
  // Precompiled codex glyphs from build-time Vite virtual module
  const glyphs = precompiledGlyphs
  const [lineages, setLineages] = useState([])
  const [readingEngine, setReadingEngine] = useState(null)
  const glyphByNumber = useMemo(() => new Map(glyphs.map(g => [g.number, g])), [glyphs])

  // Navigation state
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab')
      if (tabParam) return tabParam
    }
    return 'mandala'
  }) // 'mandala' | 'reading' | 'vending' | 'lineages' | 'codex' | 'orrery'
  const [perspective, setPerspective] = useState('geocentric') // 'heliocentric' | 'geocentric'
  const [selectedSeat, setSelectedSeat] = useState(1)
  const [selectedLineage, setSelectedLineage] = useState(null)
  const [activeHighlight, setActiveHighlight] = useState(null) // { type: 'seat'|'node'|'planet'|'chord', id: string|number }
  const [soundingEnabled, setSoundingEnabled] = useState(false)
  const [chamberNotes, setChamberNotes] = useState({}) // { [seatNumber]: string } kept in session memory only

  // Sky & Calculation state
  const [skyMode, setSkyMode] = useState('birth') // 'live' | 'birth'
  const [skyTimestamp, setSkyTimestamp] = useState(() => new Date().toISOString())
  const [skyPlacements, setSkyPlacements] = useState(new Map())
  const [majorPlacements, setMajorPlacements] = useState([])
  const [chartAnglesState, setChartAnglesState] = useState(null)
  const [angleConfidence, setAngleConfidence] = useState('exact')
  const [houses, setHouses] = useState(null)
  const [isCalculating, setIsCalculating] = useState(false)
  const [progressMsg, setProgressMsg] = useState('')
  const [ephemerisSource, setEphemerisSource] = useState('Codex Instant Keplerian + JPL Epoch Anchors')
  const [abortController, setAbortController] = useState(null)

  // Birth chart parameters (Defaulting to Waterworks Toronto coordinates for kiosk readiness)
  const [birthParams, setBirthParams] = useState({
    name: 'WANDERER #0172',
    moment: '1990-05-20T00:56',
    confidence: 'exact',
    city: 'Toronto, Ontario, Canada',
    latitude: 43.6479,
    longitude: -79.4001,
    timezone: 'America/Toronto',
    placeResolved: {
      name: 'Toronto',
      displayName: 'Toronto, Ontario, Canada',
      latitude: 43.6479,
      longitude: -79.4001,
      timezone: 'America/Toronto',
    },
  })

  // Retained natal field for live-sky comparison
  const [natalField, setNatalField] = useState(null)

  // Stage-2 Live AI Alchemist state
  const [stage2Cache, setStage2Cache] = useState(null) // { chartKey, response }
  const [isSynthesizingAi, setIsSynthesizingAi] = useState(false)
  const [aiEnginePreference, setAiEnginePreference] = useState('auto')
  const [aiSynthesisError, setAiSynthesisError] = useState(null)
  const aiSynthesisEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_AI_SYNTHESIS === 'true'

  const isReadingTab = READING_TABS.has(activeTab)

  // Lazy-load and parse lineages only when the lineages tab is active
  useEffect(() => {
    if (activeTab !== 'lineages' || lineages.length > 0) return
    let cancelled = false
    import('../lineages-loader.js')
      .then(({ loadLineages }) => {
        if (!cancelled) setLineages(loadLineages())
      })
      .catch((err) => {
        console.error('Failed to load lineages:', err)
      })
    return () => {
      cancelled = true
    }
  }, [activeTab, lineages.length])

  // Lazy-load Stage-1 reading assembly engine only when a reading-capable tab is active
  useEffect(() => {
    if (!isReadingTab || readingEngine) return
    let cancelled = false
    importReadingEngine()
      .then((mod) => {
        if (!cancelled) setReadingEngine(mod)
      })
      .catch((err) => {
        console.error('Failed to load reading engine:', err)
      })
    return () => {
      cancelled = true
    }
  }, [isReadingTab, readingEngine])

  // Calculate Stage-1 deterministic canonical reading derived from placements
  const stage1ReadingData = useMemo(() => {
    if (!readingEngine || !isReadingTab || !skyPlacements.size || !majorPlacements.length) return null
    return readingEngine.computeStage1Reading({
      glyphs,
      glyphByNumber,
      skyPlacements,
      majorPlacements,
      chartAnglesState,
      angleConfidence,
      perspective,
      skyTimestamp,
    })
  }, [readingEngine, isReadingTab, glyphs, glyphByNumber, skyPlacements, majorPlacements, chartAnglesState, angleConfidence, perspective, skyTimestamp])

  // Merge Stage-1 deterministic seed + Stage-2 live AI alchemy when ready
  const readingData = useMemo(() => {
    if (!stage1ReadingData) return null
    if (stage2Cache && stage2Cache.chartKey === stage1ReadingData.chartKey && stage2Cache.response && readingEngine) {
      const mergedDeep = readingEngine.mergeStage2Synthesis(stage1ReadingData.deepSynthesis, stage2Cache.response)
      return {
        ...stage1ReadingData,
        sentence: mergedDeep?.richFinalSentence || stage1ReadingData.sentence,
        deepSynthesis: mergedDeep,
      }
    }
    return stage1ReadingData
  }, [stage1ReadingData, stage2Cache, readingEngine])

  // Stage-2 Live AI Alchemist trigger
  const triggerStage2Alchemy = useCallback(async ({ bypassCache = false, engineOverride = null } = {}) => {
    let resolvedStage1 = stage1ReadingData
    if (!resolvedStage1?.deepSynthesis) {
      if (!skyPlacements.size || !majorPlacements.length) return
      const engineMod = readingEngine || await importReadingEngine()
      if (!readingEngine) setReadingEngine(engineMod)
      resolvedStage1 = engineMod.computeStage1Reading({
        glyphs,
        glyphByNumber,
        skyPlacements,
        majorPlacements,
        chartAnglesState,
        angleConfidence,
        perspective,
        skyTimestamp,
      })
    }
    if (!resolvedStage1?.deepSynthesis) return
    const targetKey = resolvedStage1.chartKey
    const engine = engineOverride || aiEnginePreference

    setIsSynthesizingAi(true)
    setAiSynthesisError(null)

    try {
      const speakingGates = (resolvedStage1.gatesOcc || [])
        .filter(g => !g.silent)
        .map(g => `Gate ${g.gate} (${g.name}: ${g.contacts?.[0]?.glyph?.name || 'Active'})`)
        .join(', ')

      const packet = {
        perspective,
        skyMode,
        speakingGatesSummary: speakingGates,
        ...resolvedStage1.deepSynthesis,
      }

      const res = await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packet,
          preferredEngine: engine,
          bypassCache,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`)
      }
      setStage2Cache({
        chartKey: targetKey,
        response: data,
      })
      return data
    } catch (err) {
      setAiSynthesisError(err.message)
      return null
    } finally {
      setIsSynthesizingAi(false)
    }
  }, [
    stage1ReadingData,
    readingEngine,
    glyphs,
    glyphByNumber,
    skyPlacements,
    majorPlacements,
    chartAnglesState,
    angleConfidence,
    skyTimestamp,
    aiEnginePreference,
    perspective,
    skyMode,
  ])

  // Automatically trigger Stage-2 AI Alchemist whenever a new Stage-1 chart settles on a reading-capable tab
  useEffect(() => {
    if (!aiSynthesisEnabled) return
    if (!isReadingTab) return
    if (!stage1ReadingData?.chartKey) return
    if (stage2Cache?.chartKey === stage1ReadingData.chartKey) return
    triggerStage2Alchemy({ bypassCache: false })
  }, [aiSynthesisEnabled, isReadingTab, stage1ReadingData?.chartKey, stage2Cache?.chartKey, triggerStage2Alchemy])

  // Calculation dispatcher
  const calculateSky = useCallback(async ({
    mode = 'birth',
    momentIso,
    coords = null,
    ianaTimezone = null,
    confidence = 'exact',
    persp = perspective,
    engine = 'horizons', // 'horizons' | 'instant' anchor-only preview
  } = {}) => {
    if (abortController) {
      abortController.abort()
    }
    const controller = new AbortController()
    setAbortController(controller)
    setIsCalculating(true)
    setProgressMsg('Attuning to the celestial ephemeris…')

    try {
      const isHelio = persp === 'heliocentric'
      let instantDate = new Date()

      if (momentIso) {
        if (ianaTimezone && !momentIso.endsWith('Z')) {
          try {
            // Normalize YYYY-MM-DDTHH:mm(:ss) to YYYY-MM-DDTHH:mm
            const normalizedLocal = momentIso.slice(0, 16)
            instantDate = zonedDateTime(normalizedLocal, ianaTimezone)
          } catch {
            instantDate = new Date(momentIso)
          }
        } else {
          instantDate = new Date(momentIso)
        }
      }

      if (!Number.isFinite(instantDate.getTime())) {
        instantDate = new Date()
      }

      const instant = instantDate.toISOString()
      setSkyTimestamp(instant)
      setSkyMode(mode)

      let glyphPlacements
      let majors
      let sourceLabel = 'Codex Instant Keplerian + JPL Epoch Anchors'

      if (engine === 'horizons') {
        const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
        const bodies = [...uniqueMeasuredBodies(glyphs), ...majorBodies]
        const result = await fetchEphemerisInBatches({
          timestamp: instant,
          bodies,
          center: persp,
          signal: controller.signal,
          onProgress: ({ completed, total }) => {
            setProgressMsg(`Receiving JPL Horizons (${completed}/${total})…`)
          },
        })
        glyphPlacements = placementsBySeat(result.placements, glyphs)
        majors = result.placements.filter(p => majorBodies.some(b => b.command === p.command)).map(p => {
          const meta = majorBodies.find(b => b.command === p.command)
          return { ...p, symbol: meta?.symbol || '✦' }
        })
        sourceLabel = 'NASA/JPL Horizons Ephemeris'
      } else {
        const { computeInstantSky } = await import('../instant-ephemeris.js')
        if (controller.signal.aborted) {
          throw new DOMException('Aborted', 'AbortError')
        }
        const instantResult = computeInstantSky({ glyphs, instant, perspective: persp })
        glyphPlacements = instantResult.glyphPlacements
        majors = instantResult.majorPlacements
        sourceLabel = instantResult.source
      }

      setSkyPlacements(glyphPlacements)
      setMajorPlacements(majors)
      setEphemerisSource(sourceLabel)

      // Compute angles and houses for geocentric charts with coordinates
      const targetCoords = coords || (birthParams.latitude !== '' && birthParams.longitude !== ''
        ? { latitude: Number(birthParams.latitude), longitude: Number(birthParams.longitude) }
        : null)

      let computedAngles = null
      if (!isHelio && targetCoords && Number.isFinite(Number(targetCoords.latitude)) && Number.isFinite(Number(targetCoords.longitude)) && confidence !== 'unknown') {
        computedAngles = chartAngles(
          instantDate,
          Number(targetCoords.latitude),
          Number(targetCoords.longitude),
        )
        setChartAnglesState(computedAngles)
        setAngleConfidence(confidence)
        if (computedAngles.ascendant != null) {
          setHouses(wholeSignHouses(computedAngles.ascendant))
        } else {
          setHouses(null)
        }
      } else {
        setChartAnglesState(null)
        setAngleConfidence(null)
        setHouses(null)
      }

      if (mode === 'birth') {
        setNatalField({
          instant,
          placements: glyphPlacements,
          planets: majors,
          angles: computedAngles,
        })
      }

      setProgressMsg('')
      setIsCalculating(false)
    } catch (err) {
      if (err.name === 'AbortError') {
        setProgressMsg('Calculation paused.')
      } else {
        console.error('Ephemeris error:', err)
        setProgressMsg(`Ephemeris error: ${err.message || 'Check connection.'}`)
      }
      setIsCalculating(false)
    }
  }, [glyphs, perspective, abortController, birthParams.latitude, birthParams.longitude])

  // Auto-calculate initial natal chart on mount
  useEffect(() => {
    calculateSky({
      mode: 'birth',
      momentIso: '1990-05-20T00:56',
      ianaTimezone: 'America/Toronto',
      coords: { latitude: 43.6479, longitude: -79.4001 },
      confidence: 'exact',
      persp: 'geocentric',
      engine: 'horizons',
    })
  }, [])

  const selectedGlyph = useMemo(() => {
    return glyphByNumber.get(selectedSeat) || glyphs[0]
  }, [glyphByNumber, selectedSeat, glyphs])

  const value = {
    glyphs,
    glyphByNumber,
    lineages,
    groups: GROUPS,
    chords: CHORDS,
    nodes: DECAGONAL_NODES,
    activeTab,
    setActiveTab,
    perspective,
    setPerspective,
    selectedSeat,
    setSelectedSeat,
    selectedGlyph,
    selectedLineage,
    setSelectedLineage,
    activeHighlight,
    setActiveHighlight,
    soundingEnabled,
    setSoundingEnabled,
    chamberNotes,
    setChamberNotes,
    skyMode,
    setSkyMode,
    skyTimestamp,
    skyPlacements,
    majorPlacements,
    chartAngles: chartAnglesState,
    angleConfidence,
    houses,
    isCalculating,
    progressMsg,
    ephemerisSource,
    birthParams,
    setBirthParams,
    natalField,
    readingData,
    calculateSky,
    isSynthesizingAi,
    aiEnginePreference,
    setAiEnginePreference,
    aiSynthesisEnabled,
    aiSynthesisError,
    triggerStage2Alchemy,
  }

  return (
    <CodexContext.Provider value={value}>
      {children}
    </CodexContext.Provider>
  )
}

export function useCodex() {
  const context = useContext(CodexContext)
  if (!context) {
    throw new Error('useCodex must be used within a CodexProvider')
  }
  return context
}
