import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCodex } from '../src/codex.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from '../src/chart.js'
import { planetaryCourts, populatedCourts, angleContacts, strongestChords } from '../src/reading.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import {
  PLANET_DOMAINS,
  GLYPH_LEXICON,
  LINEAGE_COMPANION_CANON,
  LATTICE_FAMILY_META,
  getArchetypeProfile,
  buildDeepSynthesis,
  mergeStage2Synthesis,
} from '../src/deep-synthesis.js'

const codexMarkdown = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMarkdown)

test('getArchetypeProfile resolves lexicon glyphs, planet domains, and unknown fallback glyphs', () => {
  const mnemosyne = glyphs.find(g => g.name === 'Mnemosyne')
  const glyphProf = getArchetypeProfile('Mnemosyne', mnemosyne)
  assert.equal(glyphProf.isPlanet, false)
  assert.equal(glyphProf.cat, '57')
  assert.ok(glyphProf.epithet.length > 0)
  assert.equal(glyphProf.office, mnemosyne.function)

  const planetProf = getArchetypeProfile('Saturn')
  assert.equal(planetProf.isPlanet, true)
  assert.equal(planetProf.cat, 'Planet')
  assert.match(planetProf.epithet, /Lord of Time/)

  const fallbackProf = getArchetypeProfile('UnknownStar', {
    catalogueId: { number: '9999' },
    function: 'Hold the horizon; watch the tide',
    craft: 'Horizon Watcher',
    mirror: 'I watch the tide.',
  })
  assert.equal(fallbackProf.isPlanet, false)
  assert.equal(fallbackProf.cat, '9999')
  assert.equal(fallbackProf.epithet, 'Horizon Watcher')
  assert.equal(fallbackProf.mirror, 'I watch the tide.')

  assert.ok(Object.keys(PLANET_DOMAINS).length >= 15)
  assert.ok(Object.keys(GLYPH_LEXICON).length >= 90)
  assert.equal(Object.keys(LINEAGE_COMPANION_CANON).length, 12)
  assert.equal(Object.keys(LATTICE_FAMILY_META).length, 5)
})

test('buildDeepSynthesis returns null when readingData or skyPlacements are missing', () => {
  assert.equal(buildDeepSynthesis({ readingData: null, skyPlacements: new Map() }), null)
  assert.equal(buildDeepSynthesis({ readingData: {}, skyPlacements: new Map() }), null)
})

