import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseCodex } from '../src/codex.js'
import { HISTORICAL_COHORT, NULL_CONTROL_COHORT } from '../src/backtest-cohort.js'
import {
  auditLatticeChords,
  computeMultiLayerLineages,
  evaluateFrame,
  evaluateSubject,
  summarizeBacktest,
  formatMarkdownReport,
} from '../src/backtest.js'

const codexMarkdown = await readFile(
  new URL('../codex_of_celestial_glyphs.md', import.meta.url),
  'utf8',
)
const glyphs = parseCodex(codexMarkdown)
const glyphByNumber = new Map(glyphs.map((g) => [g.number, g]))

function syntheticSky(offset = 0) {
  const uniqueByCommand = new Map()
  glyphs
    .filter((g) => g.catalogueId)
    .forEach((g, idx) => {
      const command = g.catalogueId.horizonsCommand
      if (!uniqueByCommand.has(command)) {
        uniqueByCommand.set(command, {
          command,
          name: g.name,
          longitude: (idx * 3.7 + offset) % 360,
          latitude: 0,
        })
      }
    })
  const geoPlanets = [
    { command: '10', name: 'Sun', symbol: '☉', longitude: (10 + offset) % 360 },
    { command: '301', name: 'Moon', symbol: '☽', longitude: (82 + offset) % 360 },
    { command: '199', name: 'Mercury', symbol: '☿', longitude: (18 + offset) % 360 },
    { command: '299', name: 'Venus', symbol: '♀', longitude: (46 + offset) % 360 },
    { command: '499', name: 'Mars', symbol: '♂', longitude: (120 + offset) % 360 },
    { command: '599', name: 'Jupiter', symbol: '♃', longitude: (155 + offset) % 360 },
    { command: '699', name: 'Saturn', symbol: '♄', longitude: (210 + offset) % 360 },
    { command: '799', name: 'Uranus', symbol: '♅', longitude: (260 + offset) % 360 },
    { command: '899', name: 'Neptune', symbol: '♆', longitude: (295 + offset) % 360 },
    { command: '999', name: 'Pluto', symbol: '♇', longitude: (340 + offset) % 360 },
  ]
  const helioPlanets = [
    { command: '399', name: 'Earth', symbol: '⊕', longitude: (190 + offset) % 360 },
    ...geoPlanets.slice(2),
  ]
  const glyphList = [...uniqueByCommand.values()]
  return {
    geo: { majorPlacements: geoPlanets, glyphPlacementsList: glyphList },
    helio: { majorPlacements: helioPlanets, glyphPlacementsList: glyphList },
  }
}

test('historical cohort and null controls have valid ISO timestamps and unique IDs', () => {
  const all = [...HISTORICAL_COHORT, ...NULL_CONTROL_COHORT]
  const ids = new Set(all.map((s) => s.id))
  assert.equal(ids.size, all.length)
  assert.ok(HISTORICAL_COHORT.length >= 10)
  assert.ok(NULL_CONTROL_COHORT.length >= 6)
  all.forEach((s) => {
    assert.ok(Number.isFinite(new Date(s.timestamp).getTime()), `Invalid timestamp for ${s.id}`)
    assert.ok(Number.isFinite(s.latitude) && Math.abs(s.latitude) <= 90)
    assert.ok(Number.isFinite(s.longitude) && Math.abs(s.longitude) <= 180)
  })
})

test('auditLatticeChords separates planet-anchored chords from asteroid-only chords', () => {
  const points = [
    { id: 'planet:10', kind: 'planet', label: 'Sun', longitude: 0 },
    { id: 'glyph:1;', kind: 'glyph', label: 'Ceres', longitude: 72.02 },
    { id: 'glyph:2;', kind: 'glyph', label: 'Pallas', longitude: 10 },
    { id: 'glyph:3;', kind: 'glyph', label: 'Juno', longitude: 118.01 },
  ]
  const audit = auditLatticeChords(points)
  assert.equal(audit.latticeTotal, 2)
  assert.equal(audit.planetAnchoredCount, 1)
  assert.equal(audit.asteroidOnlyCount, 1)
  assert.equal(audit.asteroidOnlyRatio, 0.5)
  assert.equal(audit.ultraTightTotal, 2)
  assert.equal(audit.ultraTightPlanetAnchored, 1)
  assert.equal(audit.topPlanetChords[0].aspect, 'Gift')
})

