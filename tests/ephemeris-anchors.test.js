import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import anchors from '../src/ephemeris-anchors.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from '../src/chart.js'
import { parseCodex } from '../src/codex.js'
import { uniqueMeasuredBodies } from '../src/sky.js'

const VALID_EPOCHS = new Set(['j2000', 'y1990', 'y2026', 'h1990', 'h2026'])
const codexMarkdown = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMarkdown)

test('ephemeris-anchors exports a well-formed table of numeric [longitude, latitude] tuples', () => {
  assert.equal(typeof anchors, 'object')
  assert.ok(anchors !== null)

  const commands = Object.keys(anchors)
  assert.ok(commands.length >= 100, `expected at least 100 anchored bodies, got ${commands.length}`)

  for (const cmd of commands) {
    const entry = anchors[cmd]
    assert.equal(typeof entry, 'object', `anchor entry for ${cmd} must be an object`)
    const epochs = Object.keys(entry)
    assert.ok(epochs.length > 0, `anchor entry for ${cmd} must have at least one epoch`)

    for (const epoch of epochs) {
      assert.ok(VALID_EPOCHS.has(epoch), `unexpected epoch key "${epoch}" on command "${cmd}"`)
      const coords = entry[epoch]
      assert.ok(Array.isArray(coords) && coords.length === 2, `${cmd}.${epoch} must be a 2-tuple`)
      const [lon, lat] = coords
      assert.ok(Number.isFinite(lon) && lon >= 0 && lon < 360, `${cmd}.${epoch} longitude out of [0, 360): ${lon}`)
      assert.ok(Number.isFinite(lat) && lat >= -90 && lat <= 90, `${cmd}.${epoch} latitude out of [-90, 90]: ${lat}`)
    }
  }
})

test('all geocentric and heliocentric major bodies have complete canonical anchor epochs', () => {
  for (const body of MAJOR_BODIES) {
    const rec = anchors[body.command]
    assert.ok(rec, `missing anchor record for geocentric major body ${body.name} (${body.command})`)
    for (const epoch of ['j2000', 'y1990', 'y2026']) {
      assert.ok(Array.isArray(rec[epoch]), `missing ${epoch} anchor for ${body.name} (${body.command})`)
    }
  }

  for (const body of HELIOCENTRIC_MAJOR_BODIES) {
    const rec = anchors[body.command]
    assert.ok(rec, `missing anchor record for heliocentric major body ${body.name} (${body.command})`)
    for (const epoch of ['h1990', 'h2026']) {
      assert.ok(Array.isArray(rec[epoch]), `missing ${epoch} anchor for ${body.name} (${body.command})`)
    }
  }
})

test('canonical codex measured bodies are anchored in ephemeris-anchors', () => {
  const bodies = uniqueMeasuredBodies(glyphs)
  assert.ok(bodies.length > 90)
  const anchoredCount = bodies.filter(b => Boolean(anchors[b.command])).length
  assert.equal(anchoredCount, bodies.length, 'every unique measured codex body should have an anchor record')
})