test('buildDeepSynthesis builds Stage-1 courts, lattice families, conjunctions, and dual-mirror bridge', () => {
  const geoSky = computeInstantSky({
    glyphs,
    instant: '2026-09-28T04:31:00.000Z',
    perspective: 'geocentric',
  })
  const helioSky = computeInstantSky({
    glyphs,
    instant: '2026-09-29T07:24:00.000Z',
    perspective: 'heliocentric',
  })

  const geoCourts = planetaryCourts(glyphs, geoSky.glyphPlacements, geoSky.majorPlacements, MAJOR_BODIES)
  const helioCourts = planetaryCourts(glyphs, helioSky.glyphPlacements, helioSky.majorPlacements, HELIOCENTRIC_MAJOR_BODIES)
  const geoChordPoints = [
    ...geoSky.majorPlacements.map(p => ({ id: p.command, label: p.name, kind: 'planet', longitude: p.longitude })),
    ...[...geoSky.glyphPlacements.values()].slice(0, 30).map(p => ({ id: `g:${p.seat}`, label: p.name, kind: 'glyph', longitude: p.longitude })),
  ]

  const geoReading = {
    courts: geoCourts,
    populatedCourts: populatedCourts(geoCourts),
    angles: angleContacts(glyphs, geoSky.glyphPlacements, {
      ascendant: 12.5,
      midheaven: 282.25,
      descendant: 192.5,
      imumCoeli: 102.25,
    }),
    chordFamilies: strongestChords(geoChordPoints, 5),
    braid: [{ lineage: 'Sirius' }],
  }
  const helioReading = {
    courts: helioCourts,
    populatedCourts: populatedCourts(helioCourts),
  }

  const stage1 = buildDeepSynthesis({
    readingData: geoReading,
    glyphs,
    majorPlacements: geoSky.majorPlacements,
    skyPlacements: geoSky.glyphPlacements,
    perspective: 'geocentric',
    companionPopulatedCourts: helioReading.populatedCourts,
  })

  assert.equal(stage1.stage, 1)
  assert.match(stage1.engineLabel, /Stage 1/)
  assert.ok(stage1.synthesizedCourts.length > 0)
  assert.equal(stage1.companionFrameLabel, 'Solar Soul Root (Heliocentric)')
  assert.ok(stage1.dualMirrorBridge.length > 20)
  assert.equal(stage1.followUpThreads.length, 3)
  assert.ok(stage1.richFinalSentence.length > 10)
  assert.ok(stage1.starlineSeedVow.length > 10)

  // Synthetic reading covering bespoke court titles, angles, tight + working conjunctions, and all 5 lattice families
  const leoGlyph = glyphs.find(g => g.name === 'Leonardo')
  const hygieaGlyph = glyphs.find(g => g.name === 'Hygiea')
  const persephoneGlyph = glyphs.find(g => g.name === 'Persephone')
  const poesiaGlyph = glyphs.find(g => g.name === 'Poësia')
  const mnemosyneGlyph = glyphs.find(g => g.name === 'Mnemosyne')

  const syntheticReading = {
    populatedCourts: [
      {
        body: { name: 'Venus', symbol: '♀' },
        contacts: [
          { glyph: leoGlyph, orb: 0.4, tier: 'exact' },
          { glyph: leoGlyph, orb: 0.4, tier: 'exact' }, // duplicate seam should be deduplicated
        ],
      },
      {
        body: { name: 'Mars', symbol: '♂' },
        contacts: [
          { glyph: hygieaGlyph, orb: 1.4, tier: 'wide' },
          { glyph: poesiaGlyph, orb: 1.9, tier: 'wide' },
        ],
      },
      {
        body: { name: 'Jupiter', symbol: '♃' },
        contacts: [
          { glyph: persephoneGlyph, orb: 0.2, tier: 'exact' },
        ],
      },
    ],
    angles: [
      {
        label: 'Ascendant',
        contacts: [{ glyph: mnemosyneGlyph, orb: 0.5, tier: 'exact' }],
      },
    ],
    chordFamilies: new Map([
      ['Vow', [{ first: { label: 'Poësia' }, second: { label: 'Mnemosyne' }, orb: 0.08, tier: 'exact' }]],
      ['Mirror', [{ first: { label: 'Leonardo' }, second: { label: 'Persephone' }, orb: 0.11, tier: 'exact' }]],
      ['Step', [{ first: { label: 'Hygiea' }, second: { label: 'Mars' }, orb: 0.15, tier: 'exact' }]],
      ['Spiral', [{ first: { label: 'Venus' }, second: { label: 'Poësia' }, orb: 0.18, tier: 'exact' }]],
      ['Gift', [{ first: { label: 'Jupiter' }, second: { label: 'Mnemosyne' }, orb: 0.22, tier: 'exact' }]],
    ]),
    braid: [{ lineage: 'Sirius' }, { lineage: 'Lyra' }],
  }

  const synthStage1 = buildDeepSynthesis({
    readingData: syntheticReading,
    glyphs,
    skyPlacements: geoSky.glyphPlacements,
    perspective: 'geocentric',
  })

  const venusCourt = synthStage1.synthesizedCourts.find(c => c.planetName === 'Venus')
  const marsCourt = synthStage1.synthesizedCourts.find(c => c.planetName === 'Mars')
  const jupiterCourt = synthStage1.synthesizedCourts.find(c => c.planetName === 'Jupiter')
  assert.equal(venusCourt.focusTitle, 'Intellectualized Devotion & Sacred Aesthetics')
  assert.equal(venusCourt.courtiers.length, 1)
  assert.equal(marsCourt.focusTitle, 'The Sacred Warrior & Somatic Philosopher')
  assert.equal(jupiterCourt.focusTitle, 'Sovereignty Through the Underworld')
  // Calibrated synthesis sorts courts by prominenceScore descending, then tightestOrb ascending
  assert.equal(synthStage1.synthesizedCourts[0].planetName, 'Jupiter')
  assert.equal(synthStage1.eclipticLattice.length, 5)
  assert.ok(synthStage1.tightConjunctions.length >= 2)
  assert.ok(synthStage1.workingConjunctions.length >= 2)
})