test('computeMultiLayerLineages aggregates courts, angles, gates, and cluster weights', () => {
  const seatLyra = glyphs.find((g) => g.groupIndex === 1)
  const seatSirius = glyphs.find((g) => g.groupIndex === 5)
  const ranked = computeMultiLayerLineages({
    populatedCourtsList: [
      {
        body: { command: '10', name: 'Sun' },
        contacts: [{ glyph: seatLyra, tier: 'exact', orb: 0.2 }],
      },
    ],
    angles: [{ confidence: 'exact', contacts: [{ glyph: seatLyra, tier: 'working', orb: 1.5 }] }],
    populatedNodes: [],
    gatesOcc: [{ silent: false, lineage: 'Sirius', contacts: [{ tier: 'whisper', orb: 2.5 }] }],
    cluster: { seats: [seatLyra.number, seatSirius.number] },
    glyphByNumber,
  })
  assert.equal(ranked[0].lineage, 'Lyra')
  assert.ok(ranked[0].score > ranked[1].score)
})

test('evaluateSubject and summarizeBacktest produce full metrics, invariants, blind cards, and markdown', () => {
  const histSubject = HISTORICAL_COHORT[0]
  const ctrlSubject = NULL_CONTROL_COHORT[0]
  const histSky = syntheticSky(0)
  const ctrlSky = syntheticSky(17)

  const histResult = evaluateSubject({
    subject: histSubject,
    geo: histSky.geo,
    helio: histSky.helio,
    glyphs,
  })
  const ctrlResult = evaluateSubject({
    subject: ctrlSubject,
    geo: ctrlSky.geo,
    helio: ctrlSky.helio,
    glyphs,
  })

  assert.equal(histResult.geocentric.frame, 'geocentric')
  assert.equal(histResult.heliocentric.frame, 'heliocentric')
  assert.ok(histResult.geocentric.angles)
  assert.equal(histResult.heliocentric.angles, null)
  assert.ok(histResult.geocentric.selfSeat, 'Chopin should report namesake self-seat 3784')
  assert.ok(Array.isArray(histResult.crossFrameInvariants))

  const summary = summarizeBacktest([histResult, ctrlResult])
  assert.equal(summary.counts.historical, 1)
  assert.equal(summary.counts.controls, 1)
  assert.equal(summary.blindCards.length, 1)
  assert.equal(summary.blindCards[0].code, 'SUBJECT-01')

  const md = formatMarkdownReport(summary)
  assert.match(md, /Historical Backtest & Calibration Report/)
  assert.match(md, /Frédéric Chopin/)
})

test('evaluateFrame works cleanly without coordinates (no angles)', () => {
  const sky = syntheticSky(5)
  const frame = evaluateFrame({
    subject: { id: 'no-coords', name: 'No Coords', timestamp: '1850-01-01T12:00:00.000Z' },
    frame: 'geocentric',
    majorPlacements: sky.geo.majorPlacements,
    glyphPlacementsList: sky.geo.glyphPlacementsList,
    glyphs,
  })
  assert.equal(frame.angles, null)
  assert.ok(frame.metrics.occupiedGates + frame.metrics.silentGates === 10)
})

