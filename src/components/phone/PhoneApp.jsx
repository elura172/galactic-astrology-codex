import React, { useEffect, useMemo, useRef, useState } from 'react'
import codexMarkdown from '../../../codex_of_celestial_glyphs.md?raw'
import lineageMarkdown from '../../../star_lineage_companion_codex.md?raw'
import {
  GROUPS,
  chordDestinations,
  chordSigilDataUri,
  computeReading,
  dodecaFaceDataUri,
  dodecaFaces,
  fetchGlyphLongitudes,
  fixtureLongitudes,
  keplerianGlyphLongitudes,
  latticeDataUri,
  lineageSigilDataUri,
  parseCodex,
  parseLineages,
  placeLabels,
  planetLongitudes,
  resolveBirthplace,
  resolveBirthplaceAsync,
  seamCounterpart,
  sigilDataUri,
} from '../../../dist-phone/codex-data.js'
import { PHONE_DOCUMENT_TITLE } from '../../phone-route.js'
import './phone.css'

const TABS = [
  { id: 'wheel', label: 'Wheel' },
  { id: 'lineages', label: 'Lineages' },
  { id: 'chords', label: 'Chords' },
  { id: 'reading', label: 'Reading' },
]

const CHORD_CANON = [
  {
    name: 'Step',
    angle: '36°',
    gates: 'One gate apart',
    classical: 'the decile',
    function: 'Succession — one glyph hands the walker to the next. Predecessor and inheritor: one prepares, the other receives.',
    shadow: 'The Skipped Stair. Receiving before readiness; every gift grabbed before it was handed.',
    mirror: '“I take only what has been placed in my hands.”',
  },
  {
    name: 'Gift',
    angle: '72°',
    gates: 'Two gates apart',
    classical: 'the quintile',
    function: 'Craft-resonance — offices that collaborate without effort. The aspect Venus draws with her own body.',
    shadow: 'The Squandered Ease. Facility mistaken for mastery; talent that never deepens because it never had to.',
    mirror: '“What flows through me freely, I still choose to tend.”',
  },
  {
    name: 'Vow',
    angle: '108°',
    gates: 'Three gates apart',
    classical: 'the Codex’s own angle',
    function: 'Oath-binding — glyphs sworn to one another across a transformation. 108° is the pentagon’s corner: the sky holding the Codex’s signature open.',
    shadow: 'The Outlived Oath. The vow kept as a cage after it finished being a bridge.',
    mirror: '“What I swore before I had a voice, I now keep with open eyes.”',
  },
  {
    name: 'Spiral',
    angle: '144°',
    gates: 'Four gates apart',
    classical: 'the Fibonacci chord',
    function: 'Long-arc weaving — threads of one design that completes across great spans of time. The unfolding that cannot be hurried and cannot be stopped.',
    shadow: 'Fate Worship. Waiting instead of walking; calling every entanglement destiny.',
    mirror: '“I serve the pattern I will not live to see completed.”',
  },
  {
    name: 'Mirror',
    angle: '180°',
    gates: 'Five gates apart',
    classical: 'the diameter',
    function: 'Reflection — two offices that are one office seen from both banks. They see each other through the centre, which is to say, through you.',
    shadow: 'Projection. Seeing in the other what one refuses in oneself; breaking the mirror rather than meeting it.',
    mirror: '“What faces me across the wheel is mine, returning.”',
  },
]

function readThresholdFlag() {
  try {
    return !window.localStorage.getItem('glcx_threshold_crossed')
  } catch {
    return true
  }
}

function saveThresholdFlag() {
  try {
    window.localStorage.setItem('glcx_threshold_crossed', '1')
  } catch {
    // Ignore storage unavailability in restricted browsing modes
  }
}

