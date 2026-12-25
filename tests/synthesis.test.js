import test from 'node:test'
import assert from 'node:assert/strict'
import { chordTransmission, composeActivationTransmission, composeTransmission, evidenceScore, finalSentence, rankEvidence } from '../src/synthesis.js'

test('ranks measured precision and repeated support above weaker suggestions', () => {
  const exact = { kind: 'court', tier: 'exact', orb: .2, count: 1 }
  const whisper = { kind: 'court', tier: 'whisper', orb: 2.8, count: 1 }
  assert.ok(evidenceScore(exact) > evidenceScore(whisper))
  const ranked = rankEvidence([whisper, exact])
  assert.equal(ranked[0].tier, 'exact')
  assert.ok(ranked[0].score > ranked[1].score)
})

test('penalizes approximate angles without discarding their evidence', () => {
  assert.ok(evidenceScore({ kind: 'angle', tier: 'exact' }) > evidenceScore({ kind: 'angle', tier: 'exact', confidence: 'approximate' }))
})

test('composes only from supplied evidence and preserves traceability', () => {
  const records = [
    { id: 'a', kind: 'cluster', count: 5, transmission: 'The gathering speaks.' },
    { id: 'b', kind: 'chord', tier: 'lattice', orb: .1, transmission: 'The chord answers.' },
    { id: 'c', kind: 'resonance', transmission: '' },
  ]
  const result = composeTransmission(records, 2)
  assert.deepEqual(result.passages, result.evidence.map(item => item.transmission))
  assert.ok(result.evidence.every(item => records.some(record => record.id === item.id)))
})

test('represents distinct evidence layers before repeating a stronger layer', () => {
  const records = [
    { id: 'angle-1', kind: 'angle', tier: 'exact', transmission: 'Angle one.' },
    { id: 'angle-2', kind: 'angle', tier: 'exact', transmission: 'Angle two.' },
    { id: 'court', kind: 'court', tier: 'working', transmission: 'Court.' },
    { id: 'cluster', kind: 'cluster', count: 4, transmission: 'Cluster.' },
    { id: 'chord', kind: 'chord', tier: 'lattice', transmission: 'Chord.' },
  ]
  const result = composeTransmission(records, 4)
  assert.equal(new Set(result.evidence.map(item => item.kind)).size, 4)
  assert.equal(result.evidence.filter(item => item.kind === 'angle').length, 1)
})

test('gives each canonical chord a distinct received voice', () => {
  const voices = ['Step', 'Gift', 'Vow', 'Spiral', 'Mirror'].map(aspect => chordTransmission(aspect, 'Memory', 'Signal'))
  assert.equal(new Set(voices).size, 5)
  assert.match(voices[0], /apprenticeship/)
  assert.match(voices[2], /binds/)
  assert.match(voices[4], /center/)
})

test('forms the final sentence only from supplied recurring themes', () => {
  const sentence = finalSentence([
    { kind: 'court', tier: 'exact', themes: ['Memory keeping — archive'] },
    { kind: 'cluster', count: 5, themes: ['Signal weaving; voice'] },
  ])
  assert.match(sentence, /memory keeping/)
  assert.match(sentence, /signal weaving/)
  assert.doesNotMatch(sentence, /destiny|purpose/)
  assert.match(finalSentence([]), /no final sentence should be forced/)
})

test('composes a restrained activation reading from measured cross-chart evidence', () => {
  const result = composeActivationTransmission({
    glyphContacts: [{ live: { name: 'Mars' }, natal: { glyph: { name: 'Memory', function: 'Keeping the archive' } }, tier: 'exact', orb: .2 }],
    planetaryChords: [{ live: { name: 'Venus' }, natal: { name: 'Saturn' }, aspect: 'Gift', tier: 'working', orb: .7 }],
  })
  assert.equal(result.passages.length, 2)
  assert.equal(result.evidence.length, 2)
  assert.match(result.passages[0], /Mars.*Memory/)
  assert.match(result.passages[1], /Gift.*live Venus.*natal Saturn/)
  assert.match(result.closing, /not a verdict/)
})