test('regression: mergeStage2Synthesis preserves Stage-1 Sun court and unmatched conjunctions on partial AI payload', () => {
  const stage1 = {
    stage: 1,
    engineLabel: 'Stage 1 · Deterministic Codex Seed',
    richFinalSentence: 'Stage 1 sentence.',
    alchemicalCrucible: null,
    starlineSeedVow: 'Stage 1 vow.',
    dualMirrorBridge: 'Stage 1 bridge.',
    synthesizedCourts: [
      {
        planetName: 'Sun',
        focusTitle: 'Solar Sovereignty: Primordial Source-Memory',
        narrative: 'Stage 1 Sun narrative.',
        courtiers: [],
      },
      {
        planetName: 'Mars',
        focusTitle: 'The Sacred Warrior & Somatic Philosopher',
        narrative: 'Stage 1 Mars narrative.',
        courtiers: [],
      },
    ],
    eclipticLattice: [
      {
        family: 'Vow',
        aspects: [
          {
            pairTitle: 'Poësia × Mnemosyne',
            headline: 'Stage 1 headline',
            bodyText: 'Stage 1 body',
          },
        ],
      },
    ],
    tightConjunctions: [
      {
        glyphName: 'Mnemosyne',
        title: 'Mnemosyne (57) conjunct Sun (0.20° Orb)',
        prose: 'Stage 1 Mnemosyne prose.',
      },
      {
        glyphName: 'Hygiea',
        title: 'Hygiea (10) conjunct Mars (0.40° Orb)',
        prose: 'Stage 1 Hygiea prose.',
      },
    ],
    workingConjunctions: [
      {
        glyphName: 'Hypatia',
        title: 'Hypatia (238) conjunct Sun (1.30° Orb)',
        prose: 'Stage 1 Hypatia prose.',
      },
      {
        glyphName: 'Poësia',
        title: 'Poësia (946) conjunct Mars (1.80° Orb)',
        prose: 'Stage 1 Poesia prose.',
      },
    ],
    followUpThreads: [
      { id: 'thread-1', label: 'Thread 1', promptQuestion: 'Q1?', transmission: 'T1' },
    ],
  }

  // Null/invalid response returns stage1 unchanged
  assert.equal(mergeStage2Synthesis(stage1, null), stage1)
  assert.equal(mergeStage2Synthesis(null, { synthesis: {} }), null)

  // Partial AI payload containing ONLY Mars court and ONLY Hygiea / Poësia conjunctions
  const merged = mergeStage2Synthesis(stage1, {
    model: 'gemini-3-flash-preview',
    provider: 'gemini',
    cached: true,
    synthesis: {
      courts: [
        {
          planetName: 'Mars',
          focusTitle: 'AI Mars Focus',
          narrative: 'AI Mars narrative.',
        },
      ],
      lattice: [
        {
          family: 'Vow',
          pairTitle: 'Poësia × Mnemosyne',
          headline: 'AI Vow Headline',
          bodyText: 'AI Vow Body',
        },
      ],
      tightConjunctions: [
        {
          title: 'Hygiea (10) conjunct Mars (0.40° Orb)',
          prose: 'AI Hygiea prose.',
        },
      ],
      workingConjunctions: [
        {
          title: 'Poësia (946) conjunct Mars (1.80° Orb)',
          prose: 'AI Poesia prose.',
        },
      ],
      richFinalSentence: 'AI final sentence.',
      alchemicalCrucible: 'AI crucible.',
      starlineSeedVow: 'AI vow.',
      dualMirrorBridge: 'AI bridge.',
      followUpThreads: [{ label: 'AI Thread 1', promptQuestion: 'AI Q1?', transmission: 'AI T1' }],
    },
  })

  assert.equal(merged.stage, 2)
  assert.equal(merged.aiCached, true)

  // Stage-1 Sun court MUST NOT be overwritten by Mars (index 0)
  assert.equal(merged.synthesizedCourts[0].planetName, 'Sun')
  assert.equal(merged.synthesizedCourts[0].focusTitle, 'Solar Sovereignty: Primordial Source-Memory')
  assert.equal(merged.synthesizedCourts[0].narrative, 'Stage 1 Sun narrative.')

  // Mars court IS updated
  assert.equal(merged.synthesizedCourts[1].focusTitle, 'AI Mars Focus')
  assert.equal(merged.synthesizedCourts[1].narrative, 'AI Mars narrative.')

  // Unmatched Stage-1 tight & working conjunctions MUST be preserved
  assert.equal(merged.tightConjunctions[0].prose, 'Stage 1 Mnemosyne prose.')
  assert.equal(merged.tightConjunctions[1].prose, 'AI Hygiea prose.')
  assert.equal(merged.workingConjunctions[0].prose, 'Stage 1 Hypatia prose.')
  assert.equal(merged.workingConjunctions[1].prose, 'AI Poesia prose.')

  // Lattice and top-level synthesis fields updated
  assert.equal(merged.eclipticLattice[0].aspects[0].headline, 'AI Vow Headline')
  assert.equal(merged.richFinalSentence, 'AI final sentence.')
  assert.equal(merged.alchemicalCrucible, 'AI crucible.')
  assert.equal(merged.followUpThreads[0].id, 'thread-1')
  assert.equal(merged.followUpThreads[0].label, 'AI Thread 1')
})
