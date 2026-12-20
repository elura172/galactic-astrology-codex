import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MANDALA_CENTER_X,
  MANDALA_CENTER_Y,
  polar,
  getSeatPos,
  clampPan,
  getVisibleSeams,
} from '../src/components/mandala/mandalaGeometry.js'

test('polar computes cartesian coordinates around the mandala center', () => {
  const east = polar(100, 0)
  assert.ok(Math.abs(east.x - (MANDALA_CENTER_X + 100)) < 1e-9)
  assert.ok(Math.abs(east.y - MANDALA_CENTER_Y) < 1e-9)

  const north = polar(100, -90)
  assert.ok(Math.abs(north.x - MANDALA_CENTER_X) < 1e-9)
  assert.ok(Math.abs(north.y - (MANDALA_CENTER_Y - 100)) < 1e-9)

  const custom = polar(50, 90, 10, 20)
  assert.ok(Math.abs(custom.x - 10) < 1e-9)
  assert.ok(Math.abs(custom.y - 70) < 1e-9)
})

test('getSeatPos positions band seats and Nadir/Zenith axial courts accurately', () => {
  // Band seat 1: group 0, row 0, col 0 -> radius 238, angle -90 - 7.2 = -97.2
  const seat1 = getSeatPos({ number: 1, groupIndex: 0 })
  const expected1 = polar(238, -97.2)
  assert.deepEqual(seat1, expected1)

  // Band seat 5: group 0, row 1, col 1 -> radius 275, angle -90
  const seat5 = getSeatPos({ number: 5, groupIndex: 0 })
  const expected5 = polar(275, -90)
  assert.deepEqual(seat5, expected5)

  // Nadir seat 91: group 10, within 0 -> radius 96, angle -90
  const nadirSeat = getSeatPos({ number: 91, groupIndex: 10 })
  assert.deepEqual(nadirSeat, polar(96, -90))

  // Zenith seat 101: group 11, within 1 -> radius 158, angle -50
  const zenithSeat = getSeatPos({ number: 101, groupIndex: 11 })
  assert.deepEqual(zenithSeat, polar(158, -50))
})

test('clampPan constrains coordinates based on zoom level', () => {
  assert.deepEqual(clampPan(50, -50, 1), { x: 50, y: -50 })
  assert.deepEqual(clampPan(500, -500, 1), { x: 220, y: -220 })
  // Zoom < 1 still enforces base 220 limit
  assert.deepEqual(clampPan(300, -300, 0.7), { x: 220, y: -220 })
  // Zoom = 2 expands limit to 440
  assert.deepEqual(clampPan(500, -300, 2), { x: 440, y: -300 })
})

test('getVisibleSeams returns all seams, active seat seam pair, or empty list', () => {
  const seams = [
    { first: { number: 1 }, second: { number: 54 } },
    { first: { number: 13 }, second: { number: 68 } },
    { first: { number: 25 }, second: { number: 84 } },
  ]

  assert.equal(getVisibleSeams(seams, true, null).length, 3)
  assert.deepEqual(getVisibleSeams(seams, false, { number: 54, seam: true }), [seams[0]])
  assert.deepEqual(getVisibleSeams(seams, false, { number: 13, seam: true }), [seams[1]])
  assert.deepEqual(getVisibleSeams(seams, false, { number: 3, seam: false }), [])
  assert.deepEqual(getVisibleSeams(seams, false, null), [])
})