test('buildDeepSynthesis prioritizes planet-anchored lattice chords, prominence courts, cazimi, and cross-frame invariants', async () => {
  const { buildDeepSynthesis } = await import('../src/deep-synthesis.js')
  const sophia = glyphs.find((g) => g.name === 'Sophia')
  const chopin = glyphs.find((g) => g.name === 'Chopin')
  const euterpe = glyphs.find((g) => g.name === 'Euterpe')
  const skyPlacements = new Map([
    [
      sophia.number,
      {
        command: sophia.catalogueId.horizonsCommand,
        seat: sophia.number,
        name: sophia.name,
        longitude: 10.05,
      },
    ],
    [
      chopin.number,
      {
        command: chopin.catalogueId.horizonsCommand,
        seat: chopin.number,
        name: chopin.name,
        longitude: 118.12,
      },
    ],
    [
      euterpe.number,
      {
        command: euterpe.catalogueId.horizonsCommand,
        seat: euterpe.number,
        name: euterpe.name,
        longitude: 200.4,
      },
    ],
  ])
  const majorPlacements = [
    { command: '10', name: 'Sun', symbol: '☉', longitude: 10.0 },
    { command: '301', name: 'Moon', symbol: '☽', longitude: 50.0 },
    { command: '999', name: 'Pluto', symbol: '♇', longitude: 200.0 },
  ]
  const readingData = {
    populatedCourts: [
      // Moon has a loose whisper contact; Sun has a Cazimi exact contact; Pluto has an exact contact
      {
        body: majorPlacements[1],
        planet: majorPlacements[1],
        contacts: [{ glyph: chopin, orb: 2.5, tier: 'whisper' }],
      },
      {
        body: majorPlacements[0],
        planet: majorPlacements[0],
        contacts: [{ glyph: sophia, orb: 0.05, tier: 'exact' }],
      },
      {
        body: majorPlacements[2],
        planet: majorPlacements[2],
        contacts: [{ glyph: euterpe, orb: 0.4, tier: 'exact' }],
      },
    ],
    // Deliberately pass ONLY an asteroid-only Vow in chordFamilies to verify direct planet-anchored discovery beats it
    chordFamilies: new Map([
      [
        'Vow',
        [
          {
            first: { kind: 'glyph', label: 'Sophia' },
            second: { kind: 'glyph', label: 'Chopin' },
            aspect: 'Vow',
            angle: 108,
            orb: 0.01,
            tier: 'lattice',
          },
        ],
      ],
    ]),
    braid: [{ lineage: 'Lyra' }, { lineage: 'Vega' }],
  }
  const companionPopulatedCourts = [
    {
      body: majorPlacements[2],
      planet: majorPlacements[2],
      contacts: [{ glyph: euterpe, orb: 0.55, tier: 'exact' }],
    },
  ]

  const deep = buildDeepSynthesis({
    readingData,
    glyphs,
    majorPlacements,
    skyPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts,
  })

  // 1. Sun Cazimi court outranks Moon whisper court
  assert.equal(deep.synthesizedCourts[0].planetName, 'Sun')
  assert.equal(deep.synthesizedCourts[0].hasCazimi, true)
  assert.equal(deep.tightConjunctions[0].cazimi, true)
  assert.match(deep.tightConjunctions[0].title, /Cazimi/)

  // 2. Planet-anchored Sun × Chopin (108.12° -> 0.12° Vow) beats asteroid-only Sophia × Chopin (0.01°)
  assert.equal(deep.calibration.seedVowPlanetAnchored, true)
  assert.equal(deep.topVow.planetAnchored, true)
  assert.match(deep.topVow.pairTitle, /Sun/)
  assert.match(deep.topVow.pairTitle, /Chopin/)

  // 3. Cross-frame invariant (Euterpe ☌ Pluto) is surfaced and woven into dualMirrorBridge
  assert.equal(deep.crossFrameInvariants.length, 1)
  assert.equal(deep.crossFrameInvariants[0].glyphName, 'Euterpe')
  assert.equal(deep.crossFrameInvariants[0].planetName, 'Pluto')
  assert.match(deep.dualMirrorBridge, /Euterpe ☌ Pluto/)
})

