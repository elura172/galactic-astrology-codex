import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react'
import codexMarkdown from '../../codex_of_celestial_glyphs.md?raw'
import lineageMarkdown from '../../star_lineage_companion_codex.md?raw'
import {
  GROUPS,
  CHORDS,
  parseCodex,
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
import { computeInstantSky } from '../instant-ephemeris.js'
import { computeReadingPass } from '../reading-pass.js'
import { computeWebReading } from '../web-reading.js'
import { buildDeepSynthesis, mergeStage2Synthesis } from '../deep-synthesis.js'

const cleanText = value => value
  ?.replace(/\*+/g, '')
  .replace(/\s+/g, ' ')
  .trim() || ''

function parseLineages(markdown) {
  const essences = new Map()
  const essRe = /^\| (\d{1,2}) \| ([A-Za-z ]+) \| ([^|]+) \|$/gm
  let em
  while ((em = essRe.exec(markdown))) essences.set(em[2].trim(), em[3].trim())

  const sections = markdown.split(/^## \u2727 LINEAGE /m).slice(1)
  return sections.map((sec, i) => {
    const titleCase = s => s.trim().toLowerCase().replace(/(^|[ -])([a-z])/g, (m, p, c) => p + c.toUpperCase())
    const name = titleCase(sec.match(/^[A-Z]+:\s*([A-Z ]+)/)?.[1] || '')
    const subtitle = cleanText(sec.match(/^\*([^*\n]+)\*$/m)?.[1])
    const quoteLines = [...sec.matchAll(/^> \*?([^\n]*?)\*?\s*$/gm)].map(m => m[1]).filter(Boolean)
    const starIdx = sec.indexOf('**Star Origin:**')
    const quote = quoteLines.filter((q) => {
      const pos = sec.indexOf(q)
      return starIdx < 0 || pos < starIdx
    }).join(' ').replace(/"/g, '').trim()
    const grab = label => cleanText(sec.match(new RegExp(`\\*\\*${label}:\\*\\*\\s*([\\s\\S]*?)\\n\\n`))?.[1])
    const echoes = []
    const echoBlock = sec.split(/### \u2726 Glyph Echoes/)[1] || ''
    const rowRe = /^\| ([^|\n]+) \| \(?([\d,]+)\)? \| ([^|\n]+) \| ([^|\n]+) \|/gm
    let rm
    while ((rm = rowRe.exec(echoBlock))) {
      const body = cleanText(rm[1])
      if (body === 'Body' || /^-+$/.test(body)) continue
      const station = cleanText(rm[3])
      const seatMatch = station.match(/\.(\d{1,3})/)
      echoes.push({
        body,
        cat: rm[2].trim(),
        station,
        office: cleanText(rm[4]),
        seat: seatMatch ? Number(seatMatch[1]) : null,
      })
    }
    return {
      index: i,
      name,
      essence: essences.get(name) || '',
      subtitle,
      quote,
      starOrigin: grab('Star Origin'),
      functions: grab('Functions'),
      mantra: grab('Ritual Mantra').replace(/"/g, ''),
      crystals: grab('Crystal Allies'),
      closing: grab('Closing Thought'),
      echoes,
    }
  }).filter(l => l.name)
}

const CodexContext = createContext(null)

export function CodexProvider({ children }) {
  // Parse codex and lineages once
  const glyphs = useMemo(() => parseCodex(codexMarkdown), [])
  const lineages = useMemo(() => parseLineages(lineageMarkdown), [])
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

  // Calculate Stage-1 deterministic canonical reading derived from placements
  const stage1ReadingData = useMemo(() => {
    if (!skyPlacements.size || !majorPlacements.length) return null

    const baseReading = computeWebReading({
      glyphs,
      skyPlacements,
      majorPlacements,
      chartAngles: chartAnglesState,
      angleConfidence,
      perspective,
    })

    // Compute Companion Frame (Dual-Mirror: Earth Vessel <-> Solar Soul Root) in one pass
    const companionPersp = baseReading.isHelio ? 'geocentric' : 'heliocentric'
    const companionSky = computeInstantSky({
      glyphs,
      instant: skyTimestamp || new Date().toISOString(),
      perspective: companionPersp,
    })
    const companionPass = computeReadingPass({
      glyphs,
      placements: companionSky.glyphPlacements,
      majorPlanets: companionSky.majorPlacements,
      frame: companionPersp,
    })

    const deepSynthesis = buildDeepSynthesis({
      readingData: baseReading,
      glyphs,
      majorPlacements,
      skyPlacements: baseReading.seatedPlacements,
      chartAngles: chartAnglesState,
      angleConfidence,
      perspective,
      companionPopulatedCourts: companionPass.populatedCourts,
    })

    return {
      ...baseReading,
      chartKey: `${skyTimestamp || ''}|${perspective}`,
      sentence: deepSynthesis?.richFinalSentence || baseReading.sentence,
      deepSynthesis,
    }
  }, [glyphs, skyPlacements, majorPlacements, chartAnglesState, angleConfidence, perspective, skyTimestamp])

  // Merge Stage-1 deterministic seed + Stage-2 live AI alchemy when ready
  const readingData = useMemo(() => {
    if (!stage1ReadingData) return null
    if (stage2Cache && stage2Cache.chartKey === stage1ReadingData.chartKey && stage2Cache.response) {
      const mergedDeep = mergeStage2Synthesis(stage1ReadingData.deepSynthesis, stage2Cache.response)
      return {
        ...stage1ReadingData,
        sentence: mergedDeep?.richFinalSentence || stage1ReadingData.sentence,
        deepSynthesis: mergedDeep,
      }
    }
    return stage1ReadingData
  }, [stage1ReadingData, stage2Cache])

  // Stage-2 Live AI Alchemist trigger
  const triggerStage2Alchemy = useCallback(async ({ bypassCache = false, engineOverride = null } = {}) => {
    if (!stage1ReadingData?.deepSynthesis) return
    const targetKey = stage1ReadingData.chartKey
    const engine = engineOverride || aiEnginePreference

    setIsSynthesizingAi(true)
    setAiSynthesisError(null)

    try {
      const speakingGates = (stage1ReadingData.gatesOcc || [])
        .filter(g => !g.silent)
        .map(g => `Gate ${g.gate} (${g.name}: ${g.contacts?.[0]?.glyph?.name || 'Active'})`)
        .join(', ')

      const packet = {
        perspective,
        skyMode,
        speakingGatesSummary: speakingGates,
        ...stage1ReadingData.deepSynthesis,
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
  }, [stage1ReadingData, aiEnginePreference, perspective, skyMode])

  // Automatically trigger Stage-2 AI Alchemist whenever a new Stage-1 chart settles
  useEffect(() => {
    if (!aiSynthesisEnabled) return
    if (!stage1ReadingData?.chartKey) return
    if (stage2Cache?.chartKey === stage1ReadingData.chartKey) return
    triggerStage2Alchemy({ bypassCache: false })
  }, [aiSynthesisEnabled, stage1ReadingData?.chartKey, stage2Cache?.chartKey, triggerStage2Alchemy])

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
