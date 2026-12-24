import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseCodex } from '../src/codex.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import { buildHeliocentricSceneData, buildDodecahedronLattice, CAMERA_PRESETS } from '../src/heliocentric-3d.js'
import {
  SKY_PRESETS,
  CHORD_FAMILIES,
  SPEED_OPTIONS,
  DEEP_FIELD_STARS,
  hexToRgba,
  formatUtcTimestamp,
  filterVisibleChords,
} from '../src/components/orrery/orreryHelpers.js'
import { drawOrreryScene } from '../src/components/orrery/orreryRenderer.js'

const codexMarkdown = readFileSync(
  fileURLToPath(new URL('../codex_of_celestial_glyphs.md', import.meta.url)),
  'utf8'
)
const glyphs = parseCodex(codexMarkdown)

test('orrery preset, chord family, speed, and starfield constants are well-formed', () => {
  assert.equal(SKY_PRESETS.length, 3)
  assert.equal(CHORD_FAMILIES.length, 6)
  assert.equal(CHORD_FAMILIES[0].id, 'ALL')
  assert.equal(SPEED_OPTIONS.length, 4)
  assert.equal(DEEP_FIELD_STARS.length, 160)
  for (const star of DEEP_FIELD_STARS) {
    assert.ok(Number.isFinite(star.x) && Number.isFinite(star.y) && Number.isFinite(star.z))
    assert.ok(star.size > 0 && star.alpha > 0)
  }
})

test('hexToRgba converts 6-digit hex colors and falls back for invalid inputs', () => {
  assert.equal(hexToRgba('#64dfdf', 0.5), 'rgba(100, 223, 223, 0.5)')
  assert.equal(hexToRgba('ffffff', 1), 'rgba(255, 255, 255, 1)')
  assert.equal(hexToRgba('#000000'), 'rgba(0, 0, 0, 1)')
  assert.equal(hexToRgba('#abc', 0.4), 'rgba(212, 175, 55, 0.4)')
  assert.equal(hexToRgba(null, 0.25), 'rgba(212, 175, 55, 0.25)')
})

test('formatUtcTimestamp formats valid ISO timestamps and preserves invalid inputs', () => {
  assert.equal(formatUtcTimestamp('1994-09-13T00:34:00.000Z'), '1994-09-13 00:34 UTC')
  assert.equal(formatUtcTimestamp('not-a-date'), 'not-a-date')
})

test('filterVisibleChords respects visibility toggle and family filter', () => {
  const chords = [
    { id: '1', aspect: 'Vow' },
    { id: '2', aspect: 'Mirror' },
    { id: '3', aspect: 'Vow' },
  ]
  assert.deepEqual(filterVisibleChords(chords, false, 'ALL'), [])
  assert.deepEqual(filterVisibleChords(null, true, 'ALL'), [])
  assert.equal(filterVisibleChords(chords, true, 'ALL').length, 3)
  assert.deepEqual(
    filterVisibleChords(chords, true, 'Vow').map(c => c.id),
    ['1', '3']
  )
  assert.deepEqual(filterVisibleChords(chords, true, 'Step'), [])
})

test('drawOrreryScene renders all 9 layers cleanly on a mock 2D canvas context', () => {
  const calls = []
  const gradient = { addColorStop: () => {} }
  const mockCtx = {
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
    fillRect: () => calls.push('fillRect'),
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => calls.push('arc'),
    fill: () => {},
    stroke: () => calls.push('stroke'),
    setLineDash: () => {},
    translate: () => {},
    rotate: () => {},
    fillText: () => calls.push('fillText'),
  }

  const instant = '2000-01-01T12:00:00.000Z'
  const sky = computeInstantSky({ glyphs, instant, perspective: 'heliocentric' })
  const sceneData = buildHeliocentricSceneData({
    glyphs,
    glyphPlacements: sky.glyphPlacements,
    majorPlacements: sky.majorPlacements,
  })
  const dodecahedron = buildDodecahedronLattice(145)
  const visibleChords = filterVisibleChords(sceneData.chords, true, 'ALL')

  drawOrreryScene(mockCtx, {
    width: 900,
    height: 650,
    cam: { ...CAMERA_PRESETS.vowCrown, width: 900, height: 650 },
    pulse: 0.5,
    sceneData,
    dodecahedron,
    showDodecahedron: true,
    dodecaOpacity: 0.14,
    showVowNodes: true,
    wheelAnchorMode: 'both',
    showChords: true,
    visibleChords,
    showGlyphs: true,
    showTethers: true,
    showOrbits: true,
    highlightVowCrown: true,
    resolvedSelectedTarget: { type: 'planet', item: sceneData.planets[0] },
    hoveredTarget: null,
  })

  assert.ok(calls.includes('fillRect'))
  assert.ok(calls.includes('arc'))
  assert.ok(calls.includes('stroke'))
  assert.ok(calls.includes('fillText'))
})