test('turning-point transit cohort and matched controls are balanced and evaluate cleanly', async () => {
  const {
    HISTORICAL_TURNING_POINTS,
    WITHIN_LIFE_CONTROLS,
    PRE_REGISTERED_TURNING_POINTS,
    ARCHIVE_TURNING_POINT_ADDITIONS,
    ALL_TURNING_POINTS,
    ALL_WITHIN_LIFE_CONTROLS,
    evaluateTransitEvent,
    summarizeTransitBacktest,
    formatTransitMarkdownReport,
  } = await import('../src/transit-backtest.js')
  const { ALL_HISTORICAL_COHORTS } = await import('../src/backtest-cohort.js')

  assert.equal(HISTORICAL_TURNING_POINTS.length, 20)
  assert.equal(WITHIN_LIFE_CONTROLS.length, 20)
  assert.equal(PRE_REGISTERED_TURNING_POINTS.length, 54)
  assert.equal(ALL_WITHIN_LIFE_CONTROLS.length, 54)
  assert.equal(ARCHIVE_TURNING_POINT_ADDITIONS.length, 2)
  assert.equal(ALL_TURNING_POINTS.length, 56)

  const allSubjectIds = new Set(ALL_HISTORICAL_COHORTS.map((s) => s.id))
  const preRegTpBySubject = new Map()
  const allTpBySubject = new Map()
  const ctrlBySubject = new Map()
  ALL_TURNING_POINTS.forEach((ev) => {
    assert.ok(allSubjectIds.has(ev.subjectId), `Unknown subjectId ${ev.subjectId}`)
    assert.ok(Number.isFinite(new Date(ev.timestamp).getTime()), `Invalid timestamp for ${ev.id}`)
    allTpBySubject.set(ev.subjectId, (allTpBySubject.get(ev.subjectId) || 0) + 1)
  })
  PRE_REGISTERED_TURNING_POINTS.forEach((ev) => {
    preRegTpBySubject.set(ev.subjectId, (preRegTpBySubject.get(ev.subjectId) || 0) + 1)
  })
  ALL_WITHIN_LIFE_CONTROLS.forEach((ev) => {
    assert.ok(allSubjectIds.has(ev.subjectId), `Unknown subjectId ${ev.subjectId}`)
    assert.ok(Number.isFinite(new Date(ev.timestamp).getTime()), `Invalid timestamp for ${ev.id}`)
    ctrlBySubject.set(ev.subjectId, (ctrlBySubject.get(ev.subjectId) || 0) + 1)
  })
  assert.equal(
    allTpBySubject.size,
    ALL_HISTORICAL_COHORTS.length,
    'Every archived figure must have >=1 turning point',
  )
  assert.equal(
    preRegTpBySubject.size,
    40,
    'Pre-registered 54-vs-54 timing cohort must remain 40 subjects',
  )
  for (const [id, count] of preRegTpBySubject.entries()) {
    assert.equal(ctrlBySubject.get(id), count, `Control count mismatch for ${id}`)
  }

  const validSubjectIds = new Set(HISTORICAL_COHORT.map((s) => s.id))
  ;[...HISTORICAL_TURNING_POINTS, ...WITHIN_LIFE_CONTROLS].forEach((ev) => {
    assert.ok(validSubjectIds.has(ev.subjectId), `Unknown subjectId ${ev.subjectId}`)
    assert.ok(Number.isFinite(new Date(ev.timestamp).getTime()), `Invalid timestamp for ${ev.id}`)
  })

  const natalSky = syntheticSky(0)
  const liveSky = syntheticSky(108)
  const tpRec = evaluateTransitEvent({
    event: HISTORICAL_TURNING_POINTS[0],
    subject: HISTORICAL_COHORT[0],
    natalGeo: natalSky.geo,
    natalHelio: natalSky.helio,
    liveGeo: liveSky.geo.majorPlacements,
    liveHelio: liveSky.helio.majorPlacements,
    glyphs,
  })
  const ctrlRec = evaluateTransitEvent({
    event: WITHIN_LIFE_CONTROLS[0],
    subject: HISTORICAL_COHORT[0],
    natalGeo: natalSky.geo,
    natalHelio: natalSky.helio,
    liveGeo: natalSky.geo.majorPlacements,
    liveHelio: natalSky.helio.majorPlacements,
    glyphs,
  })

  assert.equal(tpRec.geocentric.frame, 'geocentric')
  assert.equal(tpRec.heliocentric.frame, 'heliocentric')
  const summary = summarizeTransitBacktest([tpRec, ctrlRec])
  assert.equal(summary.counts.turningPoints, 1)
  assert.equal(summary.counts.controls, 1)
  const md = formatTransitMarkdownReport(summary)
  assert.match(md, /Turning-Point Transit Backtest Report/)
})

