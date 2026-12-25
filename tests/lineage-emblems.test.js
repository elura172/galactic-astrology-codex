import test from 'node:test'
import assert from 'node:assert/strict'
import { FACE_COLORS, getLineageEmblemSpec } from '../src/components/lineages/lineageEmblemData.js'

test('FACE_COLORS defines 12 distinct mineral hex pigments', () => {
  assert.equal(FACE_COLORS.length, 12)
  const unique = new Set(FACE_COLORS.map(c => c.toLowerCase()))
  assert.equal(unique.size, 12)
  for (const hex of FACE_COLORS) {
    assert.match(hex, /^#[0-9a-f]{6}$/i)
    assert.notEqual(hex.toLowerCase(), '#0037b0')
  }
})

test('getLineageEmblemSpec produces 12 deterministic, visually distinct SVG emblem specs', () => {
  const specs = Array.from({ length: 12 }, (_, index) => getLineageEmblemSpec(index))

  const ids = new Set(specs.map(s => s.id))
  assert.equal(ids.size, 12, 'every face should have a unique emblem id')

  const geometrySignatures = new Set(specs.map(s => JSON.stringify(s.elements)))
  assert.equal(geometrySignatures.size, 12, 'every face should have distinct SVG geometry')

  specs.forEach((spec, index) => {
    assert.equal(spec.faceIndex, index)
    assert.equal(spec.pigment, FACE_COLORS[index])
    assert.ok(spec.elements.length >= 2, `face ${index} emblem should contain geometric primitives`)
  })

  // Determinism check
  assert.deepEqual(getLineageEmblemSpec(4), getLineageEmblemSpec(4))
})
