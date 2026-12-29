import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const vercelConfig = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))

function getDocumentHeadersMap() {
  const documentRule = (vercelConfig.headers || []).find(
    rule => rule.source === '/((?!assets/|api/).*)'
  )
  assert.ok(documentRule, 'vercel.json must define the /((?!assets/|api/).*) header rule')
  return Object.fromEntries(
    (documentRule.headers || []).map(h => [String(h.key).toLowerCase(), String(h.value)])
  )
}

function parseDirectives(headerValue) {
  const map = new Map()
  for (const part of headerValue.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const [name, ...values] = trimmed.split(/\s+/)
    map.set(name.toLowerCase(), values)
  }
  return map
}

test('vercel.json preserves existing cache-control and /phone redirect', () => {
  const headers = getDocumentHeadersMap()
  assert.equal(headers['cache-control'], 'public, max-age=0, must-revalidate')

  const phoneRedirect = (vercelConfig.redirects || []).find(r => r.source === '/phone')
  assert.ok(phoneRedirect, 'vercel.json must keep the /phone redirect active')
  assert.equal(phoneRedirect.destination, '/')
})

test('vercel.json defines baseline HTTP security headers on /((?!assets/|api/).*)', () => {
  const headers = getDocumentHeadersMap()

  assert.equal(headers['x-content-type-options'], 'nosniff')
  assert.equal(headers['x-frame-options'], 'SAMEORIGIN')
  assert.ok(
    ['no-referrer', 'strict-origin-when-cross-origin'].includes(headers['referrer-policy']),
    `Referrer-Policy must prevent souvenir query leakage, got: ${headers['referrer-policy']}`
  )
  assert.ok(headers['content-security-policy'], 'Content-Security-Policy header must be set')
  assert.ok(headers['permissions-policy'], 'Permissions-Policy header must be set')
})

test('vercel.json Content-Security-Policy allows app and Google Fonts while blocking framing and injection', () => {
  const headers = getDocumentHeadersMap()
  const csp = parseDirectives(headers['content-security-policy'])

  assert.deepEqual(csp.get('default-src'), ["'self'"])
  assert.deepEqual(csp.get('script-src'), ["'self'"])
  assert.deepEqual(csp.get('style-src'), ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'])
  assert.deepEqual(csp.get('font-src'), ["'self'", 'https://fonts.gstatic.com', 'data:'])
  assert.deepEqual(csp.get('img-src'), ["'self'", 'data:', 'blob:'])
  assert.deepEqual(csp.get('connect-src'), ["'self'"])
  assert.deepEqual(csp.get('base-uri'), ["'self'"])
  assert.deepEqual(csp.get('object-src'), ["'none'"])
  assert.deepEqual(csp.get('frame-ancestors'), ["'self'"])
})

test('vercel.json Permissions-Policy disables unused sensors and preserves WebUSB/WebSerial for thermal printing', () => {
  const headers = getDocumentHeadersMap()
  const policy = headers['permissions-policy']

  assert.match(policy, /\bcamera=\(\)/)
  assert.match(policy, /\bmicrophone=\(\)/)
  assert.match(policy, /\bgeolocation=\(\)/)
  assert.match(policy, /\busb=\(self\)/)
  assert.match(policy, /\bserial=\(self\)/)
})
