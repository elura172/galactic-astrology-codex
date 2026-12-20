import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSynthesisPacket } from '../src/synthesis-packet.js'

const glyphs = [{ number: 17, name: 'Archive', function: 'Keeping memory', craft: 'Witnessing', mirror: 'What remains?', groupIndex: 0 }]
const groups = [{ short: 'I', name: 'Memory Keepers', lineage: 'Vega', gate: 'Vow Crown' }]
const chords = [{ name: 'Gift', angle: '72°' }]

test('retrieves canonical sources only by measured seat and whitelists packet fields', () => {
  const packet = buildSynthesisPacket({
    chartKind: 'birth', angleConfidence: 'exact', glyphs, groups, chords,
    evidence: [{ id: 'court:301:17', kind: 'court', measurement: 'Archive conjunct Moon', tier: 'exact', orb: .2, canonicalSeats: [17] }],
  })
  assert.equal(packet.schema, 'celestial-glyphs/synthesis-packet/v1')
  assert.equal(packet.canonicalSources[0].seat, 17)
  assert.equal(packet.canonicalSources[0].lineageFace.lineage, 'Vega')
  assert.deepEqual(Object.keys(packet.evidence[0]), ['id', 'kind', 'measurement', 'tier', 'orb', 'confidence', 'canonicalSeats', 'chordFamily'])
})

test('omits raw natal and location data from the synthesis packet', () => {
  const packet = buildSynthesisPacket({ chartKind: 'live', evidence: [], glyphs, groups, chords })
  const serialized = JSON.stringify(packet).toLowerCase()
  ;['timestamp', 'birthplace', 'latitude', 'longitude', 'timezone', 'reader'].forEach(field => assert.ok(!serialized.includes(field)))
  assert.equal(packet.chart.angleConfidence, null)
})

test('rejects canonical seat references that are not in the codex', () => {
  assert.throws(() => buildSynthesisPacket({
    chartKind: 'birth', evidence: [{ id: 'x', kind: 'court', measurement: 'Unknown', canonicalSeats: [999] }], glyphs, groups, chords,
  }), /not present/)
})

test('filters non-integer canonicalSeats from evidence and validates chartKind and optional fields', () => {
  assert.throws(() => buildSynthesisPacket({
    chartKind: 'solar-return', evidence: [], glyphs, groups, chords,
  }), TypeError)

  const packet = buildSynthesisPacket({
    chartKind: 'birth', glyphs, groups, chords,
    evidence: [
      {
        id: 'court:17', kind: 'court', measurement: 'Archive conjunct Moon',
        canonicalSeats: [17, 17, '17', 17.5, null, undefined, NaN],
        orb: NaN, confidence: 'approximate', chordFamily: 'Gift',
      },
      {
        id: 'silence:1', kind: 'gate', measurement: 'Quiet gate',
      },
    ],
  })
  assert.equal(packet.chart.angleConfidence, 'unknown')
  assert.deepEqual(packet.evidence[0].canonicalSeats, [17])
  assert.equal(packet.evidence[0].tier, null)
  assert.equal(packet.evidence[0].orb, null)
  assert.equal(packet.evidence[0].confidence, 'approximate')
  assert.equal(packet.evidence[0].chordFamily, 'Gift')
  assert.deepEqual(packet.evidence[1].canonicalSeats, [])
  assert.deepEqual(packet.canonicalSources.map(source => source.seat), [17])
  assert.deepEqual(packet.chordSources, [{ name: 'Gift', angle: '72°' }])

  assert.throws(() => buildSynthesisPacket({
    chartKind: 'birth', glyphs, groups, chords,
    evidence: [{ id: 'missing', kind: 'court', measurement: 'Missing', canonicalSeats: ['bad', 999] }],
  }), RangeError)
})