test('historical-skies archive resolves all 41 figures with exact geo/helio + companion frames and matches timestamps', async () => {
  const { ALL_HISTORICAL_COHORTS } = await import('../src/backtest-cohort.js')
  const { HISTORICAL_SKIES, findHistoricalById, findHistoricalByTimestamp, resolveHistoricalSky } =
    await import('../src/historical-skies.js')
  const { buildDeepSynthesis } = await import('../src/deep-synthesis.js')
  const { planetaryCourts, populatedCourts } = await import('../src/reading.js')
  const { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } = await import('../src/chart.js')

  assert.equal(Object.keys(HISTORICAL_SKIES).length, ALL_HISTORICAL_COHORTS.length)
  assert.equal(ALL_HISTORICAL_COHORTS.length, 41)

  for (const subject of ALL_HISTORICAL_COHORTS) {
    assert.equal(findHistoricalById(subject.id)?.id, subject.id)
    assert.equal(findHistoricalByTimestamp(subject.timestamp)?.id, subject.id)
    // Minute-truncated UTC timestamp (as round-tripped by CastingForm) must also match
    assert.equal(
      findHistoricalByTimestamp(`${subject.timestamp.slice(0, 16)}:00.000Z`)?.id,
      subject.id,
    )

    const geo = resolveHistoricalSky(subject.id, glyphs, 'geocentric')
    assert.ok(geo, `Missing geo archive for ${subject.id}`)
    assert.equal(geo.majorPlacements.length, 10, `Expected all 10 Geo planets for ${subject.id}`)
    assert.equal(geo.companionPerspective, 'heliocentric')
    assert.equal(
      geo.companionMajorPlacements.length,
      9,
      `Expected all 9 Helio planets for ${subject.id}`,
    )
    assert.ok(geo.glyphPlacements.size >= 96, `Expected >=96 measured seats for ${subject.id}`)
    assert.equal(geo.companionGlyphPlacements.size, geo.glyphPlacements.size)

    const helio = resolveHistoricalSky(subject.id, glyphs, 'heliocentric')
    assert.ok(helio, `Missing helio archive for ${subject.id}`)
    assert.equal(helio.majorPlacements.length, 9)
    assert.ok(helio.majorPlacements.some((p) => p.command === '399' && p.name === 'Earth'))
    assert.equal(helio.companionPerspective, 'geocentric')
    assert.equal(helio.companionMajorPlacements.length, 10)
  }

  assert.equal(findHistoricalByTimestamp('2000-01-01T12:00:00.000Z'), null)
  assert.equal(resolveHistoricalSky('nonexistent', glyphs, 'geocentric'), null)

  // End-to-end smoke check 1: Van Gogh Geo surfaces #1 Sun court with Sophia + Chopin Cazimi
  const vg = resolveHistoricalSky('vangogh', glyphs, 'geocentric')
  const vgGeoCourts = populatedCourts(
    planetaryCourts(glyphs, vg.glyphPlacements, vg.majorPlacements, MAJOR_BODIES),
  )
  const vgHelioCourts = populatedCourts(
    planetaryCourts(
      glyphs,
      vg.companionGlyphPlacements,
      vg.companionMajorPlacements,
      HELIOCENTRIC_MAJOR_BODIES,
    ),
  )
  const vgDeep = buildDeepSynthesis({
    readingData: {
      populatedCourts: vgGeoCourts,
      populatedNodes: [],
      gatesOcc: [],
      silent: [],
      angles: [],
    },
    glyphs,
    majorPlacements: vg.majorPlacements,
    skyPlacements: vg.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: vgHelioCourts,
  })
  assert.equal(vgDeep.synthesizedCourts[0]?.planetName, 'Sun')
  assert.equal(vgDeep.synthesizedCourts[0]?.hasCazimi, true)
  assert.ok(
    vgDeep.synthesizedCourts[0].courtiers.some((c) => c.name === 'Sophia' && c.cazimi),
    'Van Gogh Sophia ☌ Sun Cazimi must be detected',
  )
  assert.ok(
    vgDeep.synthesizedCourts[0].courtiers.some((c) => c.name === 'Chopin' && c.cazimi),
    'Van Gogh Chopin ☌ Sun Cazimi must be detected',
  )

  // End-to-end smoke check 2: Chopin Geo + companion Helio surfaces live Cross-Frame Invariants
  const chopin = resolveHistoricalSky('chopin', glyphs, 'geocentric')
  const chGeoCourts = populatedCourts(
    planetaryCourts(glyphs, chopin.glyphPlacements, chopin.majorPlacements, MAJOR_BODIES),
  )
  const chHelioCourts = populatedCourts(
    planetaryCourts(
      glyphs,
      chopin.companionGlyphPlacements,
      chopin.companionMajorPlacements,
      HELIOCENTRIC_MAJOR_BODIES,
    ),
  )
  const chDeep = buildDeepSynthesis({
    readingData: {
      populatedCourts: chGeoCourts,
      populatedNodes: [],
      gatesOcc: [],
      silent: [],
      angles: [],
    },
    glyphs,
    majorPlacements: chopin.majorPlacements,
    skyPlacements: chopin.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: chHelioCourts,
  })
  assert.ok(
    chDeep.crossFrameInvariants.length >= 4,
    'Chopin should surface multiple live cross-frame invariants',
  )
  assert.ok(
    chDeep.crossFrameInvariants.some((i) => i.glyphName === 'Euterpe' && i.planetName === 'Pluto'),
  )

  // End-to-end smoke check 3: Batch 2 David Bowie surfaces #1 Sun court with Helena Cazimi + Logos ☌ Uranus invariant
  const bowie = resolveHistoricalSky('bowie', glyphs, 'geocentric')
  const bwGeoCourts = populatedCourts(
    planetaryCourts(glyphs, bowie.glyphPlacements, bowie.majorPlacements, MAJOR_BODIES),
  )
  const bwHelioCourts = populatedCourts(
    planetaryCourts(
      glyphs,
      bowie.companionGlyphPlacements,
      bowie.companionMajorPlacements,
      HELIOCENTRIC_MAJOR_BODIES,
    ),
  )
  const bwDeep = buildDeepSynthesis({
    readingData: {
      populatedCourts: bwGeoCourts,
      populatedNodes: [],
      gatesOcc: [],
      silent: [],
      angles: [],
    },
    glyphs,
    majorPlacements: bowie.majorPlacements,
    skyPlacements: bowie.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: bwHelioCourts,
  })
  assert.equal(bwDeep.synthesizedCourts[0]?.planetName, 'Sun')
  assert.ok(bwDeep.synthesizedCourts[0].courtiers.some((c) => c.name === 'Helena' && c.cazimi))
  assert.ok(
    bwDeep.crossFrameInvariants.some((i) => i.glyphName === 'Logos' && i.planetName === 'Uranus'),
  )

  // End-to-end smoke check 4: Batch 3 John Lennon surfaces Quaoar ☌ Neptune cross-frame invariant
  const lennon = resolveHistoricalSky('lennon', glyphs, 'geocentric')
  const jlGeoCourts = populatedCourts(
    planetaryCourts(glyphs, lennon.glyphPlacements, lennon.majorPlacements, MAJOR_BODIES),
  )
  const jlHelioCourts = populatedCourts(
    planetaryCourts(
      glyphs,
      lennon.companionGlyphPlacements,
      lennon.companionMajorPlacements,
      HELIOCENTRIC_MAJOR_BODIES,
    ),
  )
  const jlDeep = buildDeepSynthesis({
    readingData: {
      populatedCourts: jlGeoCourts,
      populatedNodes: [],
      gatesOcc: [],
      silent: [],
      angles: [],
    },
    glyphs,
    majorPlacements: lennon.majorPlacements,
    skyPlacements: lennon.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: jlHelioCourts,
  })
  assert.ok(
    jlDeep.crossFrameInvariants.some((i) => i.glyphName === 'Quaoar' && i.planetName === 'Neptune'),
  )

  // End-to-end smoke check 5: Curated archive addition Frank Herbert surfaces Quaoar ☌ Moon,
  // Osiris + Polyhymnia ☌ Sun, and Ixion ☌ Saturn cross-frame invariant
  const herbert = resolveHistoricalSky('herbert', glyphs, 'geocentric')
  const fhGeoCourts = populatedCourts(
    planetaryCourts(glyphs, herbert.glyphPlacements, herbert.majorPlacements, MAJOR_BODIES),
  )
  const fhHelioCourts = populatedCourts(
    planetaryCourts(
      glyphs,
      herbert.companionGlyphPlacements,
      herbert.companionMajorPlacements,
      HELIOCENTRIC_MAJOR_BODIES,
    ),
  )
  const fhDeep = buildDeepSynthesis({
    readingData: {
      populatedCourts: fhGeoCourts,
      populatedNodes: [],
      gatesOcc: [],
      silent: [],
      angles: [],
    },
    glyphs,
    majorPlacements: herbert.majorPlacements,
    skyPlacements: herbert.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: fhHelioCourts,
  })
  const fhSun = fhDeep.synthesizedCourts.find((c) => c.planetName === 'Sun')
  const fhMoon = fhDeep.synthesizedCourts.find((c) => c.planetName === 'Moon')
  assert.ok(
    fhSun?.courtiers.some((c) => c.name === 'Osiris'),
    'Frank Herbert Sun court must include Osiris',
  )
  assert.ok(
    fhSun?.courtiers.some((c) => c.name === 'Polyhymnia'),
    'Frank Herbert Sun court must include Polyhymnia',
  )
  assert.ok(
    fhMoon?.courtiers.some((c) => c.name === 'Quaoar' && c.orb < 0.3),
    'Frank Herbert Moon court must include exact Quaoar (<0.3°)',
  )
  assert.ok(
    fhDeep.crossFrameInvariants.some((i) => i.glyphName === 'Ixion' && i.planetName === 'Saturn'),
    'Frank Herbert must surface Ixion ☌ Saturn cross-frame invariant',
  )
})

