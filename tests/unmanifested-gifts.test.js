import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseCodex } from '../src/codex.js'
import { resolveHistoricalSky } from '../src/historical-skies.js'
import { analyzeUnmanifestedGifts } from '../src/unmanifested-gifts.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const glyphs = parseCodex(
  readFileSync(resolve(__dirname, '../codex_of_celestial_glyphs.md'), 'utf8'),
)

test('analyzeUnmanifestedGifts identifies pure Earth/Solar divergence on Van Gogh', () => {
  const geo = resolveHistoricalSky('vangogh', glyphs, 'geocentric')
  const helio = resolveHistoricalSky('vangogh', glyphs, 'heliocentric')

  const result = analyzeUnmanifestedGifts({
    glyphs,
    earthPlacements: geo.glyphPlacements,
    earthMajors: geo.majorPlacements,
    solarPlacements: helio.glyphPlacements,
    solarMajors: helio.majorPlacements,
    silentCourts: [{ body: { name: 'Saturn', symbol: '♄', command: '699' } }],
    silentGates: [{ gate: 4, name: 'Threshold', phase: 'Crossing', lineage: 'Orion' }],
    activePerspective: 'geocentric',
  })

  assert.ok(result)
  assert.equal(result.frameProfile.mode, 'pure-divergence')
  assert.equal(result.crossFrameAnchors.length, 0)
  assert.ok(
    result.solarOnlyGifts.some(
      (g) => g.glyph === 'Leonardo' && g.planet === 'Neptune' && g.absentFromOppositeFrame,
    ),
  )
  assert.ok(
    result.earthOnlyGifts.some(
      (g) => g.glyph === 'Sophia' && g.planet === 'Sun' && g.absentFromOppositeFrame,
    ),
  )
  assert.equal(result.quietSpaces.silentPlanets.length, 1)
  assert.equal(result.quietSpaces.quietGates.length, 1)

  for (const gift of [...result.solarOnlyGifts, ...result.earthOnlyGifts]) {
    assert.ok(gift.rawOrb <= 1.0 && gift.tier === 'exact')
  }
})

test('analyzeUnmanifestedGifts deduplicates Seam Voices and enforces unrounded <=1.0° threshold', () => {
  for (const id of ['kahlo', 'curie', 'ramanujan', 'bowie']) {
    const geo = resolveHistoricalSky(id, glyphs, 'geocentric')
    const helio = resolveHistoricalSky(id, glyphs, 'heliocentric')
    const result = analyzeUnmanifestedGifts({
      glyphs,
      earthPlacements: geo.glyphPlacements,
      earthMajors: geo.majorPlacements,
      solarPlacements: helio.glyphPlacements,
      solarMajors: helio.majorPlacements,
    })

    assert.ok(result)
    // Unique physical body per planet in cross-frame anchors
    const anchorKeys = new Set()
    for (const a of result.crossFrameAnchors) {
      assert.ok(!anchorKeys.has(a.key), `Duplicate anchor ${a.key} in ${id}`)
      anchorKeys.add(a.key)
    }

    // No >1.0° contact may slip into exact frame-only gifts unless working fallback is explicitly flagged
    if (!result.solarOnlyFallback) {
      for (const g of result.solarOnlyGifts) {
        assert.ok(
          g.rawOrb <= 1.0 && g.tier === 'exact',
          `Solar gift orb > 1.0 in ${id}: ${g.rawOrb}`,
        )
      }
    }
    if (!result.earthOnlyFallback) {
      for (const g of result.earthOnlyGifts) {
        assert.ok(
          g.rawOrb <= 1.0 && g.tier === 'exact',
          `Earth gift orb > 1.0 in ${id}: ${g.rawOrb}`,
        )
      }
    }
  }

  // Frida Kahlo holds 9 unique-body cross-frame locks (Eurydike & Anubis seam voices deduplicated)
  const kahloGeo = resolveHistoricalSky('kahlo', glyphs, 'geocentric')
  const kahloHelio = resolveHistoricalSky('kahlo', glyphs, 'heliocentric')
  const kahlo = analyzeUnmanifestedGifts({
    glyphs,
    earthPlacements: kahloGeo.glyphPlacements,
    earthMajors: kahloGeo.majorPlacements,
    solarPlacements: kahloHelio.glyphPlacements,
    solarMajors: kahloHelio.majorPlacements,
  })
  assert.equal(kahlo.frameProfile.mode, 'dual-locked')
  assert.equal(kahlo.counts.anchors, 9)
})

test('analyzeUnmanifestedGifts returns null cleanly when placements are incomplete', () => {
  assert.equal(analyzeUnmanifestedGifts({ glyphs, earthPlacements: new Map() }), null)
})
