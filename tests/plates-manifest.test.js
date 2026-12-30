import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GROUPS } from '../src/codex.js'
import { LINEAGE_PLATE_SPECS, REALM_PLATE_SPECS, OG_CARD_SPEC } from '../src/assets/plates/manifest.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PLATES_DIR = path.join(ROOT, 'src', 'assets', 'plates')
const MAX_WEBP_BYTES = 150_000

test('all 12 canonical GROUPS map 1:1 to an optimized archival WebP plate', () => {
  assert.equal(LINEAGE_PLATE_SPECS.length, GROUPS.length, 'must have exactly 12 lineage plates')

  for (let i = 0; i < GROUPS.length; i += 1) {
    const group = GROUPS[i]
    const spec = LINEAGE_PLATE_SPECS[i]
    assert.equal(spec.index, i, `plate index mismatch at ${i}`)
    assert.equal(spec.short, group.short, `face short code mismatch for ${group.lineage}`)
    assert.equal(spec.lineage, group.lineage, `lineage name mismatch at ${i}`)
    assert.equal(spec.gate, group.gate, `gate mismatch for ${group.lineage}`)
    assert.ok(spec.alt.length > 20, `alt description missing for ${spec.file}`)

    const absPath = path.join(PLATES_DIR, spec.file)
    assert.ok(fs.existsSync(absPath), `missing WebP plate on disk: ${spec.file}`)
    const stat = fs.statSync(absPath)
    assert.ok(stat.size > 5_000, `${spec.file} unexpectedly small (${stat.size} bytes)`)
    assert.ok(
      stat.size <= MAX_WEBP_BYTES,
      `${spec.file} exceeds ${MAX_WEBP_BYTES} byte budget (${stat.size} bytes)`
    )

    // Verify RIFF....WEBP header
    const header = fs.readFileSync(absPath).subarray(0, 12)
    assert.equal(header.subarray(0, 4).toString('ascii'), 'RIFF', `${spec.file} invalid RIFF header`)
    assert.equal(header.subarray(8, 12).toString('ascii'), 'WEBP', `${spec.file} invalid WEBP header`)
  }
})

test('all 3 realm editorial plates exist on disk as optimized WebP within byte budget', () => {
  const keys = ['dualMirror', 'verificationAtlas', 'initiatoryWalk']
  for (const key of keys) {
    const spec = REALM_PLATE_SPECS[key]
    assert.ok(spec, `missing REALM_PLATE_SPECS.${key}`)
    const absPath = path.join(PLATES_DIR, spec.file)
    assert.ok(fs.existsSync(absPath), `missing realm WebP plate: ${spec.file}`)
    const stat = fs.statSync(absPath)
    assert.ok(stat.size > 5_000, `${spec.file} unexpectedly small (${stat.size} bytes)`)
    assert.ok(
      stat.size <= MAX_WEBP_BYTES,
      `${spec.file} exceeds ${MAX_WEBP_BYTES} byte budget (${stat.size} bytes)`
    )
    const header = fs.readFileSync(absPath).subarray(0, 12)
    assert.equal(header.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(header.subarray(8, 12).toString('ascii'), 'WEBP')
  }
})

test('src/assets/plates/index.js imports every declared lineage and realm plate', () => {
  const indexSrc = fs.readFileSync(path.join(PLATES_DIR, 'index.js'), 'utf8')
  for (const spec of LINEAGE_PLATE_SPECS) {
    assert.ok(indexSrc.includes(`./${spec.file}`), `index.js must statically import ./${spec.file}`)
  }
  for (const spec of Object.values(REALM_PLATE_SPECS)) {
    assert.ok(indexSrc.includes(`./${spec.file}`), `index.js must statically import ./${spec.file}`)
  }
})

test('public/og-card.png exists with exact 1200x630 PNG dimensions and index.html wires OG/Twitter tags', () => {
  const ogPath = path.join(ROOT, OG_CARD_SPEC.publicPath)
  assert.ok(fs.existsSync(ogPath), `missing OpenGraph card: ${OG_CARD_SPEC.publicPath}`)
  const buf = fs.readFileSync(ogPath)
  assert.ok(
    buf.length <= OG_CARD_SPEC.maxBytes,
    `og-card.png exceeds ${OG_CARD_SPEC.maxBytes} byte budget (${buf.length} bytes)`
  )
  // PNG signature + IHDR width/height at bytes 16..24
  assert.deepEqual(
    [...buf.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    'og-card.png must be a valid PNG'
  )
  const width = buf.readUInt32BE(16)
  const height = buf.readUInt32BE(20)
  assert.equal(width, 1200, `og-card.png width must be 1200 (got ${width})`)
  assert.equal(height, 630, `og-card.png height must be 630 (got ${height})`)

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  assert.ok(html.includes(`property="og:image" content="${OG_CARD_SPEC.url}"`), 'index.html missing og:image')
  assert.ok(html.includes(`name="twitter:image" content="${OG_CARD_SPEC.url}"`), 'index.html missing twitter:image')
  assert.ok(html.includes('property="og:image:width" content="1200"'), 'index.html missing og:image:width')
  assert.ok(html.includes('property="og:image:height" content="630"'), 'index.html missing og:image:height')
})