test('Batch 2, Batch 3, and curated additions have valid unique subjects, 100% AA/A in Batch 3, and silence angles when unknown', async () => {
  const {
    HISTORICAL_COHORT_BATCH_2,
    HISTORICAL_COHORT_BATCH_3,
    CURATED_ARCHIVE_ADDITIONS,
    ALL_HISTORICAL_COHORTS,
  } = await import('../src/backtest-cohort.js')
  assert.equal(HISTORICAL_COHORT_BATCH_2.length, 10)
  assert.equal(HISTORICAL_COHORT_BATCH_3.length, 20)
  assert.equal(CURATED_ARCHIVE_ADDITIONS.length, 1)
  assert.equal(
    ALL_HISTORICAL_COHORTS.length,
    HISTORICAL_COHORT.length +
      HISTORICAL_COHORT_BATCH_2.length +
      HISTORICAL_COHORT_BATCH_3.length +
      CURATED_ARCHIVE_ADDITIONS.length,
  )
  assert.ok(
    HISTORICAL_COHORT_BATCH_3.every((s) => s.roddenRating === 'AA' || s.roddenRating === 'A'),
    'Batch 3 subjects must all be Rodden AA or A',
  )
  const ids = new Set(ALL_HISTORICAL_COHORTS.map((s) => s.id))
  assert.equal(ids.size, ALL_HISTORICAL_COHORTS.length)

  const sky = syntheticSky(11)
  const nightingale = HISTORICAL_COHORT_BATCH_2.find((s) => s.id === 'nightingale')
  assert.equal(nightingale.angleConfidence, 'unknown')
  const frame = evaluateFrame({
    subject: nightingale,
    frame: 'geocentric',
    majorPlacements: sky.geo.majorPlacements,
    glyphPlacementsList: sky.geo.glyphPlacementsList,
    glyphs,
  })
  assert.equal(frame.angles, null)
})