function parseBirthInstant(birthDate, birthTime) {
  const date = (birthDate || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const time = (birthTime || '').trim()
  const clock = /^\d{1,2}:\d{2}$/.test(time) ? (time.length === 4 ? `0${time}` : time) : '12:00'
  const ms = Date.parse(`${date}T${clock}:00Z`)
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

function formatDeg(orb) {
  return `${orb.toFixed(2)}°`
}

function formatCourtMembers(contacts) {
  const seen = new Set()
  return contacts
    .filter((c) => {
      if (seen.has(c.glyph.name)) return false
      seen.add(c.glyph.name)
      return true
    })
    .map((c) => `${c.glyph.name}${c.glyph.seam ? ' (seam)' : ''} · ${formatDeg(c.orb)}`)
    .join('  —  ')
}

export default function PhoneApp() {
  const glyphs = useMemo(() => parseCodex(codexMarkdown), [])
  const lineages = useMemo(() => parseLineages(lineageMarkdown), [])
  const byNumber = useMemo(() => new Map(glyphs.map((g) => [g.number, g])), [glyphs])
  const knownPlaceOptions = useMemo(() => placeLabels(), [])

  const [showThreshold, setShowThreshold] = useState(readThresholdFlag)
  const [tab, setTab] = useState('wheel')
  const [ringIndex, setRingIndex] = useState(null)
  const [seat, setSeat] = useState(null)
  const [lineageIndex, setLineageIndex] = useState(null)

  // Natal Reading state
  const [birthDate, setBirthDate] = useState('')
  const [birthTime, setBirthTime] = useState('')
  const [birthPlace, setBirthPlace] = useState('')
  const [birthPlaceResolved, setBirthPlaceResolved] = useState(null)
  const [ambiguousPlaces, setAmbiguousPlaces] = useState([])
  const [formNotice, setFormNotice] = useState('')
  const [ephProgress, setEphProgress] = useState('')
  const [reading, setReading] = useState(null)
  const [readingNote, setReadingNote] = useState('')
  const [liveStatus, setLiveStatus] = useState('')

  const mainRef = useRef(null)
  const tabRefs = useRef({})

  useEffect(() => {
    const previousTitle = document.title
    document.title = PHONE_DOCUMENT_TITLE
    return () => {
      document.title = previousTitle
    }
  }, [])

  const scrollMainToTop = () => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
    }
    window.scrollTo({ top: 0 })
  }

  const openRing = (index) => {
    setTab('wheel')
    setRingIndex(index)
    setSeat(null)
    scrollMainToTop()
  }

  const openSeat = (seatNumber) => {
    const target = byNumber.get(seatNumber)
    setTab('wheel')
    setSeat(seatNumber)
    if (target) setRingIndex(target.groupIndex)
    scrollMainToTop()
  }

  const openLineage = (index) => {
    setTab('lineages')
    setLineageIndex(index)
    scrollMainToTop()
  }

  const selectTab = (nextTab) => {
    setTab(nextTab)
    setRingIndex(null)
    setSeat(null)
    setLineageIndex(null)
    scrollMainToTop()
  }

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = TABS.length - 1
    if (nextIndex !== null) {
      event.preventDefault()
      const nextId = TABS[nextIndex].id
      selectTab(nextId)
      tabRefs.current[nextId]?.focus()
    }
  }

  const handleBirthPlaceChange = async (value) => {
    setBirthPlace(value)
    const trimmed = value.trim()
    if (!trimmed) {
      setBirthPlaceResolved(null)
      setAmbiguousPlaces([])
      return
    }
    const syncMatch = resolveBirthplace(trimmed)
    if (syncMatch?.ambiguous) {
      setBirthPlaceResolved(null)
      setAmbiguousPlaces(syncMatch.ambiguous)
      return
    }
    if (syncMatch) {
      setBirthPlaceResolved(syncMatch)
      setAmbiguousPlaces([])
      return
    }
    setAmbiguousPlaces([])
    try {
      const asyncMatch = await resolveBirthplaceAsync(trimmed)
      if (asyncMatch && !asyncMatch.ambiguous) {
        setBirthPlaceResolved(asyncMatch)
      } else {
        setBirthPlaceResolved(null)
      }
    } catch {
      setBirthPlaceResolved(null)
    }
  }

  const handleBeginReading = async (event) => {
    event.preventDefault()
    if (ephProgress) return

    const instant = parseBirthInstant(birthDate, birthTime)
    if (!instant) {
      const message = 'A birth date is needed before the sky can be read. Nothing has been assumed in its place.'
      setFormNotice(message)
      setLiveStatus(message)
      return
    }

    setFormNotice('')
    setEphProgress('Reading the sky…')
    setLiveStatus('Calculating natal resonance pass…')

    const natal = planetLongitudes(instant)
    const now = new Date().toISOString()
    const live = planetLongitudes(now).filter((p) => ['Mercury', 'Venus', 'Mars'].includes(p.name))

    let lonByName
    let glyphSource
    try {
      lonByName = await fetchGlyphLongitudes(glyphs, instant, '/api/ephemeris', ({ completed, total }) => {
        const msg = completed ? `Reading the sky — ${completed} of ${total} bodies` : 'Reading the sky…'
        setEphProgress(msg)
      })
      glyphSource = 'NASA/JPL Horizons via the Codex ephemeris service'
    } catch {
      if (typeof keplerianGlyphLongitudes === 'function') {
        lonByName = keplerianGlyphLongitudes(glyphs, instant)
        glyphSource = 'Codex Offline Multi-Epoch Keplerian (JPL Elements, ~0.03° median accuracy)'
      } else {
        lonByName = fixtureLongitudes(glyphs)
        glyphSource = 'sample fixture — illustrative positions, not this sky (ephemeris service unreachable)'
      }
    }

    try {
      let resolvedPlace = birthPlaceResolved
      if (birthPlace.trim() && !resolvedPlace) {
        try {
          const lookedUp = await resolveBirthplaceAsync(birthPlace.trim())
          if (lookedUp && !lookedUp.ambiguous) {
            resolvedPlace = lookedUp
            setBirthPlaceResolved(lookedUp)
          }
        } catch {
          // Proceed without resolved place
        }
      }

      const computed = computeReading(glyphs, lonByName, natal, live, {
        instant,
        birthplace: resolvedPlace ? resolvedPlace.label : birthPlace.trim(),
      })

      const note =
        `Drawn from the Sun. Instant: ${instant.replace('T', ' ').replace(':00.000Z', ' UT')}. ` +
        `Planets: heliocentric, Keplerian, ±arcminutes. Glyph bodies: ${glyphSource}. ` +
        `Present field: computed for now.${resolvedPlace ? ` Birthplace: ${resolvedPlace.label}.` : ''} ` +
        'The four angles are Earth’s and do not appear in a Sun-centred chart.'

      setReading(computed)
      setReadingNote(note)
      setEphProgress('')
      setLiveStatus(
        `Reading complete: ${computed.conjunctions.length} exact conjunctions, ${computed.courts.length} planetary courts, and ${computed.chords.length} chords.`
      )
      scrollMainToTop()
    } catch (err) {
      const errorMsg = `The reading could not be composed: ${err?.message || 'unknown error'}. Nothing has been invented in its place.`
      setEphProgress('')
      setReading(null)
      setFormNotice(errorMsg)
      setLiveStatus(errorMsg)
    }
  }

  const faceItems = useMemo(() => {
    if (!glyphs.length) return []
    return dodecaFaces(GROUPS).map((f) => {
      const g = GROUPS[f.index]
      const seats = glyphs.filter((x) => x.groupIndex === f.index)
      return {
        index: f.index,
        transform: f.transform,
        numeral: g.short,
        name: g.name,
        bg: dodecaFaceDataUri(seats, { pointDown: f.pointDown }),
      }
    })
  }, [glyphs])

  const chordItems = useMemo(
    () => CHORD_CANON.map((c, i) => ({ ...c, sigil: chordSigilDataUri(i + 1) })),
    []
  )

  const bandRings = GROUPS.slice(0, 10)
  const axialRings = GROUPS.slice(10)

  const activeRing = ringIndex != null ? GROUPS[ringIndex] : null
  const ringSeats = useMemo(
    () => (ringIndex == null ? [] : glyphs.filter((g) => g.groupIndex === ringIndex)),
    [glyphs, ringIndex]
  )

  const activeGlyph = seat != null ? byNumber.get(seat) || null : null
  const glyphRing = activeGlyph ? GROUPS[activeGlyph.groupIndex] : activeRing
  const seamPair = activeGlyph ? seamCounterpart(activeGlyph, glyphs) : null
  const glyphChords = useMemo(
    () => (activeGlyph ? chordDestinations(activeGlyph, byNumber).filter((d) => d.target) : []),
    [activeGlyph, byNumber]
  )

  const activeLineage = lineageIndex != null ? lineages[lineageIndex] || null : null
  const latticeImg = useMemo(
    () => (reading?.points ? latticeDataUri(reading.chords, reading.points) : ''),
    [reading]
  )

  const showWheel = tab === 'wheel' && ringIndex == null && !activeGlyph
  const showRing = tab === 'wheel' && ringIndex != null && !activeGlyph
  const showGlyph = tab === 'wheel' && Boolean(activeGlyph)
  const showLineages = tab === 'lineages' && !activeLineage
  const showLineage = tab === 'lineages' && Boolean(activeLineage)

  const prevSeatNumber = activeGlyph ? ((activeGlyph.number + 106) % 108) + 1 : 1
  const nextSeatNumber = activeGlyph ? (activeGlyph.number % 108) + 1 : 1
  const prevGlyph = byNumber.get(prevSeatNumber)
  const nextGlyph = byNumber.get(nextSeatNumber)

  const prevLineageIndex = lineageIndex != null ? (lineageIndex + lineages.length - 1) % lineages.length : 0
  const nextLineageIndex = lineageIndex != null ? (lineageIndex + 1) % lineages.length : 0

  return (
    <div className="astrolabe-shell phone-backdrop">
      <div className="phone-frame">
        {/* Live region for screen-reader announcements */}
        <div className="phone-sr-only" role="status" aria-live="polite" aria-atomic="true">
          {liveStatus}
        </div>

        {/* Threshold Gate */}
        {showThreshold && (
          <section className="phone-threshold" aria-label="Threshold Gate">
            <div className="phone-threshold-veil" aria-hidden="true" />
            <div className="phone-threshold-inner">
              <div className="phone-threshold-eyebrow">Spiral of Cellular Light</div>
              <h1 className="phone-threshold-title">
                The Codex of
                <br />
                Celestial Glyphs
              </h1>
              <p className="phone-threshold-lead">
                One hundred and eight seats. Ninety-nine voices. Nine seams where a voice sings twice.
              </p>
              <p className="phone-threshold-copy">
                The Codex is not read. It is entered — in spiral fashion, not linearly. Nothing here asks to be believed. It points at what has been measured, and names the rest as interpretation.
              </p>
              <button
                type="button"
                className="phone-threshold-btn"
                onClick={() => {
                  saveThresholdFlag()
                  setShowThreshold(false)
                  setLiveStatus('Threshold crossed. Viewing the Wheel.')
                }}
              >
                Cross the threshold
              </button>
            </div>
          </section>
        )}

        {/* Main Active Tab Panel */}
        <main
          ref={mainRef}
          className="phone-main"
          role="tabpanel"
          id={`phone-panel-${tab}`}
          aria-labelledby={`phone-tab-${tab}`}
        >
          {/* WHEEL OVERVIEW */}
          {showWheel && (
            <div>
              <header className="phone-topbar">
                <span className="phone-eyebrow">Spiral of Cellular Light</span>
                <a className="phone-desktop-link" href="/">
                  Desktop
                </a>
              </header>

              <h1 className="phone-h1 phone-h1--center">
                The Codex of
                <br />
                Celestial Glyphs
              </h1>
              <p className="phone-subtitle phone-subtitle--center">
                Twelve faces. Entered in spiral fashion, not linearly.
              </p>

              <div className="phone-dodeca-stage" aria-hidden="true">
                <div className="phone-dodeca-tilt">
                  <div className="phone-dodeca-rotor">
                    {faceItems.map((face) => (
                      <div
                        key={face.index}
                        className="phone-dodeca-face"
                        style={{
                          transform: face.transform,
                          backgroundImage: `url("${face.bg}")`,
                        }}
                      >
                        <span>{face.numeral}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className="phone-dodeca-caption">
                The dodecahedral mandala — twelve faces, each a ring of nine seats. Gold marks the gates and the seams. Select a ring below to enter it.
              </p>

              <div className="phone-section-head">
                <h2 className="phone-section-title">The Band</h2>
                <span className="phone-section-meta">Ten rings</span>
              </div>
              <div className="phone-list">
                {bandRings.map((rg, index) => (
                  <button
                    key={rg.gate}
                    type="button"
                    className="phone-row-btn"
                    onClick={() => openRing(index)}
                  >
                    <span className="phone-row-code">{rg.short}</span>
                    <span className="phone-row-title">{rg.name}</span>
                    <span className="phone-row-right">{rg.lineage}</span>
                  </button>
                ))}
              </div>

              <div className="phone-section-head">
                <h2 className="phone-section-title">The Axial Faces</h2>
                <span className="phone-section-meta">The Veiled Ones</span>
              </div>
              <div className="phone-list">
                {axialRings.map((rg, offset) => (
                  <button
                    key={rg.gate}
                    type="button"
                    className="phone-row-btn"
                    onClick={() => openRing(10 + offset)}
                  >
                    <span className="phone-row-code">{rg.short}</span>
                    <span className="phone-row-title">{rg.name}</span>
                    <span className="phone-row-right">{rg.lineage}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* RING VIEW */}
          {showRing && activeRing && (
            <div className="phone-fade">
              <button
                type="button"
                className="phone-back-btn"
                onClick={() => {
                  setRingIndex(null)
                  scrollMainToTop()
                }}
              >
                ← The Wheel
              </button>
              <p className="phone-eyebrow" style={{ marginTop: 24 }}>
                Ring {activeRing.short} · {activeRing.lineage} · Gate: {activeRing.gate}
              </p>
              <h1 className="phone-h1" style={{ marginTop: 8 }}>
                {activeRing.name}
              </h1>

              <div className="phone-list" style={{ marginTop: 32 }}>
                {ringSeats.map((g) => (
                  <button
                    key={g.number}
                    type="button"
                    className="phone-row-btn"
                    onClick={() => openSeat(g.number)}
                  >
                    <img className="phone-sigil-sm" src={sigilDataUri(g)} alt="" aria-hidden="true" />
                    <span className="phone-row-code">{String(g.number).padStart(2, '0')}</span>
                    <span style={{ flex: 1 }}>
                      <span className="phone-row-title" style={{ display: 'block' }}>
                        {g.name}
                      </span>
                      <span className="phone-row-sub" style={{ display: 'block' }}>
                        {g.catalogue}
                      </span>
                    </span>
                    {g.seam && <span className="phone-seam-badge">Seam</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* GLYPH CHAMBER */}
          {showGlyph && activeGlyph && (
            <div className="phone-fade">
              <button
                type="button"
                className="phone-back-btn"
                onClick={() => {
                  setSeat(null)
                  scrollMainToTop()
                }}
              >
                ← {glyphRing ? `Ring ${glyphRing.short}` : 'The Wheel'}
              </button>

              <img
                className="phone-sigil-lg"
                src={sigilDataUri(activeGlyph)}
                alt={`Sigil for Seat ${activeGlyph.number}, ${activeGlyph.name}`}
              />
              <p className="phone-eyebrow" style={{ marginTop: 20, textAlign: 'center' }}>
                Seat {String(activeGlyph.number).padStart(2, '0')} · {glyphRing?.name || ''}
              </p>
              <h1 className="phone-h1 phone-h1--center" style={{ marginTop: 8 }}>
                {activeGlyph.name}
              </h1>
              <p className="phone-subtitle phone-subtitle--center">{activeGlyph.catalogue}</p>

              <blockquote className="phone-mirror">{activeGlyph.mirror}</blockquote>
              <hr className="phone-gold-rule" />

              <div className="phone-detail-row">
                <span className="phone-detail-label">Function</span>
                <p className="phone-detail-body">{activeGlyph.function}</p>
              </div>
              <div className="phone-detail-row">
                <span className="phone-detail-label">Craft Thread</span>
                <p className="phone-detail-body" style={{ fontStyle: 'italic' }}>
                  {activeGlyph.craft}
                </p>
              </div>

              {seamPair && (
                <button
                  type="button"
                  className="phone-row-btn"
                  onClick={() => openSeat(seamPair.number)}
                >
                  <span className="phone-seam-badge" style={{ minWidth: 84 }}>
                    Nine Seam
                  </span>
                  <span className="phone-row-sub" style={{ flex: 1, marginTop: 0 }}>
                    This voice sings twice — also Seat {String(seamPair.number).padStart(2, '0')},{' '}
                    {GROUPS[seamPair.groupIndex]?.name || ''}.
                  </span>
                </button>
              )}

              {glyphChords.length > 0 && (
                <>
                  <div className="phone-section-head">
                    <h2 className="phone-section-title">The Five Chords</h2>
                    <span className="phone-section-meta">From this seat</span>
                  </div>
                  <div className="phone-list">
                    {glyphChords.map((ch) => (
                      <button
                        key={`${ch.chord.name}-${ch.target.number}`}
                        type="button"
                        className="phone-row-btn"
                        onClick={() => openSeat(ch.target.number)}
                      >
                        <span className="phone-row-code" style={{ minWidth: 94 }}>
                          The {ch.chord.name} {ch.chord.angle}
                        </span>
                        <span className="phone-row-title">{ch.target.name}</span>
                        <span className="phone-row-right">
                          {String(ch.target.number).padStart(2, '0')}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activeGlyph.groupIndex > 9 && (
                <p className="phone-subtitle phone-subtitle--center" style={{ marginTop: 32 }}>
                  The Veiled Ones do not sit in one ring; they move between all rings. No chords are drawn from the axial faces.
                </p>
              )}

              <div className="phone-pager">
                <button
                  type="button"
                  className="phone-pager-btn"
                  onClick={() => openSeat(prevSeatNumber)}
                >
                  <span className="phone-eyebrow" style={{ display: 'block' }}>
                    ← Seat {String(prevSeatNumber).padStart(2, '0')}
                  </span>
                  <span className="phone-row-title" style={{ display: 'block', marginTop: 4 }}>
                    {prevGlyph?.name}
                  </span>
                </button>
                <button
                  type="button"
                  className="phone-pager-btn phone-pager-btn--next"
                  onClick={() => openSeat(nextSeatNumber)}
                >
                  <span className="phone-eyebrow" style={{ display: 'block' }}>
                    Seat {String(nextSeatNumber).padStart(2, '0')} →
                  </span>
                  <span className="phone-row-title" style={{ display: 'block', marginTop: 4 }}>
                    {nextGlyph?.name}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* LINEAGES LIST */}
          {showLineages && (
            <div>
              <h1 className="phone-h1" style={{ marginTop: 8 }}>
                The Twelve Star Lineages
              </h1>
              <p className="phone-subtitle">
                The braid is where a lineage stands; the echoes are where it sings.
              </p>

              <div className="phone-list" style={{ marginTop: 28 }}>
                {lineages.map((ln, index) => (
                  <button
                    key={ln.name}
                    type="button"
                    className="phone-row-btn"
                    onClick={() => openLineage(index)}
                  >
                    <img
                      className="phone-sigil-md"
                      src={lineageSigilDataUri(index, { name: ln.name })}
                      alt=""
                      aria-hidden="true"
                    />
                    <span className="phone-row-code">{String(index + 1).padStart(2, '0')}</span>
                    <span style={{ flex: 1 }}>
                      <span className="phone-row-title" style={{ display: 'block' }}>
                        {ln.name}
                      </span>
                      <span className="phone-row-sub" style={{ display: 'block' }}>
                        {ln.essence}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* LINEAGE PROFILE */}
          {showLineage && activeLineage && (
            <div className="phone-fade">
              <button
                type="button"
                className="phone-back-btn"
                onClick={() => {
                  setLineageIndex(null)
                  scrollMainToTop()
                }}
              >
                ← The Twelve
              </button>

              <p className="phone-eyebrow" style={{ marginTop: 24, textAlign: 'center' }}>
                {activeLineage.subtitle}
              </p>
              <h1 className="phone-h1 phone-h1--center" style={{ marginTop: 8 }}>
                {activeLineage.name}
              </h1>
              <img
                className="phone-sigil-lg"
                style={{ width: 72, height: 72 }}
                src={lineageSigilDataUri(lineageIndex, { name: activeLineage.name })}
                alt={`Sigil for ${activeLineage.name} lineage`}
              />
              {activeLineage.quote && (
                <blockquote className="phone-mirror">“{activeLineage.quote}”</blockquote>
              )}
              <hr className="phone-gold-rule" />

              <div className="phone-detail-row">
                <span className="phone-detail-label">Star Origin</span>
                <p className="phone-detail-body">{activeLineage.starOrigin}</p>
              </div>
              <div className="phone-detail-row">
                <span className="phone-detail-label">Functions</span>
                <p className="phone-detail-body">{activeLineage.functions}</p>
              </div>
              <div className="phone-detail-row">
                <span className="phone-detail-label">Crystal Allies</span>
                <p className="phone-detail-body" style={{ fontStyle: 'italic' }}>
                  {activeLineage.crystals}
                </p>
              </div>

              <div className="phone-section-head">
                <h2 className="phone-section-title">Glyph Echoes</h2>
                <span className="phone-section-meta">Where it sings</span>
              </div>
              <div className="phone-list">
                {activeLineage.echoes.map((echo) => {
                  const stationText = echo.seat
                    ? `Seat ${String(echo.seat).padStart(2, '0')}`
                    : echo.station
                  if (echo.seat) {
                    return (
                      <button
                        key={`${echo.body}-${echo.seat}`}
                        type="button"
                        className="phone-row-btn"
                        onClick={() => openSeat(echo.seat)}
                      >
                        <span className="phone-seam-badge" style={{ minWidth: 76 }}>
                          {stationText}
                        </span>
                        <span style={{ flex: 1 }}>
                          <span className="phone-row-title" style={{ display: 'block', fontSize: 17 }}>
                            {echo.body}
                          </span>
                          <span className="phone-row-sub" style={{ display: 'block' }}>
                            {echo.office}
                          </span>
                        </span>
                      </button>
                    )
                  }
                  return (
                    <div key={`${echo.body}-${echo.station}`} className="phone-row-static">
                      <div style={{ display: 'flex', gap: 14, alignItems: 'baseline' }}>
                        <span className="phone-row-code" style={{ minWidth: 76 }}>
                          {stationText}
                        </span>
                        <div style={{ flex: 1 }}>
                          <div className="phone-row-title" style={{ fontSize: 17 }}>
                            {echo.body}
                          </div>
                          <div className="phone-row-sub">{echo.office}</div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {activeLineage.mantra && (
                <blockquote className="phone-mirror" style={{ fontSize: 18 }}>
                  “{activeLineage.mantra}”
                </blockquote>
              )}
              {activeLineage.closing && (
                <p className="phone-detail-body" style={{ marginTop: 18 }}>
                  {activeLineage.closing}
                </p>
              )}

              <div className="phone-pager">
                <button
                  type="button"
                  className="phone-pager-btn"
                  onClick={() => openLineage(prevLineageIndex)}
                >
                  <span className="phone-eyebrow" style={{ display: 'block' }}>
                    ← Previous
                  </span>
                  <span className="phone-row-title" style={{ display: 'block', marginTop: 4 }}>
                    {lineages[prevLineageIndex]?.name}
                  </span>
                </button>
                <button
                  type="button"
                  className="phone-pager-btn phone-pager-btn--next"
                  onClick={() => openLineage(nextLineageIndex)}
                >
                  <span className="phone-eyebrow" style={{ display: 'block' }}>
                    Next →
                  </span>
                  <span className="phone-row-title" style={{ display: 'block', marginTop: 4 }}>
                    {lineages[nextLineageIndex]?.name}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* CHORDS CANON */}
          {tab === 'chords' && (
            <div>
              <h1 className="phone-h1" style={{ marginTop: 8 }}>
                The Five Chords
              </h1>
              <p className="phone-subtitle">
                The decagon’s native grammar — every angle a multiple of 36°. The wheel of vow has no square and no trine.
              </p>

              <div className="phone-list" style={{ marginTop: 28 }}>
                {chordItems.map((ch) => (
                  <article key={ch.name} className="phone-row-static" style={{ padding: '24px 0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <img className="phone-sigil-md" src={ch.sigil} alt="" aria-hidden="true" />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 500 }}>The {ch.name}</h2>
                          <span className="phone-seam-badge" style={{ fontSize: 13 }}>
                            {ch.angle}
                          </span>
                        </div>
                        <div className="phone-row-sub">
                          {ch.gates} · {ch.classical}
                        </div>
                      </div>
                    </div>
                    <p className="phone-detail-body" style={{ marginTop: 14 }}>
                      {ch.function}
                    </p>
                    <p className="phone-row-sub" style={{ marginTop: 10 }}>
                      <strong>Shadow</strong> — {ch.shadow}
                    </p>
                    <p className="phone-synthesis-passage" style={{ marginTop: 12, textAlign: 'left', fontSize: 16 }}>
                      {ch.mirror}
                    </p>
                  </article>
                ))}
              </div>
              <p className="phone-subtitle" style={{ marginTop: 20, fontStyle: 'italic' }}>
                The doctrine of orbs — lattice at ≤ 0.25°, working at ≤ 1°, whispering at ≤ 2°. Beyond 2°, the wheel is silent.
              </p>
            </div>
          )}

          {/* NATAL READING */}
          {tab === 'reading' && (
            <div>
              <p className="phone-eyebrow" style={{ margin: 0 }}>
                Natal Resonance Pass
              </p>
              <h1 className="phone-h1" style={{ marginTop: 8 }}>
                The 108 Glyphs in your sky
              </h1>
              <p className="phone-subtitle">
                Each seat names a real minor planet. The reading computes its measured position for your birth instant — the seat order is an interpretive index, never a substitute for the sky.
              </p>

              {!reading ? (
                <form className="phone-form" onSubmit={handleBeginReading} noValidate>
                  <div className="phone-field">
                    <label className="phone-label" htmlFor="phone-birth-date">
                      Birth date
                    </label>
                    <input
                      id="phone-birth-date"
                      name="birthDate"
                      type="date"
                      min="1900-01-01"
                      className="phone-input"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="phone-field">
                    <label className="phone-label" htmlFor="phone-birth-time">
                      Local birth time
                    </label>
                    <input
                      id="phone-birth-time"
                      name="birthTime"
                      type="time"
                      className="phone-input"
                      aria-describedby="phone-birth-time-hint"
                      value={birthTime}
                      onChange={(e) => setBirthTime(e.target.value)}
                    />
                    <p id="phone-birth-time-hint" className="phone-hint">
                      Leave empty if unknown — noon is then assumed, and the angles should not be trusted.
                    </p>
                  </div>

                  <div className="phone-field">
                    <label className="phone-label" htmlFor="phone-birth-place">
                      Birthplace
                    </label>
                    <input
                      id="phone-birth-place"
                      name="birthPlace"
                      type="text"
                      list="phone-birthplace-datalist"
                      className="phone-input"
                      aria-describedby="phone-birth-place-hint"
                      placeholder="City name (e.g. Kyoto, Japan or Toronto)"
                      value={birthPlace}
                      onChange={(e) => handleBirthPlaceChange(e.target.value)}
                    />
                    <datalist id="phone-birthplace-datalist">
                      {knownPlaceOptions.map((label) => (
                        <option key={label} value={label} />
                      ))}
                    </datalist>

                    {birthPlaceResolved ? (
                      <p id="phone-birth-place-hint" className="phone-resolved">
                        Resolved: {birthPlaceResolved.label}
                      </p>
                    ) : (
                      <p id="phone-birth-place-hint" className="phone-hint">
                        Used to record location context and calculate the Four Angles when earth-centred.
                      </p>
                    )}

                    {ambiguousPlaces.length > 0 && (
                      <div role="group" aria-label="Clarify birthplace">
                        <p className="phone-hint">More than one place matches that name. Choose one:</p>
                        <div className="phone-ambiguous-list">
                          {ambiguousPlaces.map((candidate) => (
                            <button
                              key={candidate.label}
                              type="button"
                              className="phone-chip-btn"
                              onClick={() => {
                                setBirthPlace(candidate.label)
                                setBirthPlaceResolved(candidate)
                                setAmbiguousPlaces([])
                              }}
                            >
                              {candidate.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="phone-primary-btn"
                    disabled={Boolean(ephProgress)}
                  >
                    {ephProgress || 'Begin the reading'}
                  </button>

                  {formNotice && (
                    <p className="phone-notice" role="alert">
                      {formNotice}
                    </p>
                  )}

                  <p className="phone-hint" style={{ fontStyle: 'italic' }}>
                    Your birth data remains transient — nothing is stored, sent, or logged.
                  </p>
                </form>
              ) : (
                <div className="phone-fade" style={{ marginTop: 28 }}>
                  <div className="phone-reading-note">{readingNote}</div>

                  {/* Today's Activations */}
                  <div className="phone-section-head">
                    <h2 className="phone-section-title">Today’s Activations</h2>
                    <span className="phone-section-meta">Live sky × natal glyphs</span>
                  </div>
                  <div className="phone-list">
                    {reading.activations.length > 0 ? (
                      reading.activations.map((a) => (
                        <div key={`${a.planet}-${a.glyph.number}`} className="phone-row-static">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                            <span>
                              {a.planet} conjunct <strong>{a.glyph.name}</strong>
                            </span>
                            <span className="phone-row-right">
                              {formatDeg(a.orb)} · {a.tier}
                            </span>
                          </div>
                          <div className="phone-row-sub" style={{ marginTop: 6, fontStyle: 'italic' }}>
                            {a.glyph.mirror}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="phone-row-static phone-row-sub">
                        No tight live activations within orb today.
                      </div>
                    )}
                  </div>

                  {/* Exact Conjunctions */}
                  <div className="phone-section-head">
                    <h2 className="phone-section-title">The Exact Conjunctions</h2>
                    <span className="phone-section-meta">Tightest orbs</span>
                  </div>
                  <div className="phone-list">
                    {reading.conjunctions.map((c) => {
                      const catMatch = c.glyph.catalogue.match(/\((\d+)\)/)
                      return (
                        <button
                          key={`${c.glyph.number}-${c.planet}`}
                          type="button"
                          className="phone-row-btn"
                          onClick={() => openSeat(c.glyph.number)}
                        >
                          <span style={{ flex: 1 }}>
                            <strong style={{ fontWeight: 500 }}>{c.glyph.name}</strong>{' '}
                            {catMatch ? `(${catMatch[1]}) ` : ''}conjunct {c.planet}
                          </span>
                          <span className="phone-row-right">
                            {formatDeg(c.orb)} · {c.tier}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Planetary Courts */}
                  <div className="phone-section-head">
                    <h2 className="phone-section-title">The Planetary Courts</h2>
                    <span className="phone-section-meta">Populated only</span>
                  </div>
                  <div className="phone-list">
                    {reading.courts.map((ct) => (
                      <div key={ct.planet} className="phone-row-static">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <span className="phone-row-title" style={{ fontSize: 17 }}>
                            {ct.planet}’s Court
                          </span>
                          <span className="phone-row-right">{ct.contacts.length} within orb</span>
                        </div>
                        <div className="phone-row-sub" style={{ marginTop: 4, fontStyle: 'italic' }}>
                          {formatCourtMembers(ct.contacts)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Chord Lattice */}
                  <div className="phone-section-head">
                    <h2 className="phone-section-title">The Chord Lattice</h2>
                    <span className="phone-section-meta">Decagonal grammar</span>
                  </div>
                  {latticeImg && (
                    <img
                      className="phone-lattice-img"
                      src={latticeImg}
                      alt="Ecliptic chord lattice showing active decagonal aspects"
                    />
                  )}
                  <div className="phone-list" style={{ marginTop: 12 }}>
                    {reading.chords.map((ch) => (
                      <div key={`${ch.name}-${ch.first}-${ch.second}`} className="phone-row-static">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <span className="phone-seam-badge">
                            The {ch.name} {ch.angle}°
                          </span>
                          <span style={{ flex: 1 }}>
                            {ch.first} × {ch.second}
                          </span>
                          <span className="phone-row-right">
                            {formatDeg(ch.orb)} · {ch.tier}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Ten Gates */}
                  <div className="phone-section-head">
                    <h2 className="phone-section-title">The Ten Gates</h2>
                    <span className="phone-section-meta">Occupied first</span>
                  </div>
                  <div className="phone-list">
                    {reading.gates.loudest.slice(0, 5).map((g) => (
                      <div key={g.gate} className="phone-row-static">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <span>
                            <strong>{g.name}</strong> · Gate {g.gate}
                          </span>
                          <span className="phone-row-right">
                            {formatDeg(g.contacts[0].orb)} · {g.contacts.length}{' '}
                            {g.contacts.length === 1 ? 'contact' : 'contacts'}
                          </span>
                        </div>
                        <div className="phone-row-sub" style={{ marginTop: 4, fontStyle: 'italic' }}>
                          {g.phase} — tightest {g.contacts[0].glyph?.name || g.contacts[0].point?.name}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="phone-hint" style={{ marginTop: 10, fontStyle: 'italic' }}>
                    {reading.gates.silent.length
                      ? `${reading.gates.silent.map((g) => g.name).join(' · ')} — silent, and recorded as part of the reading.`
                      : 'No gate is silent in this sky.'}
                  </p>

                  {/* Office Braid */}
                  {reading.gates.braid.length > 0 && (
                    <>
                      <div className="phone-section-head">
                        <h2 className="phone-section-title">The Office Braid</h2>
                        <span className="phone-section-meta">Stated more than once</span>
                      </div>
                      <div className="phone-list">
                        {reading.gates.braid.slice(0, 4).map((b) => (
                          <div key={`${b.ring}-${b.office}`} className="phone-row-static">
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                              <span className="phone-row-title" style={{ fontSize: 16 }}>
                                {b.office}
                              </span>
                              <span className="phone-row-right">
                                {b.gates.length} gates · {b.seats.length} seats
                              </span>
                            </div>
                            <div className="phone-row-sub" style={{ marginTop: 4, fontStyle: 'italic' }}>
                              Ring {b.ring} · {b.lineage} —{' '}
                              {b.atHomeGate ? 'speaking from its own gate' : 'spoken from elsewhere'}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {/* 10 Decagonal Nodes */}
                  {reading.populatedNodes?.length > 0 && (
                    <>
                      <div className="phone-section-head">
                        <h2 className="phone-section-title">The 10 Decagonal Nodes</h2>
                        <span className="phone-section-meta">Solar lineage gates</span>
                      </div>
                      <div className="phone-list">
                        {reading.populatedNodes.map((item) => {
                          const top = item.contacts[0]
                          const label =
                            top.kind === 'planet' ? top.name || '' : top.glyph?.name || ''
                          return (
                            <div key={item.node.index} className="phone-row-static">
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                                <span className="phone-row-title" style={{ fontSize: 16 }}>
                                  Node {item.node.index} · {item.node.gate}
                                </span>
                                <span className="phone-row-right">
                                  {item.node.sign} {item.node.angle % 30}° · {item.node.lineage}
                                </span>
                              </div>
                              <div className="phone-row-sub" style={{ marginTop: 4, fontStyle: 'italic' }}>
                                {label
                                  ? `${label} conjunct (${formatDeg(top.orb)} · ${top.tier})`
                                  : 'Measured silence'}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}

                  {/* Densest Cluster */}
                  {reading.cluster && reading.cluster.members.length > 1 && (
                    <>
                      <div className="phone-section-head">
                        <h2 className="phone-section-title">The Densest Cluster</h2>
                        <span className="phone-section-meta">
                          {reading.cluster.span.toFixed(2)}° span
                        </span>
                      </div>
                      <div className="phone-list">
                        <div className="phone-row-static">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                            <span className="phone-row-title" style={{ fontSize: 17 }}>
                              {reading.cluster.members.length} bodies
                            </span>
                            <span className="phone-row-right">
                              centred {reading.cluster.center.toFixed(2)}°
                            </span>
                          </div>
                          <div className="phone-row-sub" style={{ marginTop: 6, fontStyle: 'italic' }}>
                            {reading.cluster.members.map((m) => m.name).join('  —  ')}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Synthesis */}
                  <section className="phone-synthesis" aria-label="Synthesis interpretation">
                    <h2 className="phone-section-title">Synthesis — interpretation</h2>
                    {reading.synthesis.passages.map((text, idx) => (
                      <p key={idx} className="phone-synthesis-passage">
                        {text}
                      </p>
                    ))}
                    <p className="phone-synthesis-sentence">{reading.synthesis.sentence}</p>
                  </section>

                  <div style={{ marginTop: 28 }}>
                    <button
                      type="button"
                      className="phone-back-btn"
                      onClick={() => {
                        setReading(null)
                        setReadingNote('')
                        setLiveStatus('Returned to birth data form.')
                        scrollMainToTop()
                      }}
                    >
                      ← Amend birth data
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Bottom Tab Bar */}
        <nav className="phone-tabbar" aria-label="Phone Codex sections">
          <div className="phone-tablist" role="tablist" aria-label="Codex views">
            {TABS.map((tb, idx) => (
              <button
                key={tb.id}
                ref={(el) => {
                  tabRefs.current[tb.id] = el
                }}
                type="button"
                role="tab"
                id={`phone-tab-${tb.id}`}
                aria-selected={tab === tb.id}
                aria-controls={`phone-panel-${tb.id}`}
                className="phone-tab"
                onClick={() => selectTab(tb.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                <span className="phone-tab-rule" aria-hidden="true" />
                <span>{tb.label}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}
