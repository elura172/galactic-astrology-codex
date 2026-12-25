import test from 'node:test'
import assert from 'node:assert/strict'
import {
  APP_TITLE,
  DEFAULT_TAB,
  VALID_TAB_IDS,
  VIEWS,
  buildTabUrl,
  getViewMeta,
  isValidTab,
  readTabFromSearch,
  resolveTab,
} from '../src/navigation/views.js'

test('view registry defines all 11 canonical tabs with labels and titles', () => {
  const expectedIds = [
    'mandala',
    'chords',
    'chamber',
    'reading',
    'atlas',
    'sky',
    'walk',
    'vending',
    'lineages',
    'codex',
    'orrery',
  ]
  assert.deepEqual(VALID_TAB_IDS, expectedIds)
  assert.equal(VIEWS.length, 11)
  for (const view of VIEWS) {
    assert.ok(view.label.length > 0)
    assert.equal(view.title, `${view.label} - ${APP_TITLE}`)
  }
})

test('isValidTab and resolveTab validate tab IDs and fall back to mandala', () => {
  assert.equal(DEFAULT_TAB, 'mandala')
  assert.equal(isValidTab('codex'), true)
  assert.equal(isValidTab('lineages'), true)
  assert.equal(isValidTab('invalid'), false)
  assert.equal(isValidTab(''), false)
  assert.equal(isValidTab(null), false)
  assert.equal(isValidTab(undefined), false)

  assert.equal(resolveTab('reading'), 'reading')
  assert.equal(resolveTab('invalid'), 'mandala')
  assert.equal(resolveTab(''), 'mandala')
  assert.equal(resolveTab(null), 'mandala')
})

test('getViewMeta returns view metadata and falls back to Rings for unknown IDs', () => {
  assert.deepEqual(getViewMeta('codex'), {
    id: 'codex',
    label: 'Library',
    title: `Library - ${APP_TITLE}`,
  })
  assert.deepEqual(getViewMeta('unknown'), {
    id: 'mandala',
    label: 'Rings',
    title: `Rings - ${APP_TITLE}`,
  })
})

test('readTabFromSearch distinguishes missing, valid, and invalid ?tab= parameters', () => {
  assert.deepEqual(readTabFromSearch(''), {
    tab: 'mandala',
    hasTabParam: false,
    isInvalid: false,
  })
  assert.deepEqual(readTabFromSearch('?tab=lineages'), {
    tab: 'lineages',
    hasTabParam: true,
    isInvalid: false,
  })
  assert.deepEqual(readTabFromSearch('?tab=invalid&foo=bar'), {
    tab: 'mandala',
    hasTabParam: true,
    isInvalid: true,
  })
  assert.deepEqual(readTabFromSearch('?tab='), {
    tab: 'mandala',
    hasTabParam: true,
    isInvalid: true,
  })
})

test('buildTabUrl writes ?tab=<id> while preserving unrelated query params and hash', () => {
  assert.equal(
    buildTabUrl({ pathname: '/', search: '', hash: '' }, 'lineages'),
    '/?tab=lineages'
  )
  assert.equal(
    buildTabUrl({ pathname: '/codex', search: '?foo=1&tab=codex&bar=2', hash: '#top' }, 'reading'),
    '/codex?foo=1&tab=reading&bar=2#top'
  )
  assert.equal(
    buildTabUrl({ pathname: '/', search: '?tab=invalid&keep=yes', hash: '' }, 'invalid'),
    '/?tab=mandala&keep=yes'
  )
})