test('PR #92 review regressions: uncapped exactConjunctions, strictly redacted blindCards, and incomplete ephemeris exclusion', () => {
  // 1. Ten distinct glyphs within 1° of Sun must report >=10 exactConjunctions (not capped at 6)
  const tenDistinctGlyphs = []
  const seenCmd = new Set()
  for (const g of glyphs) {
    if (!g.catalogueId) continue
    const cmd = g.catalogueId.horizonsCommand
    if (seenCmd.has(cmd)) continue
    seenCmd.add(cmd)
    tenDistinctGlyphs.push({
      command: cmd,
      name: g.name,
      longitude: 100 + tenDistinctGlyphs.length * 0.05,
      latitude: 0,
    })
    if (tenDistinctGlyphs.length === 10) break
  }
  const denseFrame = evaluateFrame({
    subject: { id: 'dense', name: 'Dense Synthetic', timestamp: '1850-01-01T12:00:00.000Z' },
    frame: 'geocentric',
    majorPlacements: [{ command: '10', name: 'Sun', symbol: '☉', longitude: 100.2 }],
    glyphPlacementsList: tenDistinctGlyphs,
    glyphs,
  })
  assert.equal(denseFrame.metrics.exactConjunctions, 10)
  assert.ok(denseFrame.tightConjunctions.length <= 6, 'Presentation list remains concisely capped')

  // 2 & 3. Redacted blindCards + separate blindAnswerKey + incomplete subject excluded from aggregates
  const skyA = syntheticSky(0)
  const skyB = syntheticSky(19)
  const completeRec = evaluateSubject({
    subject: HISTORICAL_COHORT[0],
    geo: { ...skyA.geo, failures: [] },
    helio: { ...skyA.helio, failures: [] },
    glyphs,
  })
  const incompleteRec = evaluateSubject({
    subject: HISTORICAL_COHORT[1],
    geo: {
      majorPlacements: [],
      glyphPlacementsList: [],
      failures: [{ command: '10', name: 'Sun', error: 'HTTP 503' }],
    },
    helio: { ...skyB.helio, failures: [] },
    glyphs,
  })
  const ctrlRec = evaluateSubject({
    subject: NULL_CONTROL_COHORT[0],
    geo: { ...skyB.geo, failures: [] },
    helio: { ...skyB.helio, failures: [] },
    glyphs,
  })

  assert.equal(completeRec.ephemeris.complete, true)
  assert.equal(incompleteRec.ephemeris.complete, false)
  assert.equal(incompleteRec.ephemeris.failureCount, 1)

  const summary = summarizeBacktest([completeRec, incompleteRec, ctrlRec])
  assert.equal(summary.counts.total, 3)
  assert.equal(summary.counts.complete, 2)
  assert.equal(summary.counts.incomplete, 1)
  assert.equal(
    summary.counts.historical,
    1,
    'Incomplete historical subject must be excluded from cohort aggregates',
  )
  assert.equal(summary.counts.historicalExcluded, 1)
  assert.equal(summary.incompleteSubjects.length, 1)
  assert.equal(summary.incompleteSubjects[0].id, HISTORICAL_COHORT[1].id)

  // Blind cards contain zero identifying keys; answer key carries identity mapping separately
  assert.equal(summary.blindCards.length, 1)
  const card = summary.blindCards[0]
  assert.equal(card.code, 'SUBJECT-01')
  assert.equal('actualId' in card, false)
  assert.equal('actualName' in card, false)
  assert.equal('actualDomain' in card, false)
  assert.equal('name' in card, false)
  assert.equal(summary.blindAnswerKey.length, 1)
  assert.equal(summary.blindAnswerKey[0].code, 'SUBJECT-01')
  assert.equal(summary.blindAnswerKey[0].id, HISTORICAL_COHORT[0].id)
})