test('does not force an activation transmission from a measured silence', () => {
  const result = composeActivationTransmission({ glyphContacts: [], planetaryChords: [] })
  assert.equal(result.evidence.length, 0)
  assert.match(result.passages[0], /quiet/)
})

test('covers silent transmission, unknown kinds/aspects, tie-breaks, and single-theme final sentences', () => {
  assert.equal(evidenceScore({ kind: 'unknown', tier: 'unknown' }), 3)
  assert.equal(evidenceScore({ kind: 'court', tier: 'exact', count: 20, orb: 5 }), 40 + 34 + 24)

  const tied = rankEvidence([
    { id: 'first', kind: 'court', tier: 'exact', orb: 1 },
    { id: 'second', kind: 'court', tier: 'exact', orb: 1 },
  ])
  assert.deepEqual(tied.map(item => item.id), ['first', 'second'])

  const quiet = composeTransmission([{ id: 'empty', kind: 'court', transmission: '' }])
  assert.deepEqual(quiet.evidence, [])
  assert.match(quiet.passages[0], /quiet/)

  const filled = composeTransmission([
    { id: 'a', kind: 'court', tier: 'exact', orb: 0.1, transmission: 'First court.' },
    { id: 'b', kind: 'court', tier: 'exact', orb: 0.1, transmission: 'Second court.' },
    { id: 'c', kind: 'court', tier: 'working', orb: 0.5, transmission: 'Third court.' },
  ], 2)
  assert.deepEqual(filled.evidence.map(item => item.id), ['a', 'b'])

  assert.equal(chordTransmission('Quincunx', 'Sun', 'Moon'), 'Quincunx brings Sun and Moon into relationship.')

  const activation = composeActivationTransmission({
    glyphContacts: [
      { live: { name: 'Mars' }, natal: { glyph: { name: 'Second', function: 'Holding' } }, tier: 'working', orb: 0.8 },
      { live: { name: 'Sun' }, natal: { glyph: { name: 'First', function: 'Opening' } }, tier: 'working', orb: 0.2 },
    ],
    planetaryChords: [
      { live: { name: 'Venus' }, natal: { name: 'Saturn' }, aspect: 'Gift', tier: 'whisper', orb: 1.5 },
      { live: { name: 'Jupiter' }, natal: { name: 'Moon' }, aspect: 'Step', tier: 'lattice', orb: 0.1 },
    ],
  }, 3)
  assert.equal(activation.evidence.length, 3)
  assert.match(activation.passages[0], /Step/)

  const singleTheme = finalSentence([
    { kind: 'court', tier: 'exact', themes: ['Memory keeping — archive', 'memory keeping!', undefined] },
    { kind: 'cluster', count: 2 },
  ])
  assert.equal(singleTheme, 'This chart returns to memory keeping, asking that it be recognized before it is interpreted.')
})

test('prioritizes planetary lattice chords and outer-planet double-activations over routine inner-planet transits', () => {
  const result = composeActivationTransmission(
    {
      glyphContacts: [
        { live: { name: 'Mercury' }, natal: { glyph: { number: 10, name: 'Routine', function: 'Passing signal' } }, tier: 'exact', orb: 0.05 },
        { live: { name: 'Pluto' }, natal: { glyph: { number: 42, name: 'Sophrosyne', function: 'Sacred restraint' } }, tier: 'exact', orb: 0.35 },
      ],
      planetaryChords: [
        { live: { name: 'Saturn' }, natal: { name: 'Pluto' }, aspect: 'Mirror', tier: 'lattice', orb: 0.19 },
      ],
    },
    2,
    { natalCourtSeats: new Set([42]) }
  )
  assert.equal(result.evidence.length, 2)
  assert.equal(result.evidence[0].kind, 'planetary chord')
  assert.equal(result.evidence[1].doubleActivation, true)
  assert.match(result.evidence[1].measurement, /Pluto.*Sophrosyne.*double-activation/)
  assert.match(result.passages[1], /double-activation/)
})
