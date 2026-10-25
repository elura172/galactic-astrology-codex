import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react'
import codexMarkdown from '../../codex_of_celestial_glyphs.md?raw'
import lineageMarkdown from '../../star_lineage_companion_codex.md?raw'
import {
  GROUPS,
  CHORDS,
  parseCodex,
  seamCounterpart,
  chordDestinations,
  adjacentFaces,
  relatedGlyphNumbers,
  classifiedRelationships,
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
  crossChartActivations,
  decagonalNodeContacts,
  densestCluster,
  planetaryCourts,
  populatedCourts,
  strongestChords,
} from '../reading.js'
import { gateOccupancy, initiatoryWalk, officeBraid, silentGates } from '../gates.js'
import { composeActivationTransmission, composeTransmission, finalSentence } from '../synthesis.js'
import { fetchEphemerisInBatches, technicalRecord, zodiacLabel } from '../sky.js'
import { parseLineages } from '../../src-phone/lineages.js'

const CodexContext = createContext(null)

export function CodexProvider({ children }) {
  // Parse codex and lineages once
  const glyphs = useMemo(() => parseCodex(codexMarkdown), [])
  const lineages = useMemo(() => parseLineages(lineageMarkdown), [])
  const glyphByNumber = useMemo(() => new Map(glyphs.map(g => [g.number, g])), [glyphs])

  // Navigation state
  const [activeTab, setActiveTab] = useState('mandala') // 'mandala' | 'reading' | 'lineages' | 'codex'
  const [perspective, setPerspective] = useState('heliocentric') // 'heliocentric' | 'geocentric'
  const [selectedSeat, setSelectedSeat] = useState(1)
  const [selectedLineage, setSelectedLineage] = useState(null)
  const [activeHighlight, setActiveHighlight] = useState(null) // { type: 'seat'|'node'|'planet'|'chord', id: string|number }

  // Sky & Calculation state
  const [skyMode, setSkyMode] = useState('live') // 'live' | 'birth'
  const [skyTimestamp, setSkyTimestamp] = useState(() => new Date().toISOString())
  const [skyPlacements, setSkyPlacements] = useState(new Map())
  const [majorPlacements, setMajorPlacements] = useState([])
  const [chartAnglesState, setChartAnglesState] = useState(null)
  const [angleConfidence, setAngleConfidence] = useState(null)
  const [houses, setHouses] = useState(null)
  const [isCalculating, setIsCalculating] = useState(false)
  const [progressMsg, setProgressMsg] = useState('')
  const [abortController, setAbortController] = useState(null)

  // Birth chart parameters
  const [birthParams, setBirthParams] = useState({
    moment: '',
    confidence: 'exact',
    city: '',
    latitude: '',
    longitude: '',
    timezone: '',
    placeResolved: null,
  })

  // Retained natal field for live-sky comparison
  const [natalField, setNatalField] = useState(null)

  // Calculate full reading derived from placements
  const readingData = useMemo(() => {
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

    const anglePoints = chartAnglesState ? Object.entries(chartAnglesState).map(([label, longitude]) => ({
      id: `angle:${label}`,
      kind: 'angle',
      label,
      longitude,
    })) : []

    const candidatePoints = [...uniqueGlyphPoints, ...planetPoints, ...anglePoints]
    const chordFamilies = strongestChords(candidatePoints)
    const gatesOcc = gateOccupancy(glyphs, skyPlacements)
    const silent = silentGates(gatesOcc)
    const walk = initiatoryWalk(gatesOcc)
    const braid = officeBraid(gatesOcc)

    const transmission = composeTransmission({
      cluster,
      glyphs,
      angleContacts: angles,
      angleConfidence,
      courts,
      nodeResults,
      gateOccupancy: gatesOcc,
      chords: chordFamilies.active,
      isHelio,
    })

    return {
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
      sentence: finalSentence(transmission.themes),
    }
  }, [glyphs, skyPlacements, majorPlacements, chartAnglesState, angleConfidence, perspective])

  // Calculation dispatcher
  const calculateSky = useCallback(async ({
    mode = 'live',
    momentIso,
    coords = null,
    ianaTimezone = null,
    confidence = 'exact',
    persp = perspective,
  }) => {
    if (abortController) {
      abortController.abort()
    }
    const controller = new AbortController()
    setAbortController(controller)
    setIsCalculating(true)
    setProgressMsg('Attuning to the celestial ephemeris…')

    try {
      const isHelio = persp === 'heliocentric'
      let instant = momentIso

      if (!instant) {
        instant = new Date().toISOString()
      }

      // If timezone provided, format to ISO instant
      if (ianaTimezone && momentIso && !momentIso.endsWith('Z')) {
        try {
          const zdt = zonedDateTime(momentIso, ianaTimezone)
          instant = zdt.isoString
        } catch (e) {
          console.warn('Timezone resolution warning:', e)
        }
      }

      setSkyTimestamp(instant)
      setSkyMode(mode)

      // Fetch batch ephemeris from Horizons service
      const { glyphPlacements, majorPlacements: majors } = await fetchEphemerisInBatches({
        glyphs,
        instant,
        signal: controller.signal,
        onProgress: (done, total) => {
          setProgressMsg(`Receiving ephemeris positions (${done}/${total})…`)
        },
        perspective: persp,
      })

      setSkyPlacements(glyphPlacements)
      setMajorPlacements(majors)

      // If geocentric birth chart with coordinates, derive angles and houses
      if (!isHelio && coords && coords.latitude != null && coords.longitude != null && confidence !== 'unknown') {
        const angles = chartAngles({
          instant,
          latitude: Number(coords.latitude),
          longitude: Number(coords.longitude),
        })
        setChartAnglesState(angles)
        setAngleConfidence(confidence)
        if (angles.ascendant != null) {
          setHouses(wholeSignHouses(angles.ascendant))
        } else {
          setHouses(null)
        }
      } else {
        setChartAnglesState(null)
        setAngleConfidence(null)
        setHouses(null)
      }

      // If calculating a birth chart, retain as natal field
      if (mode === 'birth') {
        setNatalField({
          instant,
          placements: glyphPlacements,
          planets: majors,
          angles: chartAnglesState,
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
  }, [glyphs, perspective, abortController, chartAnglesState])

  // Auto-calculate live sky on initial mount
  useEffect(() => {
    calculateSky({ mode: 'live', momentIso: new Date().toISOString() })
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
    birthParams,
    setBirthParams,
    natalField,
    readingData,
    calculateSky,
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
