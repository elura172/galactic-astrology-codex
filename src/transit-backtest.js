// Historical Turning-Point Transit Backtest Engine.
// Pairs each historical figure's natal chart (96 Codex seats + natal planets)
// against documented pivotal life events AND matched within-life quiet control dates,
// evaluating `crossChartActivations` and `composeActivationTransmission` across
// both Geocentric and Heliocentric frames.

import { GROUPS } from './codex.js'
import { crossChartActivations } from './reading.js'
import { composeActivationTransmission } from './synthesis.js'
import { placementsBySeat } from './sky.js'
import { conjunction } from './astrology.js'

export const OUTER_PLANETS = new Set(['Saturn', 'Uranus', 'Neptune', 'Pluto'])
export const SLOW_PLANETS = new Set(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'])

// Lineages traditionally associated with rupture/threshold vs. creative/intellectual breakthrough
const RUPTURE_LINEAGES = new Set(['Orion', 'Antares', 'Galactic Core'])
const BREAKTHROUGH_LINEAGES = new Set(['Lyra', 'Sirius', 'Andromeda', 'Aldebaran', 'Vega'])

// 20 verified historical turning points (2 per figure across all 10 cached natal charts)
export const HISTORICAL_TURNING_POINTS = [
  {
    id: 'chopin-warsaw',
    subjectId: 'chopin',
    date: '1831-09-08',
    timestamp: '1831-09-08T12:00:00.000Z',
    category: 'rupture',
    title: 'Fall of Warsaw (Exile & Revolutionary Étude)',
    notes:
      'News of Warsaw falling to Russian troops reaches Chopin in Stuttgart; crystallizes permanent exile and the Stuttgart Diary.',
  },
  {
    id: 'chopin-preludes',
    subjectId: 'chopin',
    date: '1839-01-22',
    timestamp: '1839-01-22T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Completion of 24 Preludes Op. 28 (Majorca)',
    notes:
      'Writes to Camille Pleyel from Valldemossa Charterhouse sending the finished 24 Preludes.',
  },
  {
    id: 'lovelace-babbage',
    subjectId: 'lovelace',
    date: '1833-06-05',
    timestamp: '1833-06-05T18:00:00.000Z',
    category: 'initiation',
    title: 'First Meeting with Charles Babbage',
    notes:
      'Age 17 in London; introduced to Babbage and his Difference Engine, initiating her life’s work.',
  },
  {
    id: 'lovelace-notes',
    subjectId: 'lovelace',
    date: '1843-08-01',
    timestamp: '1843-08-01T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of Analytical Engine Notes (Note G)',
    notes:
      'Publishes her translation and Notes on the Analytical Engine, including the first published computer algorithm.',
  },
  {
    id: 'vangogh-arles',
    subjectId: 'vangogh',
    date: '1888-12-23',
    timestamp: '1888-12-23T22:00:00.000Z',
    category: 'rupture',
    title: 'Arles Crisis (Ear Incident)',
    notes: 'Acute psychological breakdown following rupture with Paul Gauguin in Arles.',
  },
  {
    id: 'vangogh-starry',
    subjectId: 'vangogh',
    date: '1889-06-18',
    timestamp: '1889-06-18T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Completion of The Starry Night',
    notes: 'Writes to Theo from Saint-Rémy asylum announcing he has painted the starry sky.',
  },
  {
    id: 'tesla-ac-lecture',
    subjectId: 'tesla',
    date: '1888-05-16',
    timestamp: '1888-05-16T20:00:00.000Z',
    category: 'breakthrough',
    title: 'AIEE Polyphase AC Motor Lecture',
    notes:
      'Landmark lecture at Columbia College introducing his alternating-current induction motor system to the world.',
  },
  {
    id: 'tesla-lab-fire',
    subjectId: 'tesla',
    date: '1895-03-13',
    timestamp: '1895-03-13T07:30:00.000Z',
    category: 'rupture',
    title: 'South Fifth Avenue Laboratory Fire',
    notes:
      '2:30 AM fire in Manhattan destroys years of uninsured apparatus, notes, and early radio work.',
  },
  {
    id: 'debussy-faune',
    subjectId: 'debussy',
    date: '1894-12-22',
    timestamp: '1894-12-22T20:00:00.000Z',
    category: 'breakthrough',
    title: 'Premiere of Prélude à l’après-midi d’un faune',
    notes:
      'Paris premiere at Salle d’Harcourt; widely cited as the dawn of modern orchestral music.',
  },
  {
    id: 'debussy-pelleas',
    subjectId: 'debussy',
    date: '1902-04-30',
    timestamp: '1902-04-30T19:30:00.000Z',
    category: 'breakthrough',
    title: 'Premiere of Pelléas et Mélisande',
    notes: 'Opéra-Comique premiere of his defining Symbolist opera after a decade of composition.',
  },
  {
    id: 'curie-radium',
    subjectId: 'curie',
    date: '1898-12-26',
    timestamp: '1898-12-26T14:00:00.000Z',
    category: 'breakthrough',
    title: 'Discovery of Radium Announced',
    notes:
      'Marie & Pierre Curie announce the discovery of the new radioactive element radium to the French Academy of Sciences.',
  },
  {
    id: 'curie-pierre-death',
    subjectId: 'curie',
    date: '1906-04-19',
    timestamp: '1906-04-19T13:30:00.000Z',
    category: 'rupture',
    title: 'Sudden Death of Pierre Curie',
    notes:
      'Pierre Curie killed by a horse-drawn wagon in Paris; Marie assumes his Sorbonne chair as its first female professor.',
  },
  {
    id: 'jung-red-book',
    subjectId: 'jung',
    date: '1913-12-12',
    timestamp: '1913-12-12T20:00:00.000Z',
    category: 'initiation',
    title: 'First Deliberate Descent (The Red Book)',
    notes:
      'Jung consciously drops into active imagination ("I let myself drop"), initiating Liber Novus.',
  },
  {
    id: 'jung-nde',
    subjectId: 'jung',
    date: '1944-02-11',
    timestamp: '1944-02-11T12:00:00.000Z',
    category: 'rupture',
    title: 'Heart Attack & Near-Death Vision',
    notes:
      'Breaks foot and suffers severe heart attack followed by cosmic visions that shape his late alchemical opus.',
  },
  {
    id: 'einstein-sr',
    subjectId: 'einstein',
    date: '1905-06-30',
    timestamp: '1905-06-30T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Special Relativity Paper Received (Annus Mirabilis)',
    notes: 'Annalen der Physik receives "On the Electrodynamics of Moving Bodies".',
  },
  {
    id: 'einstein-gr',
    subjectId: 'einstein',
    date: '1915-11-25',
    timestamp: '1915-11-25T14:00:00.000Z',
    category: 'breakthrough',
    title: 'General Relativity Field Equations Presented',
    notes:
      'Presents the completed field equations of gravitation to the Prussian Academy of Sciences in Berlin.',
  },
  {
    id: 'woolf-dalloway',
    subjectId: 'woolf',
    date: '1925-05-14',
    timestamp: '1925-05-14T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of Mrs Dalloway',
    notes:
      'Hogarth Press publishes Mrs Dalloway, cementing her modernist stream-of-consciousness voice.',
  },
  {
    id: 'woolf-lighthouse',
    subjectId: 'woolf',
    date: '1927-05-05',
    timestamp: '1927-05-05T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of To the Lighthouse',
    notes: 'Publishes her crowning autobiographical masterpiece on memory, time, and art.',
  },
  {
    id: 'kahlo-accident',
    subjectId: 'kahlo',
    date: '1925-09-17',
    timestamp: '1925-09-17T23:30:00.000Z',
    category: 'rupture',
    title: 'Mexico City Bus Accident',
    notes:
      'Impaled by an iron handrail at age 18; bedridden recovery sparks her lifelong self-portraiture.',
  },
  {
    id: 'kahlo-diego',
    subjectId: 'kahlo',
    date: '1929-08-21',
    timestamp: '1929-08-21T17:00:00.000Z',
    category: 'initiation',
    title: 'Marriage to Diego Rivera',
    notes: 'First civil marriage to muralist Diego Rivera in Coyoacán.',
  },
]

// 20 matched within-life control dates (2 ordinary dates per figure inside their own adult life,
// separated from their turning points so each figure serves as their own baseline).
export const WITHIN_LIFE_CONTROLS = [
  {
    id: 'chopin-ctrl-1',
    subjectId: 'chopin',
    date: '1834-04-17',
    timestamp: '1834-04-17T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Chopin Control A',
  },
  {
    id: 'chopin-ctrl-2',
    subjectId: 'chopin',
    date: '1843-10-04',
    timestamp: '1843-10-04T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Chopin Control B',
  },
  {
    id: 'lovelace-ctrl-1',
    subjectId: 'lovelace',
    date: '1837-02-14',
    timestamp: '1837-02-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Lovelace Control A',
  },
  {
    id: 'lovelace-ctrl-2',
    subjectId: 'lovelace',
    date: '1847-11-09',
    timestamp: '1847-11-09T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Lovelace Control B',
  },
  {
    id: 'vangogh-ctrl-1',
    subjectId: 'vangogh',
    date: '1877-08-19',
    timestamp: '1877-08-19T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Van Gogh Control A',
  },
  {
    id: 'vangogh-ctrl-2',
    subjectId: 'vangogh',
    date: '1884-03-07',
    timestamp: '1884-03-07T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Van Gogh Control B',
  },
  {
    id: 'tesla-ctrl-1',
    subjectId: 'tesla',
    date: '1882-09-24',
    timestamp: '1882-09-24T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Tesla Control A',
  },
  {
    id: 'tesla-ctrl-2',
    subjectId: 'tesla',
    date: '1911-06-11',
    timestamp: '1911-06-11T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Tesla Control B',
  },
  {
    id: 'debussy-ctrl-1',
    subjectId: 'debussy',
    date: '1887-07-03',
    timestamp: '1887-07-03T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Debussy Control A',
  },
  {
    id: 'debussy-ctrl-2',
    subjectId: 'debussy',
    date: '1908-11-18',
    timestamp: '1908-11-18T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Debussy Control B',
  },
  {
    id: 'curie-ctrl-1',
    subjectId: 'curie',
    date: '1892-05-22',
    timestamp: '1892-05-22T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Curie Control A',
  },
  {
    id: 'curie-ctrl-2',
    subjectId: 'curie',
    date: '1918-09-14',
    timestamp: '1918-09-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Curie Control B',
  },
  {
    id: 'jung-ctrl-1',
    subjectId: 'jung',
    date: '1904-03-29',
    timestamp: '1904-03-29T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Jung Control A',
  },
  {
    id: 'jung-ctrl-2',
    subjectId: 'jung',
    date: '1931-08-06',
    timestamp: '1931-08-06T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Jung Control B',
  },
  {
    id: 'einstein-ctrl-1',
    subjectId: 'einstein',
    date: '1901-10-12',
    timestamp: '1901-10-12T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Einstein Control A',
  },
  {
    id: 'einstein-ctrl-2',
    subjectId: 'einstein',
    date: '1928-04-21',
    timestamp: '1928-04-21T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Einstein Control B',
  },
  {
    id: 'woolf-ctrl-1',
    subjectId: 'woolf',
    date: '1912-03-08',
    timestamp: '1912-03-08T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Woolf Control A',
  },
  {
    id: 'woolf-ctrl-2',
    subjectId: 'woolf',
    date: '1934-10-27',
    timestamp: '1934-10-27T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Woolf Control B',
  },
  {
    id: 'kahlo-ctrl-1',
    subjectId: 'kahlo',
    date: '1935-06-15',
    timestamp: '1935-06-15T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Kahlo Control A',
  },
  {
    id: 'kahlo-ctrl-2',
    subjectId: 'kahlo',
    date: '1945-01-28',
    timestamp: '1945-01-28T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Kahlo Control B',
  },
]

function round(v, d = 3) {
  return Number(v.toFixed(d))
}

function mean(arr) {
  if (!arr.length) return 0
  return arr.reduce((s, v) => s + v, 0) / arr.length
}

function dedupeGlyphContacts(contacts) {
  const seen = new Set()
  return contacts.filter((c) => {
    const key = `${c.live.name}|${c.natal.glyph.name}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Evaluates a single turning-point or control transit in one reference frame.
 */
export function evaluateTransitFrame({
  event,
  frame,
  natalGlyphPlacementsList,
  natalPlanets,
  livePlanets,
  glyphs,
}) {
  const natalSeatMap = placementsBySeat(natalGlyphPlacementsList, glyphs)
  const natalCourtSeats = new Set()
  natalPlanets.forEach((planet) => {
    glyphs.forEach((glyph) => {
      const placement = natalSeatMap.get(glyph.number)
      if (!placement || glyph.name === planet.name) return
      if (conjunction(placement.longitude, planet.longitude)) natalCourtSeats.add(glyph.number)
    })
  })
  const activations = crossChartActivations(glyphs, natalSeatMap, natalPlanets, livePlanets)
  const transmission = composeActivationTransmission(activations, 3, { natalCourtSeats })

  const uniqueGlyphHits = dedupeGlyphContacts(activations.glyphContacts)
  const exactGlyphHits = uniqueGlyphHits.filter((c) => c.tier === 'exact')
  const coreExactGlyphHits = uniqueGlyphHits.filter((c) => c.orb <= 0.35)
  const outerGlyphHits = uniqueGlyphHits.filter((c) => OUTER_PLANETS.has(c.live.name))
  const outerExactGlyphHits = exactGlyphHits.filter((c) => OUTER_PLANETS.has(c.live.name))
  const slowExactGlyphHits = exactGlyphHits.filter((c) => SLOW_PLANETS.has(c.live.name))

  const latticeChords = activations.planetaryChords.filter((c) => c.tier === 'lattice')
  const outerLatticeChords = latticeChords.filter((c) => OUTER_PLANETS.has(c.live.name))
  const workingChords = activations.planetaryChords.filter((c) => c.tier === 'working')
  const outerWorkingChords = workingChords.filter((c) => OUTER_PLANETS.has(c.live.name))

  // Also measure direct transit-planet conjunct natal-planet hits (exact ≤1° and working ≤2°)
  const planetConjunctions = livePlanets
    .flatMap((live) =>
      natalPlanets.flatMap((natal) => {
        const hit = conjunction(live.longitude, natal.longitude)
        return hit
          ? [
              {
                live: live.name,
                natal: natal.name,
                orb: round(hit.orb, 3),
                tier: hit.tier,
                outer: OUTER_PLANETS.has(live.name),
              },
            ]
          : []
      }),
    )
    .sort((a, b) => a.orb - b.orb)

  const outerExactPlanetConj = planetConjunctions.filter((c) => c.outer && c.tier === 'exact')

  const formatGlyphHit = (c) => ({
    live: c.live.name,
    glyph: c.natal.glyph.name,
    seat: c.natal.glyph.number,
    lineage: GROUPS[c.natal.glyph.groupIndex]?.lineage || null,
    function: c.natal.glyph.function,
    orb: round(c.orb, 3),
    tier: c.tier,
    outer: OUTER_PLANETS.has(c.live.name),
  })

  const formatChordHit = (c) => ({
    live: c.live.name,
    aspect: c.aspect,
    angle: c.angle,
    natal: c.natal.name,
    orb: round(c.orb, 3),
    tier: c.tier,
    outer: OUTER_PLANETS.has(c.live.name),
  })

  const ruptureExactCount = exactGlyphHits.filter((c) =>
    RUPTURE_LINEAGES.has(GROUPS[c.natal.glyph.groupIndex]?.lineage),
  ).length
  const breakthroughExactCount = exactGlyphHits.filter((c) =>
    BREAKTHROUGH_LINEAGES.has(GROUPS[c.natal.glyph.groupIndex]?.lineage),
  ).length

  // Check whether current `composeActivationTransmission` picked an outer planet in its top 3
  const top3HasOuter = transmission.evidence.some((ev) => {
    const firstWord = String(ev.measurement || '').split(/\s+/)[0]
    return OUTER_PLANETS.has(firstWord)
  })

  return {
    frame,
    eventId: event.id,
    topGlyphHits: exactGlyphHits.slice(0, 6).map(formatGlyphHit),
    outerGlyphHits: outerGlyphHits.slice(0, 6).map(formatGlyphHit),
    latticeChords: latticeChords.map(formatChordHit),
    outerWorkingChords: outerWorkingChords.slice(0, 5).map(formatChordHit),
    planetConjunctions: planetConjunctions.filter((c) => c.tier !== 'whisper').slice(0, 5),
    transmissionTop: transmission.evidence.map((e) => ({
      kind: e.kind,
      tier: e.tier,
      orb: round(e.orb, 3),
      measurement: e.measurement,
    })),
    metrics: {
      totalGlyphContacts: uniqueGlyphHits.length,
      exactGlyphContacts: exactGlyphHits.length,
      coreExactGlyphContacts: coreExactGlyphHits.length,
      outerGlyphContacts: outerGlyphHits.length,
      outerExactGlyphContacts: outerExactGlyphHits.length,
      slowExactGlyphContacts: slowExactGlyphHits.length,
      totalPlanetaryChords: activations.planetaryChords.length,
      latticeChords: latticeChords.length,
      outerLatticeChords: outerLatticeChords.length,
      outerWorkingOrTighterChords: outerLatticeChords.length + outerWorkingChords.length,
      exactPlanetConjunctions: planetConjunctions.filter((c) => c.tier === 'exact').length,
      outerExactPlanetConjunctions: outerExactPlanetConj.length,
      ruptureExactCount,
      breakthroughExactCount,
      top3HasOuter,
    },
  }
}

export function evaluateTransitEvent({
  event,
  subject,
  natalGeo,
  natalHelio,
  liveGeo,
  liveHelio,
  glyphs,
}) {
  const geocentric = evaluateTransitFrame({
    event,
    frame: 'geocentric',
    natalGlyphPlacementsList: natalGeo.glyphPlacementsList,
    natalPlanets: natalGeo.majorPlacements,
    livePlanets: liveGeo,
    glyphs,
  })
  const heliocentric = evaluateTransitFrame({
    event,
    frame: 'heliocentric',
    natalGlyphPlacementsList: natalHelio.glyphPlacementsList,
    natalPlanets: natalHelio.majorPlacements,
    livePlanets: liveHelio,
    glyphs,
  })

  // Cross-frame transit invariants: same transiting planet hitting the same natal glyph in BOTH Geo & Helio
  const helioMap = new Map()
  heliocentric.outerGlyphHits.forEach((h) => helioMap.set(`${h.live}|${h.glyph}`, h))
  const crossFrameOuterHits = []
  geocentric.outerGlyphHits.forEach((g) => {
    const match = helioMap.get(`${g.live}|${g.glyph}`)
    if (match) {
      crossFrameOuterHits.push({
        live: g.live,
        glyph: g.glyph,
        lineage: g.lineage,
        function: g.function,
        geoOrb: g.orb,
        helioOrb: match.orb,
        avgOrb: round((g.orb + match.orb) / 2, 3),
      })
    }
  })
  crossFrameOuterHits.sort((a, b) => a.avgOrb - b.avgOrb)

  return {
    event,
    subjectName: subject.name,
    geocentric,
    heliocentric,
    crossFrameOuterHits,
  }
}

function aggregateTransitGroup(items, frameKey) {
  const frames = items.map((i) => i[frameKey])
  const m = (key) => frames.map((f) => f.metrics[key]).filter(Number.isFinite)
  const boolRate = (key) => {
    const vals = frames.map((f) => f.metrics[key]).filter((v) => typeof v === 'boolean')
    return vals.length ? round(vals.filter(Boolean).length / vals.length, 3) : 0
  }
  return {
    count: frames.length,
    avgTotalGlyphContacts: round(mean(m('totalGlyphContacts')), 2),
    avgExactGlyphContacts: round(mean(m('exactGlyphContacts')), 2),
    avgCoreExactGlyphContacts: round(mean(m('coreExactGlyphContacts')), 2),
    avgOuterGlyphContacts: round(mean(m('outerGlyphContacts')), 2),
    avgOuterExactGlyphContacts: round(mean(m('outerExactGlyphContacts')), 2),
    avgLatticeChords: round(mean(m('latticeChords')), 2),
    avgOuterLatticeChords: round(mean(m('outerLatticeChords')), 2),
    avgOuterWorkingOrTighterChords: round(mean(m('outerWorkingOrTighterChords')), 2),
    avgOuterExactPlanetConj: round(mean(m('outerExactPlanetConjunctions')), 2),
    avgRuptureExact: round(mean(m('ruptureExactCount')), 2),
    avgBreakthroughExact: round(mean(m('breakthroughExactCount')), 2),
    top3HasOuterRate: boolRate('top3HasOuter'),
  }
}

export function summarizeTransitBacktest(records) {
  const turningPoints = records.filter((r) => !r.event.isControl)
  const controls = records.filter((r) => r.event.isControl)
  const ruptures = turningPoints.filter((r) => r.event.category === 'rupture')
  const breakthroughs = turningPoints.filter((r) => r.event.category === 'breakthrough')
  const initiations = turningPoints.filter((r) => r.event.category === 'initiation')

  return {
    generatedAt: new Date().toISOString(),
    counts: {
      total: records.length,
      turningPoints: turningPoints.length,
      controls: controls.length,
      ruptures: ruptures.length,
      breakthroughs: breakthroughs.length,
      initiations: initiations.length,
    },
    turningPoints: {
      geocentric: aggregateTransitGroup(turningPoints, 'geocentric'),
      heliocentric: aggregateTransitGroup(turningPoints, 'heliocentric'),
      avgCrossFrameOuterHits: round(
        mean(turningPoints.map((r) => r.crossFrameOuterHits.length)),
        2,
      ),
    },
    controls: {
      geocentric: aggregateTransitGroup(controls, 'geocentric'),
      heliocentric: aggregateTransitGroup(controls, 'heliocentric'),
      avgCrossFrameOuterHits: round(mean(controls.map((r) => r.crossFrameOuterHits.length)), 2),
    },
    byCategory: {
      rupture: {
        geocentric: aggregateTransitGroup(ruptures, 'geocentric'),
        heliocentric: aggregateTransitGroup(ruptures, 'heliocentric'),
      },
      breakthrough: {
        geocentric: aggregateTransitGroup(breakthroughs, 'geocentric'),
        heliocentric: aggregateTransitGroup(breakthroughs, 'heliocentric'),
      },
      initiation: {
        geocentric: aggregateTransitGroup(initiations, 'geocentric'),
        heliocentric: aggregateTransitGroup(initiations, 'heliocentric'),
      },
    },
    records,
  }
}

export function formatTransitMarkdownReport(summary) {
  const tpG = summary.turningPoints.geocentric
  const ctG = summary.controls.geocentric
  const tpH = summary.turningPoints.heliocentric
  const ctH = summary.controls.heliocentric
  const pct = (v) => `${Math.round((v || 0) * 100)}%`

  const lines = [
    '# Galactic Astrology Codex — Turning-Point Transit Backtest Report',
    '',
    `Generated: ${summary.generatedAt} · **${summary.counts.turningPoints} documented turning points** (${summary.counts.breakthroughs} breakthroughs, ${summary.counts.ruptures} ruptures, ${summary.counts.initiations} initiations) vs. **${summary.counts.controls} matched within-life control dates** (NASA/JPL Horizons, both frames).`,
    '',
    '## 1. Turning Points vs. Matched Within-Life Controls',
    '',
    '| Metric | Turning Pts (Geo) | Controls (Geo) | Turning Pts (Helio) | Controls (Helio) |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| All Glyph Contacts ≤3° (avg) | ${tpG.avgTotalGlyphContacts} | ${ctG.avgTotalGlyphContacts} | ${tpH.avgTotalGlyphContacts} | ${ctH.avgTotalGlyphContacts} |`,
    `| Exact Glyph Contacts ≤1° (avg) | ${tpG.avgExactGlyphContacts} | ${ctG.avgExactGlyphContacts} | ${tpH.avgExactGlyphContacts} | ${ctH.avgExactGlyphContacts} |`,
    `| Core-Exact Glyph ≤0.35° (avg) | ${tpG.avgCoreExactGlyphContacts} | ${ctG.avgCoreExactGlyphContacts} | ${tpH.avgCoreExactGlyphContacts} | ${ctH.avgCoreExactGlyphContacts} |`,
    `| Outer-Planet Glyph ≤3° (avg) | ${tpG.avgOuterGlyphContacts} | ${ctG.avgOuterGlyphContacts} | ${tpH.avgOuterGlyphContacts} | ${ctH.avgOuterGlyphContacts} |`,
    `| Outer-Planet Exact ≤1° (avg) | ${tpG.avgOuterExactGlyphContacts} | ${ctG.avgOuterExactGlyphContacts} | ${tpH.avgOuterExactGlyphContacts} | ${ctH.avgOuterExactGlyphContacts} |`,
    `| Planetary Lattice Chords ≤0.25° | ${tpG.avgLatticeChords} | ${ctG.avgLatticeChords} | ${tpH.avgLatticeChords} | ${ctH.avgLatticeChords} |`,
    `| Outer-Planet Lattice ≤0.25° | ${tpG.avgOuterLatticeChords} | ${ctG.avgOuterLatticeChords} | ${tpH.avgOuterLatticeChords} | ${ctH.avgOuterLatticeChords} |`,
    `| Outer-Planet Chords ≤1° | ${tpG.avgOuterWorkingOrTighterChords} | ${ctG.avgOuterWorkingOrTighterChords} | ${tpH.avgOuterWorkingOrTighterChords} | ${ctH.avgOuterWorkingOrTighterChords} |`,
    `| Outer-Planet Exact Conj to Natal Planet | ${tpG.avgOuterExactPlanetConj} | ${ctG.avgOuterExactPlanetConj} | ${tpH.avgOuterExactPlanetConj} | ${ctH.avgOuterExactPlanetConj} |`,
    `| Current Top-3 Transmission Includes Outer Planet | ${pct(tpG.top3HasOuterRate)} | ${pct(ctG.top3HasOuterRate)} | ${pct(tpH.top3HasOuterRate)} | ${pct(ctH.top3HasOuterRate)} |`,
    '',
    '## 2. Turning-Point Event Activations',
    '',
  ]

  summary.records
    .filter((r) => !r.event.isControl)
    .forEach((r) => {
      const e = r.event
      const g = r.geocentric
      const h = r.heliocentric
      lines.push(`### ${r.subjectName} — ${e.title} (${e.date} · ${e.category})`)
      if (r.crossFrameOuterHits.length) {
        lines.push(
          `- **Cross-Frame Outer-Planet Invariants:** ${r.crossFrameOuterHits
            .slice(0, 3)
            .map(
              (x) => `${x.live} ☌ natal ${x.glyph} (${x.geoOrb}° / ${x.helioOrb}° · ${x.lineage})`,
            )
            .join(' · ')}`,
        )
      }
      if (g.outerGlyphHits.length) {
        lines.push(
          `- **Geo Outer-Planet Glyph Hits:** ${g.outerGlyphHits
            .slice(0, 4)
            .map((x) => `${x.live} ☌ ${x.glyph} (${x.orb}°)`)
            .join(' · ')}`,
        )
      }
      if (g.latticeChords.length) {
        lines.push(
          `- **Geo Planetary Lattice (≤0.25°):** ${g.latticeChords.map((x) => `${x.live} ${x.aspect} natal ${x.natal} (${x.orb}°)`).join(' · ')}`,
        )
      }
      if (h.latticeChords.length) {
        lines.push(
          `- **Helio Planetary Lattice (≤0.25°):** ${h.latticeChords.map((x) => `${x.live} ${x.aspect} natal ${x.natal} (${x.orb}°)`).join(' · ')}`,
        )
      }
      if (g.planetConjunctions.length) {
        lines.push(
          `- **Geo Planet-to-Planet (≤2°):** ${g.planetConjunctions.map((x) => `${x.live} ☌ natal ${x.natal} (${x.orb}°)`).join(' · ')}`,
        )
      }
      lines.push('')
    })

  return lines.join('\n')
}
