import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react'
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
import { ALL_HISTORICAL_COHORTS } from '../backtest-cohort.js'
import { findHistoricalByTimestamp, resolveHistoricalSky } from '../historical-skies.js'
import { parseShareParams, buildShareUrl } from '../specimen-card.js'

const READING_TABS = new Set(['reading', 'vending', 'walk'])

let readingEnginePromise = null
function importReadingEngine() {
  if (!readingEnginePromise) {
    readingEnginePromise = import('../reading-engine.js')
  }
  return readingEnginePromise
}

let instantEphemerisPromise = null
function importInstantEphemeris() {
  if (!instantEphemerisPromise) {
    instantEphemerisPromise = import('../instant-ephemeris.js')
  }
  return instantEphemerisPromise
}

const CodexContext = createContext(null)

export function CodexProvider({ children }) {
  // Precompiled codex glyphs from build-time Vite virtual module
  const glyphs = precompiledGlyphs
  const [lineages, setLineages] = useState([])
  const [readingEngine, setReadingEngine] = useState(null)
  const glyphByNumber = useMemo(() => new Map(glyphs.map(g => [g.number, g])), [glyphs])

  const initialShare = useMemo(() => {
    if (typeof window === 'undefined') return { kind: 'default', tab: null, frame: null }
    return parseShareParams(window.location.search)
  }, [])

  // Navigation state
  const [activeTab, setActiveTab] = useState(() => initialShare.tab || 'mandala') // 'mandala' | 'reading' | 'vending' | 'lineages' | 'codex' | 'orrery'
  const [perspective, setPerspective] = useState(() => initialShare.frame || 'geocentric') // 'heliocentric' | 'geocentric'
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
  const [activeHistoricalId, setActiveHistoricalId] = useState(null)
  const [activeTurningPointId, setActiveTurningPointId] = useState(() => initialShare.turningPointId || null)
  const [activeCompareTarget, setActiveCompareTarget] = useState(() => initialShare.compare || null)
  const [companionSkyOverride, setCompanionSkyOverride] = useState(null)
  const activeControllerRef = useRef(null)
  const lastPerspectiveRef = useRef(perspective)
  const skySnapshotRef = useRef({ skyTimestamp, skyMode, birthParams: null })
  const lastSkyRequestRef = useRef({ coords: undefined, confidence: 'exact', engine: 'horizons' })
  const horizonsCacheRef = useRef(new Map())

  // Default chart parameters (Standard Greenwich J2000.0 astronomical reference epoch)
  const [birthParams, setBirthParams] = useState({
    name: 'GREENWICH J2000',
    moment: '2000-01-01T12:00',
    confidence: 'exact',
    city: 'Greenwich, United Kingdom',
    latitude: 51.4769,
    longitude: -0.0005,
    timezone: 'UTC',
    placeResolved: {
      name: 'Greenwich',
      displayName: 'Greenwich, United Kingdom',
      latitude: 51.4769,
      longitude: -0.0005,
      timezone: 'UTC',
    },
  })
  skySnapshotRef.current = { skyTimestamp, skyMode, birthParams }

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
      companionSkyOverride,
      ephemerisSource,
    })
  }, [readingEngine, isReadingTab, glyphs, glyphByNumber, skyPlacements, majorPlacements, chartAnglesState, angleConfidence, perspective, skyTimestamp, companionSkyOverride, ephemerisSource])

  // "Who Shares Your Sky?" — Top 3 geometric resonances against all 40 verified Horizons charts (<3ms)
  const historicalResonances = useMemo(() => {
    if (!readingEngine || !stage1ReadingData || !skyPlacements.size || !majorPlacements.length) return null
    return readingEngine.matchHistoricalResonances({
      glyphs,
      glyphPlacements: skyPlacements,
      majorPlacements,
      companionGlyphPlacements: stage1ReadingData.companionSky?.glyphPlacements || null,
      companionMajorPlacements: stage1ReadingData.companionSky?.majorPlacements || null,
      perspective,
      excludeSubjectId: activeHistoricalId,
      topN: 3,
    })
  }, [readingEngine, glyphs, skyPlacements, majorPlacements, stage1ReadingData, perspective, activeHistoricalId])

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

  const latestChartKeyRef = useRef(null)
  latestChartKeyRef.current = stage1ReadingData?.chartKey || null
  const aiServiceUnavailableRef = useRef(false)

  // Stage-2 Live AI Alchemist trigger
  const triggerStage2Alchemy = useCallback(async ({ bypassCache = false, engineOverride = null, manual = false } = {}) => {
    if (!manual && aiServiceUnavailableRef.current) return null
    let resolvedStage1 = stage1ReadingData
    if (!resolvedStage1?.deepSynthesis) {
      if (!skyPlacements.size || !majorPlacements.length) return null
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
        companionSkyOverride,
        ephemerisSource,
      })
    }
    if (!resolvedStage1?.deepSynthesis) return null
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
        credentials: 'same-origin',
        body: JSON.stringify({
          chartKey: targetKey,
          packet,
          preferredEngine: engine,
          bypassCache,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) {
        if (res.status === 401 || res.status === 402) {
          return {
            ok: false,
            authRequired: res.status === 401,
            paymentRequired: res.status === 402,
            code: data?.code,
            error: data?.error,
          }
        }
        if (res.status === 404 || res.status === 503) {
          aiServiceUnavailableRef.current = true
        }
        const message = data?.error || (
          res.status === 404 || res.status === 503
            ? 'AI synthesis is not configured for this deployment.'
            : `AI synthesis unavailable (HTTP ${res.status}).`
        )
        throw new Error(message)
      }
      aiServiceUnavailableRef.current = false
      if (latestChartKeyRef.current && latestChartKeyRef.current !== targetKey) return null
      setStage2Cache({
        chartKey: targetKey,
        response: data,
      })
      return data
    } catch (err) {
      if (!latestChartKeyRef.current || latestChartKeyRef.current === targetKey) {
        setAiSynthesisError(err.message || 'AI synthesis unavailable.')
      }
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
    companionSkyOverride,
    ephemerisSource,
    aiEnginePreference,
    perspective,
    skyMode,
  ])

  // Load any already-purchased Stage-2 reading from Neon Postgres on reading-capable tabs (never auto-spend tokens)
  useEffect(() => {
    if (!isReadingTab) return
    if (isCalculating) return
    const targetKey = stage1ReadingData?.chartKey
    if (!targetKey) return
    if (stage2Cache?.chartKey === targetKey) return

    let active = true
    ;(async () => {
      try {
        const res = await fetch(
          `/api/synthesize?chartKey=${encodeURIComponent(targetKey)}&perspective=${encodeURIComponent(perspective)}`,
          { credentials: 'same-origin' }
        )
        const data = await res.json().catch(() => null)
        if (active && res.ok && data?.ok && data.reading && latestChartKeyRef.current === targetKey) {
          setStage2Cache({
            chartKey: targetKey,
            response: data.reading,
          })
        }
      } catch {
        // silent: Stage-1 remains visible
      }
    })()
    return () => { active = false }
  }, [isReadingTab, isCalculating, stage1ReadingData?.chartKey, perspective, stage2Cache?.chartKey])

  // Calculation dispatcher (Instant-First: <1ms offline Keplerian + quiet background Horizons refinement)
  const calculateSky = useCallback(async ({
    mode = 'birth',
    momentIso,
    coords = undefined,
    ianaTimezone = null,
    confidence = 'exact',
    persp = perspective,
    engine = 'horizons', // 'horizons' (instant-first + exact refinement) | 'instant' (offline only)
  } = {}) => {
    // Record that this perspective change is already being handled by calculateSky
    // so perspective-only instant-rehydration effects do not abort this request.
    lastPerspectiveRef.current = persp
    if (activeControllerRef.current) {
      activeControllerRef.current.abort()
    }
    const controller = new AbortController()
    activeControllerRef.current = controller
    setAbortController(controller)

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

      // Compute angles and houses for geocentric charts with coordinates.
      // Explicit `coords: null` intentionally suppresses location-dependent angles/houses
      // (e.g. location-free deep links), whereas omitted `coords` falls back to birthParams.
      const targetCoords = coords !== undefined
        ? coords
        : (birthParams.latitude !== '' && birthParams.longitude !== ''
          ? { latitude: Number(birthParams.latitude), longitude: Number(birthParams.longitude) }
          : null)

      lastSkyRequestRef.current = {
        mode,
        coords: targetCoords,
        confidence,
        engine,
      }

      let computedAngles = null
      if (
        !isHelio
        && targetCoords
        && targetCoords.latitude !== ''
        && targetCoords.longitude !== ''
        && Number.isFinite(Number(targetCoords.latitude))
        && Number.isFinite(Number(targetCoords.longitude))
        && confidence !== 'unknown'
      ) {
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

      const commitPlacements = (glyphPlacements, majors, sourceLabel) => {
        setSkyPlacements(glyphPlacements)
        setMajorPlacements(majors)
        setEphemerisSource(sourceLabel)
        if (mode === 'birth') {
          setNatalField({
            instant,
            placements: glyphPlacements,
            planets: majors,
            angles: computedAngles,
          })
        }
      }

      const archivedHistorical = mode === 'birth' ? findHistoricalByTimestamp(instant) : null
      const archivedResolved = archivedHistorical
        ? resolveHistoricalSky(archivedHistorical.id, glyphs, persp)
        : null

      if (archivedResolved) {
        setActiveHistoricalId(archivedHistorical.id)
        setCompanionSkyOverride({
          timestamp: instant,
          perspective: archivedResolved.companionPerspective,
          glyphPlacements: archivedResolved.companionGlyphPlacements,
          majorPlacements: archivedResolved.companionMajorPlacements,
        })
        commitPlacements(archivedResolved.glyphPlacements, archivedResolved.majorPlacements, archivedResolved.source)
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null
          setAbortController(null)
          setProgressMsg('')
          setIsCalculating(false)
        }
        return
      }

      setActiveHistoricalId(null)

      const companionPersp = isHelio ? 'geocentric' : 'heliocentric'
      const cachedCompanion = horizonsCacheRef.current.get(`${instant}|${companionPersp}`)
      if (cachedCompanion) {
        setCompanionSkyOverride({
          timestamp: instant,
          perspective: companionPersp,
          glyphPlacements: cachedCompanion.glyphPlacements,
          majorPlacements: cachedCompanion.majorPlacements,
        })
      } else {
        setCompanionSkyOverride(null)
      }

      const horizonsCacheKey = `${instant}|${persp}`
      const cachedHorizons = engine === 'horizons' ? horizonsCacheRef.current.get(horizonsCacheKey) : null
      if (cachedHorizons) {
        commitPlacements(cachedHorizons.glyphPlacements, cachedHorizons.majorPlacements, cachedHorizons.source)
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null
          setAbortController(null)
          setProgressMsg('')
          setIsCalculating(false)
        }
        return
      }

      // Step 1: Commit <1ms offline Keplerian / exact standard-epoch anchor placements immediately
      const { computeInstantSky } = await importInstantEphemeris()
      if (controller.signal.aborted || activeControllerRef.current !== controller) {
        throw new DOMException('Aborted', 'AbortError')
      }
      const instantResult = computeInstantSky({ glyphs, instant, perspective: persp })
      commitPlacements(instantResult.glyphPlacements, instantResult.majorPlacements, instantResult.source)

      // Exact J2000/J2026 Horizons anchors (within 1s of the true anchor epoch) or instant-only mode need zero network calls
      const epochMs = instantDate.getTime()
      const isExactStandardEpoch = (
        Math.abs(epochMs - Date.parse('2000-01-01T12:00:00.000Z')) < 1000
        || Math.abs(epochMs - Date.parse('2026-01-01T00:00:00.000Z')) < 1000
      )
      const isExactAnchor = isExactStandardEpoch && instantResult.source === 'NASA/JPL Horizons (Standard Epoch Anchor)'
      if (engine !== 'horizons' || isExactAnchor) {
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null
          setAbortController(null)
          setProgressMsg('')
          setIsCalculating(false)
        }
        return
      }

      // Step 2: Quietly refine off-anchor charts with live NASA/JPL Horizons in the background.
      // If /api/ephemeris is unreachable, throttled, or offline, keep the instant Keplerian sky cleanly.
      setIsCalculating(true)
      setProgressMsg('Refining with NASA/JPL Horizons…')
      try {
        const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
        const bodies = [...uniqueMeasuredBodies(glyphs), ...majorBodies]
        const result = await fetchEphemerisInBatches({
          timestamp: instant,
          bodies,
          center: persp,
          signal: controller.signal,
          onProgress: ({ completed, total }) => {
            if (activeControllerRef.current === controller) {
              setProgressMsg(`Refining with JPL Horizons (${completed}/${total})…`)
            }
          },
        })
        if (activeControllerRef.current !== controller) return
        const refinedGlyphs = placementsBySeat(result.placements, glyphs)
        const refinedMajors = result.placements
          .filter(p => majorBodies.some(b => b.command === p.command))
          .map(p => {
            const meta = majorBodies.find(b => b.command === p.command)
            return { ...p, symbol: meta?.symbol || '✦' }
          })
        const refinedSource = 'NASA/JPL Horizons Ephemeris'
        if (horizonsCacheRef.current.size >= 24) {
          const oldestKey = horizonsCacheRef.current.keys().next().value
          if (oldestKey) horizonsCacheRef.current.delete(oldestKey)
        }
        horizonsCacheRef.current.set(horizonsCacheKey, {
          glyphPlacements: refinedGlyphs,
          majorPlacements: refinedMajors,
          source: refinedSource,
        })
        commitPlacements(refinedGlyphs, refinedMajors, refinedSource)
      } catch (horizonsErr) {
        if (horizonsErr?.name === 'AbortError') throw horizonsErr
        // Keep the already-rendered multi-epoch Keplerian chart without alarming error banners
      }

      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null
        setAbortController(null)
        setProgressMsg('')
        setIsCalculating(false)
      }
    } catch (err) {
      if (activeControllerRef.current !== controller) return
      activeControllerRef.current = null
      setAbortController(null)
      if (err.name === 'AbortError') {
        setProgressMsg('Calculation paused.')
      } else {
        console.error('Ephemeris error:', err)
        setProgressMsg(`Ephemeris error: ${err.message || 'Check connection.'}`)
      }
      setIsCalculating(false)
    }
  }, [glyphs, perspective, birthParams.latitude, birthParams.longitude])

  const hydrateHistoricalSky = useCallback((id, targetPersp, { updateBirthForm = false } = {}) => {
    const resolved = resolveHistoricalSky(id, glyphs, targetPersp)
    if (!resolved) return false

    const subject = resolved.subject
    const isHelio = targetPersp === 'heliocentric'

    setSkyMode('birth')
    setSkyTimestamp(subject.timestamp)
    setSkyPlacements(resolved.glyphPlacements)
    setMajorPlacements(resolved.majorPlacements)
    setCompanionSkyOverride({
      timestamp: subject.timestamp,
      perspective: resolved.companionPerspective,
      glyphPlacements: resolved.companionGlyphPlacements,
      majorPlacements: resolved.companionMajorPlacements,
    })
    setEphemerisSource(resolved.source)

    if (updateBirthForm) {
      setBirthParams({
        name: subject.name,
        moment: subject.timestamp.slice(0, 16),
        confidence: subject.angleConfidence || 'exact',
        city: subject.birthPlace,
        latitude: subject.latitude,
        longitude: subject.longitude,
        timezone: 'UTC',
        placeResolved: {
          name: subject.birthPlace,
          displayName: subject.birthPlace,
          latitude: subject.latitude,
          longitude: subject.longitude,
          timezone: 'UTC',
        },
      })
    }

    let computedAngles = null
    if (!isHelio && Number.isFinite(subject.latitude) && Number.isFinite(subject.longitude) && subject.angleConfidence !== 'unknown') {
      computedAngles = chartAngles(new Date(subject.timestamp), subject.latitude, subject.longitude)
      setChartAnglesState(computedAngles)
      setAngleConfidence(subject.angleConfidence || 'exact')
      setHouses(computedAngles.ascendant != null ? wholeSignHouses(computedAngles.ascendant) : null)
    } else {
      setChartAnglesState(null)
      setAngleConfidence(null)
      setHouses(null)
    }

    setNatalField({
      instant: subject.timestamp,
      placements: resolved.glyphPlacements,
      planets: resolved.majorPlacements,
      angles: computedAngles,
    })
    return true
  }, [glyphs])

  // Load any of the 40 verified historical figures in 0ms with zero network calls
  const loadHistoricalChart = useCallback((id, perspOverride = null, { turningPointId = null } = {}) => {
    const targetPersp = perspOverride || perspective
    lastPerspectiveRef.current = targetPersp
    if (activeControllerRef.current) {
      activeControllerRef.current.abort()
      activeControllerRef.current = null
    }
    setAbortController(null)
    setIsCalculating(false)
    setProgressMsg('')
    setStage2Cache(null)

    const ok = hydrateHistoricalSky(id, targetPersp, { updateBirthForm: true })
    if (!ok) return false

    setActiveHistoricalId(id)
    setActiveTurningPointId(turningPointId)
    if (perspOverride && perspOverride !== perspective) {
      setPerspective(perspOverride)
    }
    return true
  }, [perspective, hydrateHistoricalSky])

  // Switch between Earth (geocentric) and Solar (heliocentric) while preserving the
  // displayed archival figure, turning point, or custom/live timestamp + Horizons refinement.
  const switchPerspective = useCallback((nextPersp) => {
    if (!nextPersp || nextPersp === perspective) return
    if (activeHistoricalId) {
      loadHistoricalChart(activeHistoricalId, nextPersp, { turningPointId: activeTurningPointId })
      return
    }
    setPerspective(nextPersp)
    const { skyTimestamp: currentTimestamp, skyMode: currentMode } = skySnapshotRef.current
    if (!currentTimestamp) return
    const { mode: activeMode, coords, confidence, engine } = lastSkyRequestRef.current
    calculateSky({
      mode: activeMode || currentMode,
      momentIso: currentTimestamp,
      ianaTimezone: 'UTC',
      coords,
      confidence: confidence ?? 'exact',
      persp: nextPersp,
      engine: engine === 'instant' ? 'horizons' : (engine || 'horizons'),
    })
  }, [perspective, activeHistoricalId, activeTurningPointId, loadHistoricalChart, calculateSky])

  // Instant 0ms Geo <-> Helio re-hydration when toggling Reference Frame on a historical figure
  // Deliberately depends only on historical ID & perspective so switching skyMode ('live') is preserved.
  useEffect(() => {
    if (!activeHistoricalId) return
    lastPerspectiveRef.current = perspective
    hydrateHistoricalSky(activeHistoricalId, perspective, { updateBirthForm: false })
  }, [activeHistoricalId, perspective, hydrateHistoricalSky])

  // Re-calculate custom/live charts when a control calls only setPerspective() directly,
  // preserving the displayed UTC timestamp, coordinates, and background Horizons refinement
  // (or restoring cached Horizons placements in 0ms). Callers that dispatch calculateSky()
  // or switchPerspective() already sync lastPerspectiveRef.current so requests are never duplicated.
  useEffect(() => {
    if (activeHistoricalId) return
    if (lastPerspectiveRef.current === perspective) return
    lastPerspectiveRef.current = perspective

    const { skyTimestamp: currentTimestamp, skyMode: currentMode } = skySnapshotRef.current
    if (!currentTimestamp) return

    const { mode: activeMode, coords, confidence, engine } = lastSkyRequestRef.current
    calculateSky({
      mode: activeMode || currentMode,
      momentIso: currentTimestamp,
      ianaTimezone: 'UTC',
      coords,
      confidence: confidence ?? 'exact',
      persp: perspective,
      engine: engine === 'instant' ? 'horizons' : (engine || 'horizons'),
    })
  }, [perspective, activeHistoricalId, calculateSky])

  // Hydrate initial chart on mount from share deep-link (?figure=..., ?mode=live, or ?moment=...) or Greenwich J2000.0
  const hasMountedRef = useRef(false)
  useEffect(() => {
    hasMountedRef.current = true
    if (initialShare.kind === 'historical') {
      loadHistoricalChart(initialShare.figureId, initialShare.frame, {
        turningPointId: initialShare.turningPointId,
      })
      return
    }
    if (initialShare.kind === 'live') {
      const hasCoords = Number.isFinite(initialShare.latitude) && Number.isFinite(initialShare.longitude)
      if (!hasCoords) {
        setBirthParams(prev => ({
          ...prev,
          city: '',
          latitude: '',
          longitude: '',
          placeResolved: null,
        }))
      } else {
        setBirthParams(prev => ({
          ...prev,
          latitude: initialShare.latitude,
          longitude: initialShare.longitude,
        }))
      }
      calculateSky({
        mode: 'live',
        momentIso: initialShare.instant || new Date().toISOString(),
        ianaTimezone: 'UTC',
        coords: hasCoords ? { latitude: initialShare.latitude, longitude: initialShare.longitude } : null,
        confidence: hasCoords ? 'exact' : 'unknown',
        persp: initialShare.frame,
        engine: 'horizons',
      })
      return
    }
    if (initialShare.kind === 'natal') {
      const hasCoords = Number.isFinite(initialShare.latitude) && Number.isFinite(initialShare.longitude)
      const labelCity = initialShare.city || (hasCoords ? `${initialShare.latitude.toFixed(2)}, ${initialShare.longitude.toFixed(2)}` : '')
      setBirthParams({
        name: 'SHARED SKY',
        moment: initialShare.moment,
        confidence: initialShare.confidence,
        city: labelCity,
        latitude: hasCoords ? initialShare.latitude : '',
        longitude: hasCoords ? initialShare.longitude : '',
        timezone: initialShare.timezone,
        placeResolved: hasCoords
          ? {
              name: labelCity,
              displayName: labelCity,
              latitude: initialShare.latitude,
              longitude: initialShare.longitude,
              timezone: initialShare.timezone,
            }
          : null,
      })
      calculateSky({
        mode: 'birth',
        momentIso: initialShare.moment,
        ianaTimezone: initialShare.timezone,
        coords: hasCoords ? { latitude: initialShare.latitude, longitude: initialShare.longitude } : null,
        confidence: initialShare.confidence,
        persp: initialShare.frame,
        engine: 'horizons',
      })
      return
    }
    calculateSky({
      mode: 'birth',
      momentIso: '2000-01-01T12:00',
      ianaTimezone: 'UTC',
      coords: { latitude: 51.4769, longitude: -0.0005 },
      confidence: 'exact',
      persp: initialShare.frame || 'geocentric',
      engine: 'instant',
    })
  }, [])

  // Keep shareable query string gently synchronized for public historical archive specimens
  // without ever writing private personal birth timestamps into browser history automatically.
  useEffect(() => {
    if (!hasMountedRef.current || typeof window === 'undefined') return
    try {
      const url = new URL(window.location.href)
      if (activeHistoricalId) {
        url.searchParams.set('tab', activeTab)
        url.searchParams.set('frame', perspective)
        url.searchParams.set('figure', activeHistoricalId)
        if (activeTurningPointId) {
          url.searchParams.set('tp', activeTurningPointId)
        } else {
          url.searchParams.delete('tp')
        }
        if (
          activeCompareTarget?.mode === 'historical'
          && activeCompareTarget.figureId
          && activeCompareTarget.figureId !== activeHistoricalId
        ) {
          url.searchParams.set('compare', activeCompareTarget.figureId)
          url.searchParams.delete('compareMoment')
        } else {
          url.searchParams.delete('compare')
          const incomingMoment = url.searchParams.get('compareMoment')
          if (!(activeCompareTarget?.mode === 'custom' && incomingMoment && incomingMoment === activeCompareTarget.moment)) {
            url.searchParams.delete('compareMoment')
          }
        }
        url.searchParams.delete('mode')
        url.searchParams.delete('instant')
        url.searchParams.delete('moment')
        url.searchParams.delete('lat')
        url.searchParams.delete('lon')
        url.searchParams.delete('tz')
        url.searchParams.delete('city')
        url.searchParams.delete('conf')
        window.history.replaceState(null, '', url.toString())
      } else if (
        url.searchParams.has('figure')
        || url.searchParams.has('tp')
        || (!activeCompareTarget && (url.searchParams.has('compare') || url.searchParams.has('compareMoment')))
      ) {
        url.searchParams.delete('figure')
        url.searchParams.delete('tp')
        if (!activeCompareTarget) {
          url.searchParams.delete('compare')
          url.searchParams.delete('compareMoment')
        }
        window.history.replaceState(null, '', url.toString())
      }
    } catch {
      // Ignore history API restrictions in sandboxed environments
    }
  }, [activeHistoricalId, activeTurningPointId, activeCompareTarget, perspective, activeTab])

  const getShareUrl = useCallback((overrides = {}) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://galactic-astrology-codex.vercel.app'
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/'
    const liveCoords = skyMode === 'live' && chartAnglesState && birthParams.latitude !== '' && birthParams.longitude !== ''
      ? { latitude: birthParams.latitude, longitude: birthParams.longitude }
      : null
    return buildShareUrl({
      origin,
      pathname,
      tab: overrides.tab || activeTab,
      perspective: overrides.perspective || perspective,
      activeHistoricalId: overrides.activeHistoricalId !== undefined ? overrides.activeHistoricalId : activeHistoricalId,
      turningPointId: overrides.turningPointId !== undefined ? overrides.turningPointId : activeTurningPointId,
      compareFigureId: overrides.compareFigureId !== undefined ? overrides.compareFigureId : null,
      compareMoment: overrides.compareMoment !== undefined ? overrides.compareMoment : null,
      skyMode,
      skyTimestamp,
      liveCoords,
      birthParams,
    })
  }, [activeTab, perspective, activeHistoricalId, activeTurningPointId, skyMode, skyTimestamp, chartAnglesState, birthParams])

  const selectedGlyph = useMemo(() => {
    return glyphByNumber.get(selectedSeat) || glyphs[0]
  }, [glyphByNumber, selectedSeat, glyphs])

  const activeHistoricalSubject = useMemo(() => {
    if (!activeHistoricalId) return null
    return ALL_HISTORICAL_COHORTS.find(subject => subject.id === activeHistoricalId) || null
  }, [activeHistoricalId])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (activeTab === 'atlas') {
      document.title = `${ALL_HISTORICAL_COHORTS.length}-Chart Verification Atlas — Galactic Astrology Codex`
      return
    }
    const frameTag = perspective === 'heliocentric' ? 'Solar Root' : 'Earth Vessel'
    if (activeHistoricalSubject) {
      document.title = `${activeHistoricalSubject.name} (${activeHistoricalSubject.lifespan}) · ${frameTag} — Galactic Astrology Codex`
    } else if (skyMode === 'live') {
      document.title = `Live Sky · ${frameTag} — Galactic Astrology Codex`
    } else {
      document.title = 'Galactic Astrology Codex — 108-Seat Celestial Instrument'
    }
  }, [activeTab, activeHistoricalSubject, perspective, skyMode])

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
    switchPerspective,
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
    historicalResonances,
    calculateSky,
    historicalCohort: ALL_HISTORICAL_COHORTS,
    activeHistoricalId,
    activeHistoricalSubject,
    activeTurningPointId,
    setActiveTurningPointId,
    activeCompareTarget,
    setActiveCompareTarget,
    loadHistoricalChart,
    getShareUrl,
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
