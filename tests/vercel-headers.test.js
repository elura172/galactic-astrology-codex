import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const vercelConfig = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))

const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable'
const REVALIDATE_CACHE_CONTROL = 'public, max-age=0, must-revalidate'

function matchingHeaderRules(pathname) {
  return (vercelConfig.headers || []).filter(rule => new RegExp(`^${rule.source}$`).test(pathname))
}

function cacheControlValues(pathname) {
  return matchingHeaderRules(pathname).flatMap(rule =>
    (rule.headers || [])
      .filter(header => header.key.toLowerCase() === 'cache-control')
      .map(header => header.value),
  )
}

test('vercel.json preserves build, function, and redirect settings without a catch-all header rule', () => {
  assert.equal(vercelConfig.fluid, true)
  assert.equal(vercelConfig.buildCommand, 'npm run build')
  assert.equal(vercelConfig.outputDirectory, 'dist')
  assert.equal(vercelConfig.functions?.['api/ephemeris.js']?.maxDuration, 30)
  assert.equal(vercelConfig.functions?.['api/synthesize.js']?.maxDuration, 240)
  assert.equal(vercelConfig.functions?.['api/dialogue.js']?.maxDuration, 120)
  assert.ok(Array.isArray(vercelConfig.redirects) && vercelConfig.redirects.length >= 1)
  assert.equal(
    vercelConfig.headers.some(rule => rule.source === '/(.*)'),
    false,
    'vercel.json must not define a catch-all /(.*) cache-control override',
  )
})

test('hashed /assets/* paths match only the immutable cache-control rule', () => {
  const sampleAssets = [
    '/assets/index-vh4e-8mo.js',
    '/assets/index-abc12345.css',
    '/assets/vendor-9f8e7d6c.js',
    '/assets/fonts/glyph-1234abcd.woff2',
  ]

  for (const pathname of sampleAssets) {
    assert.deepEqual(
      cacheControlValues(pathname),
      [IMMUTABLE_CACHE_CONTROL],
      `expected ${pathname} to match only the immutable cache-control rule`,
    )
  }

  const distAssetsDir = join(root, 'dist', 'assets')
  if (existsSync(distAssetsDir)) {
    const builtAssets = readdirSync(distAssetsDir).filter(name => !name.startsWith('.'))
    assert.ok(builtAssets.length > 0, 'dist/assets should contain built assets when present')
    for (const filename of builtAssets) {
      const pathname = `/assets/${filename}`
      assert.deepEqual(
        cacheControlValues(pathname),
        [IMMUTABLE_CACHE_CONTROL],
        `expected built asset ${pathname} to match only the immutable cache-control rule`,
      )
    }
  }
})

test('HTML routes and unhashed public files match only the must-revalidate rule', () => {
  const htmlAndPublicPaths = [
    '/',
    '/index.html',
    '/phone/index.html',
    '/favicon.ico',
    '/robots.txt',
    '/manifest.webmanifest',
  ]

  for (const pathname of htmlAndPublicPaths) {
    assert.deepEqual(
      cacheControlValues(pathname),
      [REVALIDATE_CACHE_CONTROL],
      `expected ${pathname} to match only the must-revalidate cache-control rule`,
    )
  }
})

test('/api/* routes match no vercel.json cache-control override', () => {
  const apiPaths = [
    '/api/geocode',
    '/api/ephemeris',
    '/api/synthesize',
  ]

  for (const pathname of apiPaths) {
    assert.deepEqual(
      matchingHeaderRules(pathname),
      [],
      `expected ${pathname} to match no vercel.json header rules`,
    )
    assert.deepEqual(cacheControlValues(pathname), [])
  }
})
