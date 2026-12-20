import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHORD_ANGLES,
  CHORD_TIERS,
  angularSeparation,
  conjunction,
  contactsBetween,
  decagonalChord,
  normalizeLongitude,
} from '../src/astrology.js'

function referenceDecagonalChord(first, second) {
  const separation = angularSeparation(first, second)
  const match = CHORD_ANGLES
    .map(chord => ({ ...chord, orb: Math.abs(separation - chord.angle) }))
    .sort((a, b) => a.orb - b.orb)[0]
  const tier = CHORD_TIERS.find(item => match.orb <= item.maxOrb + Number.EPSILON)?.name || null
  return tier ? { aspect: match.name, angle: match.angle, separation, orb: match.orb, tier } : null
}

test('normalizes longitudes and measures across the Aries boundary', () => {
  assert.equal(normalizeLongitude(-1), 359)
  assert.equal(normalizeLongitude(721), 1)
  assert.equal(angularSeparation(359, 1), 2)
  assert.equal(angularSeparation(10, 350), 20)
})

test('applies the natal conjunction tiers from the reading template', () => {
  assert.deepEqual(conjunction(359.5, 0), { aspect: 'Conjunction', angle: 0, orb: 0.5, tier: 'exact' })
  assert.equal(conjunction(10, 12).tier, 'working')
  assert.equal(conjunction(10, 13).tier, 'whisper')
  assert.equal(conjunction(10, 13.01), null)
})

test('classifies every canonical decagonal chord and its stricter orbs', () => {
  assert.equal(decagonalChord(0, 36.2).tier, 'lattice')
  assert.equal(decagonalChord(0, 71.4).aspect, 'Gift')
  assert.equal(decagonalChord(300, 48).aspect, 'Vow')
  assert.equal(decagonalChord(0, 145.5).aspect, 'Spiral')
  assert.equal(decagonalChord(359, 177).aspect, 'Mirror')
  assert.equal(decagonalChord(0, 33.9), null)
})

test('respects exact boundary orbs, midpoints, and wrapped longitudes in decagonalChord', () => {
  assert.deepEqual(decagonalChord(0, 36.25), { aspect: 'Step', angle: 36, separation: 36.25, orb: 0.25, tier: 'lattice' })
  assert.equal(decagonalChord(0, 36.250001).tier, 'working')
  assert.equal(decagonalChord(0, 37).tier, 'working')
  assert.equal(decagonalChord(0, 37.000001).tier, 'whisper')
  assert.equal(decagonalChord(0, 38).tier, 'whisper')
  assert.equal(decagonalChord(0, 38.000001), null)

  // Midpoint separations between adjacent chord angles always have orb 18° and return null
  for (const midpoint of [0, 18, 54, 90, 126, 162]) {
    assert.equal(decagonalChord(0, midpoint), null)
  }

  // Wrapped / negative / multi-turn longitudes
  assert.deepEqual(decagonalChord(-720, 756), decagonalChord(0, 36))
  assert.deepEqual(decagonalChord(-1, 35), { aspect: 'Step', angle: 36, separation: 36, orb: 0, tier: 'lattice' })
  assert.deepEqual(decagonalChord(359.5, 179.5), { aspect: 'Mirror', angle: 180, separation: 180, orb: 0, tier: 'lattice' })
})

test('builds pairwise contacts without self-pairs or duplicates', () => {
  const points = [
    { id: 'a', longitude: 0 },
    { id: 'b', longitude: 36 },
    { id: 'c', longitude: 72 },
  ]
  const contacts = contactsBetween(points)
  assert.equal(contacts.length, 3)
  assert.deepEqual(contacts.map(contact => [contact.first.id, contact.second.id]), [['a', 'b'], ['a', 'c'], ['b', 'c']])
})

test('handles empty, single-point, wrapped, and custom aspect inputs in contactsBetween', () => {
  assert.deepEqual(contactsBetween([]), [])
  assert.deepEqual(contactsBetween([{ id: 'only', longitude: 12 }]), [])
  assert.deepEqual(contactsBetween([{ id: 'only-nan', longitude: Number.NaN }]), [])

  const wrapped = [
    { id: 'a', longitude: -10 },
    { id: 'b', longitude: 350.5 },
    { id: 'c', longitude: 746 },
  ]
  const conjunctions = contactsBetween(wrapped, conjunction)
  assert.equal(conjunctions.length, 1)
  assert.equal(conjunctions[0].first.id, 'a')
  assert.equal(conjunctions[0].second.id, 'b')
  assert.equal(conjunctions[0].aspect, 'Conjunction')
  assert.equal(conjunctions[0].tier, 'exact')

  // Custom aspect callback receives pre-normalized longitudes in [0, 360)
  const seenArgs = []
  const customContacts = contactsBetween(wrapped, (first, second) => {
    seenArgs.push([first, second])
    return { aspect: 'Custom', diff: second - first }
  })
  assert.equal(customContacts.length, 3)
  assert.deepEqual(seenArgs, [[350, 350.5], [350, 26], [350.5, 26]])
})

test('throws TypeError for non-finite longitudes in normalizeLongitude, decagonalChord, and contactsBetween', () => {
  for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, undefined]) {
    assert.throws(() => normalizeLongitude(invalid), TypeError)
    assert.throws(() => decagonalChord(invalid, 36), TypeError)
    assert.throws(() => decagonalChord(0, invalid), TypeError)
    assert.throws(() => contactsBetween([{ id: 'a', longitude: 0 }, { id: 'b', longitude: invalid }]), TypeError)
    assert.throws(() => contactsBetween([{ id: 'a', longitude: invalid }, { id: 'b', longitude: 36 }], conjunction), TypeError)
  }
})

test('matches reference CHORD_ANGLES scan with zero mismatches across dense separations and pairwise sets', () => {
  // Dense sweep across [0, 180] in 0.05° steps plus exact boundary offsets
  let mismatches = 0
  for (let step = 0; step <= 3600; step += 1) {
    const angle = step * 0.05
    const actual = decagonalChord(0, angle)
    const expected = referenceDecagonalChord(0, angle)
    if (JSON.stringify(actual) !== JSON.stringify(expected)) mismatches += 1
  }
  for (const chord of CHORD_ANGLES) {
    for (const delta of [-2.01, -2, -1.01, -1, -0.251, -0.25, 0, 0.25, 0.251, 1, 1.01, 2, 2.01]) {
      const target = chord.angle + delta
      if (target < 0 || target > 180) continue
      assert.deepEqual(decagonalChord(17.3, 17.3 + target), referenceDecagonalChord(17.3, 17.3 + target))
    }
  }
  assert.equal(mismatches, 0)

  // Pairwise equivalence check for N=110 with wrapped longitudes
  const points = Array.from({ length: 110 }, (_, i) => ({
    id: `p${i}`,
    longitude: i * 137.50776405003785 - 720,
  }))
  const fastContacts = contactsBetween(points, decagonalChord)
  const referenceContacts = []
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const result = referenceDecagonalChord(points[i].longitude, points[j].longitude)
      if (result) referenceContacts.push({ first: points[i], second: points[j], ...result })
    }
  }
  assert.equal(fastContacts.length, referenceContacts.length)
  assert.deepEqual(fastContacts, referenceContacts)
})
