import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const bundlePath = join(root, 'public/phone/index.html')

const MAX_RAW_BYTES = 2.5 * 1024 * 1024
const MAX_GZIP_BYTES = 2.0 * 1024 * 1024

function ensureBundle() {
  if (!existsSync(bundlePath)) {
    execFileSync('node', [join(root, 'scripts/build-phone-bundle.js')], { cwd: root })
  }
  return readFileSync(bundlePath)
}

function bundlerSection(html, type) {
  const match = new RegExp(`<script type="__bundler/${type}"[^>]*>([\\s\\S]*?)</script>`).exec(html)
  assert.ok(match, `missing __bundler/${type} script block`)
  return match[1]
}

test('public/phone/index.html stays under 2.5 MB raw and 2.0 MB gzipped', () => {
  const buf = ensureBundle()
  const rawBytes = buf.length
  const gzipBytes = gzipSync(buf, { level: 9 }).length

  assert.ok(
    rawBytes < MAX_RAW_BYTES,
    `expected public/phone/index.html raw size (${rawBytes} B) to be under ${MAX_RAW_BYTES} B`,
  )
  assert.ok(
    gzipBytes < MAX_GZIP_BYTES,
    `expected public/phone/index.html gzipped size (${gzipBytes} B) to be under ${MAX_GZIP_BYTES} B`,
  )
})

test('__bundler/template and __bundler/manifest parse cleanly and use image/webp for the Threshold splash', () => {
  const html = ensureBundle().toString('utf8')

  const template = JSON.parse(bundlerSection(html, 'template'))
  assert.equal(typeof template, 'string', '__bundler/template should decode to a string')
  assert.ok(template.length > 0, '__bundler/template should be non-empty')

  const manifest = JSON.parse(bundlerSection(html, 'manifest'))
  assert.ok(manifest && typeof manifest === 'object' && !Array.isArray(manifest), '__bundler/manifest should decode to an object')

  const splashMatch = /data-screen-label="Threshold"[\s\S]*?<img\b[^>]*\bsrc="([^"]+)"/.exec(template)
  assert.ok(splashMatch, 'Threshold screen should declare a splash <img>')
  const splashUuid = splashMatch[1]

  const entry = manifest[splashUuid]
  assert.ok(entry, `manifest should contain an entry for Threshold splash UUID ${splashUuid}`)
  assert.equal(entry.mime, 'image/webp', 'Threshold splash manifest entry should use image/webp')
  assert.equal(entry.compressed, false, 'WebP splash entry should not be double-compressed')
  assert.equal(typeof entry.data, 'string', 'Threshold splash data should be a base64 string')
  assert.ok(entry.data.length > 0, 'Threshold splash base64 data should be non-empty')

  const decoded = Buffer.from(entry.data, 'base64')
  assert.ok(decoded.length > 12, 'decoded splash image should contain WebP bytes')
  assert.equal(decoded.toString('base64'), entry.data, 'splash data should be valid canonical base64')
  assert.equal(decoded.subarray(0, 4).toString('ascii'), 'RIFF', 'decoded splash image should start with RIFF header')
  assert.equal(decoded.subarray(8, 12).toString('ascii'), 'WEBP', 'decoded splash image should carry WEBP signature')
})
