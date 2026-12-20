import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isPhoneRoute, PHONE_DOCUMENT_TITLE } from '../src/phone-route.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('isPhoneRoute matches /phone and /phone/ paths without false positives', () => {
  assert.equal(isPhoneRoute('/phone'), true)
  assert.equal(isPhoneRoute('/phone/'), true)
  assert.equal(isPhoneRoute('/phone/reading'), true)

  assert.equal(isPhoneRoute('/'), false)
  assert.equal(isPhoneRoute('/phonetics'), false)
  assert.equal(isPhoneRoute('/app/phone'), false)
  assert.equal(isPhoneRoute(''), false)
  assert.equal(isPhoneRoute(null), false)
  assert.ok(PHONE_DOCUMENT_TITLE.includes('Phone'))
})

test('vercel.json rewrites /phone and /phone/ to /index.html without redirecting to /', () => {
  const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
  const phoneRedirects = (config.redirects || []).filter((r) => r.source === '/phone' || r.source === '/phone/')
  assert.equal(phoneRedirects.length, 0, 'vercel.json must not redirect /phone to /')

  assert.ok(Array.isArray(config.rewrites), 'vercel.json should configure rewrites')
  assert.ok(
    config.rewrites.some((r) => r.source === '/phone' && r.destination === '/index.html'),
    'vercel.json must rewrite /phone to /index.html'
  )
  assert.ok(
    config.rewrites.some((r) => r.source === '/phone/(.*)' && r.destination === '/index.html'),
    'vercel.json must rewrite /phone/* to /index.html'
  )
})

test('package.json build pipeline retires build-phone-bundle.js and monolithic shell artifacts', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.ok(!pkg.scripts['build:bundle'], 'build:bundle script should be retired')
  assert.ok(!pkg.scripts.build.includes('build:bundle'), 'default build must not invoke build:bundle')
  assert.ok(!pkg.scripts.build.includes('build-phone-bundle'), 'default build must not invoke build-phone-bundle.js')

  assert.equal(existsSync(join(root, 'phone-shell/shell.html')), false, 'phone-shell/shell.html should be retired')
  assert.equal(existsSync(join(root, 'dist-phone/canvas-component.patched.html')), false, 'canvas-component.patched.html should be retired')
  assert.equal(existsSync(join(root, 'scripts/build-phone-bundle.js')), false, 'build-phone-bundle.js should be retired')
})
