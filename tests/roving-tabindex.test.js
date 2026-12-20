import test from 'node:test'
import assert from 'node:assert/strict'
import { getNextRovingIndex } from '../src/hooks/rovingNavigation.js'

test('ArrowRight and ArrowDown advance and wrap around the roving group', () => {
  assert.equal(getNextRovingIndex(0, 'ArrowRight', 10), 1)
  assert.equal(getNextRovingIndex(0, 'ArrowDown', 10), 1)
  assert.equal(getNextRovingIndex(9, 'ArrowRight', 10), 0)
  assert.equal(getNextRovingIndex(9, 'ArrowDown', 10), 0)
})

test('ArrowLeft and ArrowUp step backward and wrap around the roving group', () => {
  assert.equal(getNextRovingIndex(4, 'ArrowLeft', 10), 3)
  assert.equal(getNextRovingIndex(4, 'ArrowUp', 10), 3)
  assert.equal(getNextRovingIndex(0, 'ArrowLeft', 10), 9)
  assert.equal(getNextRovingIndex(0, 'ArrowUp', 10), 9)
})

test('Home and End jump to the first and last items of the roving group', () => {
  assert.equal(getNextRovingIndex(54, 'Home', 128), 0)
  assert.equal(getNextRovingIndex(0, 'End', 128), 127)
  assert.equal(getNextRovingIndex(127, 'End', 128), 127)
})

test('returns null for empty lists or non-navigation keys', () => {
  assert.equal(getNextRovingIndex(0, 'ArrowRight', 0), null)
  assert.equal(getNextRovingIndex(0, 'Tab', 10), null)
  assert.equal(getNextRovingIndex(0, 'Enter', 10), null)
  assert.equal(getNextRovingIndex(0, 'a', 10), null)
})

test('recovers safely when currentIndex is out of range', () => {
  assert.equal(getNextRovingIndex(-1, 'ArrowRight', 5), 1)
  assert.equal(getNextRovingIndex(-1, 'ArrowLeft', 5), 4)
  assert.equal(getNextRovingIndex(99, 'Home', 5), 0)
})
