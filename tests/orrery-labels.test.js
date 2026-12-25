import test from 'node:test'
import assert from 'node:assert/strict'
import {
  computeLabelBox,
  boxesIntersect,
  cullOverlappingLabels,
  buildCyclableTargets,
  getTargetKey,
  formatTargetSummary,
} from '../src/orrery-labels.js'

test('cullOverlappingLabels prioritizes selected, hovered, Vow Crown, planets, nodes, and faces with 0 collisions', () => {
  const candidates = [
    { text: 'I: VEGA · VOW', x: 180, y: 180, textWidth: 92, fontSize: 9, textAlign: 'center', priority: 30, depth: 10 },
    { text: 'N2 Gate · Lyra', x: 185, y: 182, textWidth: 86, fontSize: 9.5, textAlign: 'left', priority: 50, depth: 8 },
    { text: '⊕ Earth', x: 182, y: 181, textWidth: 48, fontSize: 11, textAlign: 'left', priority: 70, depth: 5 },
    { text: '★ VOW CROWN · VEGA', x: 180, y: 180, textWidth: 120, fontSize: 10.5, textAlign: 'left', priority: 80, depth: 6 },
    { text: '♂ Mars', x: 181, y: 180, textWidth: 42, fontSize: 11, textAlign: 'left', priority: 100, depth: 7 },
    { text: '♃ Jupiter', x: 300, y: 260, textWidth: 60, fontSize: 11, textAlign: 'left', priority: 70, depth: 4 },
  ]

  const placed = cullOverlappingLabels(candidates, { width: 390, height: 420 })
  const texts = placed.map(p => p.text)
  assert.deepEqual(texts, ['♂ Mars', '♃ Jupiter'])

  // Verify 0 pairwise collisions among all placed labels
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      assert.equal(boxesIntersect(placed[i].box, placed[j].box), false)
    }
  }
})

test('cullOverlappingLabels respects initialBoxes such as the Sun emblem and drops out-of-bounds labels', () => {
  const sunBox = computeLabelBox({
    x: 195,
    y: 200,
    textWidth: 12,
    fontSize: 12,
    textAlign: 'center',
    textBaseline: 'middle',
  })
  const candidates = [
    { text: '☿ Mercury', x: 195, y: 200, textWidth: 55, fontSize: 11, textAlign: 'left', priority: 70 },
    { text: 'Clipped Right', x: 360, y: 100, textWidth: 80, fontSize: 11, textAlign: 'left', priority: 90 },
    { text: '♄ Saturn', x: 60, y: 120, textWidth: 55, fontSize: 11, textAlign: 'left', priority: 70 },
  ]
  const placed = cullOverlappingLabels(candidates, {
    width: 390,
    height: 400,
    initialBoxes: [sunBox],
  })
  assert.deepEqual(placed.map(p => p.text), ['♄ Saturn'])
})

test('buildCyclableTargets and formatTargetSummary produce deterministic ordered targets and ARIA copy', () => {
  const sceneData = {
    sun: { name: 'Sun', symbol: '☉' },
    planets: [
      { name: 'Earth', symbol: '⊕', zodiacLabel: '20° Virgo', radiusAU: 1.0 },
      { name: 'Mars', symbol: '♂', zodiacLabel: '14° Cancer', radiusAU: 1.52 },
    ],
    decagonalNodes: [
      { index: 1, gate: 'Vow Crown', lineage: 'Vega', zodiacLabel: '0° Aries', isVowCrown: true },
    ],
    canonicalGates: [
      { gate: 1, name: 'Vow Crown', lineage: 'Vega', zodiacLabel: '27° Sagittarius', isVowCrown: true },
    ],
  }
  const dodecahedron = {
    faces: [{ id: 'face-1', ring: 'I', lineage: 'Vega', gate: 'Vow Crown' }],
  }

  const targets = buildCyclableTargets(sceneData, dodecahedron, {
    showVowNodes: true,
    wheelAnchorMode: 'decagonal',
    showDodecahedron: true,
  })
  assert.deepEqual(targets.map(getTargetKey), [
    'sun',
    'planet:Earth',
    'planet:Mars',
    'node:1',
    'face:face-1',
  ])

  const earthSummary = formatTargetSummary(targets[1])
  assert.equal(earthSummary.shortLabel, '⊕ Earth')
  assert.match(earthSummary.announcement, /Selected planet Earth/)

  const vowSummary = formatTargetSummary(targets[3])
  assert.equal(vowSummary.shortLabel, '★ Vow Crown · Vega')
  assert.match(vowSummary.announcement, /Vow Crown/)
})
