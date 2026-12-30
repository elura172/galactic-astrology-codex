import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react'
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
import {
  angleContacts,
  decagonalNodeContacts,
  densestCluster,
  planetaryCourts,
  populatedCourts,
  strongestChords,
} from '../reading.js'
import { gateOccupancy, initiatoryWalk, officeBraid, silentGates } from '../gates.js'
import { chordTransmission, composeTransmission, finalSentence } from '../synthesis.js'
import { fetchEphemerisInBatches, placementsBySeat, uniqueMeasuredBodies, zodiacLabel } from '../sky.js'
import { computeInstantSky, hasCompleteHorizonsAnchor } from '../instant-ephemeris.js'
import { buildDeepSynthesis, mergeStage2Synthesis } from '../deep-synthesis.js'
import { buildTabUrl, readTabFromSearch, resolveTab } from '../navigation/views.js'
import { ALL_HISTORICAL_COHORTS } from '../backtest-cohort.js'
import { findHistoricalByTimestamp, resolveHistoricalSky } from '../historical-skies.js'
import { matchHistoricalResonances } from '../historical-resonance.js'
import { parseShareParams, buildShareUrl } from '../specimen-card.js'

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

  const initialShare = useMemo(() => {
    if (typeof window === 'undefined') return { kind: 'default', tab: null, frame: null }
    return parseShareParams(window.location.search)
  }, [])

  // Navigation state
  const [activeTab, setActiveTabState] = useState(() => {
    if (initialShare.tab) {
      return resolveTab(initialShare.tab)
    }
    if (typeof window !== 'undefined') {
      return readTabFromSearch(window.location.search).tab
    }
    return resolveTab(null)
  })
  const activeTabRef = useRef(activeTab)
  activeTabRef.current = activeTab

  // Normalize invalid ?tab= query parameter on initial load
  useEffect(() => {
    if (typeof window === 'undefined') return
    const { tab, isInvalid } = readTabFromSearch(window.location.search)
    if (isInvalid) {
      const normalizedTab = initialShare.tab ? resolveTab(initialShare.tab) : tab
      window.history.replaceState({ tab: normalizedTab }, '', buildTabUrl(window.location, normalizedTab))
    }
  }, [initialShare])

  // Sync browser Back/Forward navigation into activeTab state
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handlePopState = () => {
      const { tab, hasTabParam, isInvalid } = readTabFromSearch(window.location.search)
      const resolvedTab = hasTabParam && !isInvalid
        ? tab
        : resolveTab(parseShareParams(window.location.search).tab || tab)
      if (isInvalid) {
        window.history.replaceState({ tab: resolvedTab }, '', buildTabUrl(window.location, resolvedTab))
      }
      activeTabRef.current = resolvedTab
      setActiveTabState(resolvedTab)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const setActiveTab = useCallback((nextTabOrUpdater, options = {}) => {
    const prevTab = activeTabRef.current
    const rawNext = typeof nextTabOrUpdater === 'function'
      ? nextTabOrUpdater(prevTab)
      : nextTabOrUpdater
    const nextTab = resolveTab(rawNext)
    const { replace = false } = options || {}

    if (typeof window !== 'undefined') {
      const { tab: urlTab, hasTabParam, isInvalid } = readTabFromSearch(window.location.search)
      const nextUrl = buildTabUrl(window.location, nextTab)

      if (nextTab === prevTab) {
        if ((replace || isInvalid) && (!hasTabParam || urlTab !== nextTab || isInvalid)) {
          window.history.replaceState({ tab: nextTab }, '', nextUrl)
        }
        return
      }

      if (replace) {
        window.history.replaceState({ tab: nextTab }, '', nextUrl)
      } else {
        window.history.pushState({ tab: nextTab }, '', nextUrl)
      }
    }

    activeTabRef.current = nextTab
    setActiveTabState(nextTab)
  }, [])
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

  // Calculate Stage-1 deterministic canonical reading derived from placements
  const stage1ReadingData = useMemo(() => {
    if (!skyPlacements.size || !majorPlacements.length) return null

    const isHelio = perspective === 'heliocentric'
    const majorBodies = isHelio ? HELIOCENTRIC_MAJOR_BODIES : MAJOR_BODIES
    const courts = planetaryCourts(glyphs, skyPlacements, majorPlacements, majorBodies)
    const populated = populatedCourts(courts)
    const silentCourtsList = courts.filter(court => !court.contacts.length && court.planet)
    const angles = !isHelio ? angleContacts(glyphs, skyPlacements, chartAnglesState, angleConfidence) : []
    const nodeResults = isHelio ? decagonalNodeContacts(glyphs, skyPlacements, majorPlacements, DECAGONAL_NODES) : []
    const populatedNodes = nodeResults.filter(item => item.contacts.length > 0)
    const cluster = densestCluster(glyphs, skyPlacements)

    const uniqueGlyphPoints = [...new Map(
      [...skyPlacements.values()].map(placement => [
        placement.command,
        { ...placement, id: placement.command, kind: 'glyph', label: placement.name },
      ])
    ).values()]

    const planetPoints = majorPlacements.map(placement => ({
      ...placement,
      id: `planet:${placement.command}`,
      kind: 'planet',
      label: majorBodies.find(body => body.command === placement.command)?.name || placement.name,
    }))

    const anglePoints = (!isHelio && chartAnglesState)
      ? [
          { id: 'angle:Ascendant', kind: 'angle', label: 'Ascendant', longitude: chartAnglesState.ascendant },
          { id: 'angle:Midheaven', kind: 'angle', label: 'Midheaven', longitude: chartAnglesState.midheaven },
          { id: 'angle:Descendant', kind: 'angle', label: 'Descendant', longitude: chartAnglesState.descendant },
          { id: 'angle:Imum Coeli', kind: 'angle', label: 'Imum Coeli', longitude: chartAnglesState.imumCoeli },
        ]
      : []

    const candidatePoints = [...uniqueGlyphPoints, ...planetPoints, ...anglePoints]
    const chordFamilies = strongestChords(candidatePoints, 10)
    const chordFamilyNames = ['Step', 'Gift', 'Vow', 'Spiral', 'Mirror']

    const gatePoints = [...planetPoints, ...anglePoints].map(point => ({
      name: point.label,
      kind: point.kind,
      longitude: point.longitude,
    }))
    const gatesOcc = gateOccupancy(glyphs, skyPlacements, gatePoints)
    const silent = silentGates(gatesOcc)
    const walk = initiatoryWalk(gatesOcc)
    const braid = officeBraid(gatesOcc)

    // Assemble canonical evidence array for synthesis.js
    const evidence = [
      ...(cluster ? [{
        id: 'cluster:primary',
        kind: 'cluster',
        count: cluster.members.length,
        canonicalSeats: cluster.seats,
        measurement: `${cluster.members.length} unique bodies within ${cluster.span.toFixed(2)}° centered at ${zodiacLabel(cluster.center)}`,
        themes: [...new Set(cluster.seats.map(seat => glyphByNumber.get(seat)?.function).filter(Boolean))].slice(0, 3),
        transmission: `The field gathers ${cluster.members.map(member => member.name).slice(0, 4).join(', ')}${cluster.members.length > 4 ? ', and their companions' : ''} into one council. Their offices ask to be received together before any one voice is interpreted alone.`,
      }] : []),
      ...populated.flatMap(court => court.contacts.map(contact => ({
        id: `court:${court.body.command}:${contact.glyph.number}`,
        kind: 'court',
        tier: contact.tier,
        orb: contact.orb,
        canonicalSeats: [contact.glyph.number],
        measurement: `${contact.glyph.name} conjunct ${court.body.name} · orb ${contact.orb.toFixed(3)}°`,
        themes: [contact.glyph.function],
        transmission: `Within ${court.body.name}'s court, ${contact.glyph.name} carries the office of ${contact.glyph.function.toLowerCase()}. Notice where this function is already moving through the life, and where it is still asking for form.`,
      }))),
      ...(!isHelio ? angles.flatMap(angle => angle.contacts.map(contact => ({
        id: `angle:${angle.key}:${contact.glyph.number}`,
        kind: 'angle',
        tier: contact.tier,
        orb: contact.orb,
        confidence: angle.confidence,
        canonicalSeats: [contact.glyph.number],
        measurement: `${contact.glyph.name} conjunct ${angle.label} · orb ${contact.orb.toFixed(3)}° · ${angle.confidence}`,
        themes: [contact.glyph.function],
        transmission: `At the ${angle.label}, ${contact.glyph.name} approaches the threshold with its office of ${contact.glyph.function.toLowerCase()}. Receive this as an orientation, not an instruction.`,
      }))) : []),
      ...(isHelio ? populatedNodes.flatMap(item => item.contacts.map(contact => {
        const contactLabel = contact.kind === 'planet' ? `${contact.symbol || ''} ${contact.name}` : contact.glyph.name
        const theme = contact.kind === 'planet' ? `${contact.name} at Gate ${item.node.gate}` : contact.glyph.function
        return {
          id: `node:${item.node.index}:${contact.kind === 'planet' ? contact.placement.command : contact.glyph.number}`,
          kind: 'node',
          tier: contact.tier,
          orb: contact.orb,
          canonicalSeats: contact.kind === 'glyph' ? [contact.glyph.number] : [],
          measurement: `${contactLabel} conjunct Decagonal Node ${item.node.index} (${item.node.gate} · ${item.node.lineage}) · orb ${contact.orb.toFixed(3)}°`,
          themes: [theme],
          transmission: `At Decagonal Gate ${item.node.index} (${item.node.gate}, Face ${item.node.face} of ${item.node.lineage}), ${contactLabel} aligns with the solar decagonal axis. Receive this alignment as a lineage root on the solar wheel.`,
        }
      })) : []),
      ...gatesOcc.filter(gate => !gate.silent).flatMap(gate => gate.contacts.filter(contact => contact.kind === 'glyph').map(contact => ({
        id: `gate:${gate.gate}:${contact.glyph.number}`,
        kind: 'gate',
        tier: contact.tier,
        orb: contact.orb,
        canonicalSeats: [contact.glyph.number],
        measurement: `${contact.glyph.name} on the ${gate.name} · gate ${gate.gate} · orb ${contact.orb.toFixed(3)}°`,
        themes: [contact.glyph.function],
        transmission: `At the ${gate.name} — ${gate.phase.toLowerCase()} — the walk is met by ${contact.glyph.name}, carrying the office of ${contact.glyph.function.toLowerCase()}. This is the phase the sky speaks from, not a stage already completed.`,
      }))),
      ...chordFamilyNames.flatMap(family => (chordFamilies.get(family) || []).map((chord, index) => ({
        id: `chord:${family}:${index}`,
        kind: 'chord',
        tier: chord.tier,
        orb: chord.orb,
        chordFamily: family,
        canonicalSeats: [chord.first.seat, chord.second.seat].filter(Number.isInteger),
        measurement: `${chord.first.label} ${family} ${chord.second.label} · orb ${chord.orb.toFixed(3)}°`,
        themes: [chord.first.label, chord.second.label],
        transmission: chordTransmission(family, chord.first.label, chord.second.label),
      }))),
    ]

    const transmission = composeTransmission(evidence)
    const sentence = finalSentence(transmission.evidence)

    const baseReading = {
      isHelio,
      majorBodies,
      courts,
      populatedCourts: populated,
      silentCourts: silentCourtsList,
      angles,
      nodeResults,
      populatedNodes,
      cluster,
      chordFamilies,
      gatesOcc,
      silentGates: silent,
      walk,
      braid,
      transmission,
      sentence,
      evidence,
    }

    // Compute Companion Frame (Dual-Mirror: Earth Vessel <-> Solar Soul Root) in one pass
    const companionPersp = isHelio ? 'geocentric' : 'heliocentric'
    const companionMajorBodies = isHelio ? MAJOR_BODIES : HELIOCENTRIC_MAJOR_BODIES
    const companionSky = (
      companionSkyOverride &&
      companionSkyOverride.perspective === companionPersp &&
      companionSkyOverride.timestamp === skyTimestamp
    )
      ? companionSkyOverride
      : computeInstantSky({
          glyphs,
          instant: skyTimestamp || new Date().toISOString(),
          perspective: companionPersp,
        })
    const companionCourtsAll = planetaryCourts(
      glyphs,
      companionSky.glyphPlacements,
      companionSky.majorPlacements,
      companionMajorBodies
    )
    const companionPopulatedCourts = populatedCourts(companionCourtsAll)

    const deepSynthesis = buildDeepSynthesis({
      readingData: baseReading,
      glyphs,
      majorPlacements,
      skyPlacements,
      chartAngles: chartAnglesState,
      angleConfidence,
      perspective,
      companionPopulatedCourts,
    })

    return {
      ...baseReading,
      companionSky,
      chartKey: `${skyTimestamp || ''}|${perspective}|${ephemerisSource || ''}`,
      sentence: deepSynthesis?.richFinalSentence || sentence,
      deepSynthesis,
    }
  }, [glyphs, glyphByNumber, skyPlacements, majorPlacements, chartAnglesState, angleConfidence, perspective, skyTimestamp, companionSkyOverride, ephemerisSource])

  // "Who Shares Your Sky?" — Top 3 geometric resonances against all 40 verified Horizons charts (<3ms)
  const historicalResonances = useMemo(() => {
    if (!stage1ReadingData || !skyPlacements.size || !majorPlacements.length) return null
    return matchHistoricalResonances({
      glyphs,
      glyphPlacements: skyPlacements,
      majorPlacements,
      companionGlyphPlacements: stage1ReadingData.companionSky?.glyphPlacements || null,
      companionMajorPlacements: stage1ReadingData.companionSky?.majorPlacements || null,
      perspective,
      excludeSubjectId: activeHistoricalId,
      topN: 3,
    })
  }, [glyphs, skyPlacements, majorPlacements, stage1ReadingData, perspective, activeHistoricalId])

  // Normalize Stage-2 key to timestamp|perspective so background JPL Horizons
  // ephemerisSource upgrades never discard an in-flight or cached Stage-2 reading.
  const normalizeStage2Key = useCallback((chartKey) => {
    if (!chartKey) return ''
    const [ts = '', persp = ''] = String(chartKey).split('|')
    return `${ts.trim()}|${persp.trim()}`
  }, [])

  const currentStage2Key = normalizeStage2Key(stage1ReadingData?.chartKey)

  // Merge Stage-1 deterministic seed + Stage-2 live AI alchemy when ready
  const readingData = useMemo(() => {
    if (!stage1ReadingData) return null
    if (stage2Cache && stage2Cache.cacheKey === currentStage2Key && stage2Cache.response) {
      const mergedDeep = mergeStage2Synthesis(stage1ReadingData.deepSynthesis, stage2Cache.response)
      return {
        ...stage1ReadingData,
        sentence: mergedDeep?.richFinalSentence || stage1ReadingData.sentence,
        deepSynthesis: mergedDeep,
      }
    }
    return stage1ReadingData
  }, [stage1ReadingData, stage2Cache, currentStage2Key])

  const latestStage2KeyRef = useRef('')
  latestStage2KeyRef.current = currentStage2Key
  const aiServiceUnavailableRef = useRef(false)
  const activeAiControllerRef = useRef(null)
  const activeAiRequestIdRef = useRef(0)

  // Stage-2 Live AI Alchemist trigger
  const triggerStage2Alchemy = useCallback(async ({ bypassCache = false, engineOverride = null, manual = false } = {}) => {
    if (!stage1ReadingData?.deepSynthesis) return null
    if (!manual && aiServiceUnavailableRef.current) return null
    const targetKey = stage1ReadingData.chartKey
    const targetCacheKey = normalizeStage2Key(targetKey)
    const engine = engineOverride || aiEnginePreference

    if (activeAiControllerRef.current) {
      activeAiControllerRef.current.abort('superseded')
    }
    const controller = new AbortController()
    activeAiControllerRef.current = controller
    const requestId = activeAiRequestIdRef.current + 1
    activeAiRequestIdRef.current = requestId
    let timedOut = false
    const timeoutHandle = setTimeout(() => {
      timedOut = true
      controller.abort('timeout')
    }, 65_000)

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
        credentials: 'same-origin',
        signal: controller.signal,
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
          res.status === 504
            ? 'AI synthesis timed out on the server (HTTP 504). No credit was charged — please try again.'
            : res.status === 404 || res.status === 503
              ? 'AI synthesis is not configured for this deployment.'
              : `AI synthesis unavailable (HTTP ${res.status}).`
        )
        throw new Error(message)
      }
      aiServiceUnavailableRef.current = false
      if (latestStage2KeyRef.current !== targetCacheKey) return null
      setStage2Cache({
        cacheKey: targetCacheKey,
        chartKey: targetKey,
        response: data,
      })
      return data
    } catch (err) {
      if (err?.name === 'AbortError' && !timedOut) {
        return null
      }
      if (latestStage2KeyRef.current === targetCacheKey) {
        setAiSynthesisError(
          timedOut
            ? 'AI synthesis timed out waiting for the server. No credit was charged — please try again.'
            : (err?.message || 'AI synthesis unavailable.')
        )
      }
      return null
    } finally {
      clearTimeout(timeoutHandle)
      if (activeAiControllerRef.current === controller) {
        activeAiControllerRef.current = null
      }
      if (activeAiRequestIdRef.current === requestId) {
        setIsSynthesizingAi(false)
      }
    }
  }, [stage1ReadingData, aiEnginePreference, perspective, skyMode, normalizeStage2Key])

  // Clear stale synthesis errors only when switching to a different chart instant or frame
  useEffect(() => {
    setAiSynthesisError(null)
  }, [currentStage2Key])

  // Load any already-purchased Stage-2 reading from Neon Postgres (never auto-spend tokens)
  useEffect(() => {
    if (isCalculating) return
    const targetKey = stage1ReadingData?.chartKey
    const targetCacheKey = currentStage2Key
    if (!targetKey || !targetCacheKey) return
    if (stage2Cache?.cacheKey === targetCacheKey) return

    let active = true
    ;(async () => {
      try {
        const res = await fetch(
          `/api/synthesize?chartKey=${encodeURIComponent(targetKey)}&perspective=${encodeURIComponent(perspective)}`,
          { credentials: 'same-origin' }
        )
        const data = await res.json().catch(() => null)
        if (active && res.ok && data?.ok && data.reading && latestStage2KeyRef.current === targetCacheKey) {
          setStage2Cache({
            cacheKey: targetCacheKey,
            chartKey: targetKey,
            response: data.reading,
          })
        }
      } catch {
        // silent: Stage-1 remains visible
      }
    })()
    return () => { active = false }
  }, [isCalculating, stage1ReadingData?.chartKey, currentStage2Key, perspective, stage2Cache?.cacheKey])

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
      const instantResult = computeInstantSky({ glyphs, instant, perspective: persp })
      commitPlacements(instantResult.glyphPlacements, instantResult.majorPlacements, instantResult.source)

      // Exact J2000/J2026 Horizons anchors (within 1s of the true anchor epoch) or instant-only mode need zero network calls
      const epochMs = instantDate.getTime()
      const isExactStandardEpoch = (
        Math.abs(epochMs - Date.parse('2000-01-01T12:00:00.000Z')) < 1000
        || Math.abs(epochMs - Date.parse('2026-01-01T00:00:00.000Z')) < 1000
      )
      const isExactAnchor = isExactStandardEpoch
        && instantResult.source === 'NASA/JPL Horizons (Standard Epoch Anchor)'
        && hasCompleteHorizonsAnchor({ glyphs, instant, perspective: persp })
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
