import test from 'node:test'
import assert from 'node:assert/strict'

import authHandler from '../api/auth.js'
import chartsHandler from '../api/charts.js'
import dialogueHandler from '../api/dialogue.js'
import synthesizeHandler from '../api/synthesize.js'
import checkoutHandler from '../api/stripe/checkout.js'
import webhookHandler from '../api/stripe/webhook.js'
import sessionHandler from '../api/stripe/session.js'

import { createMemoryStore, setStoreOverride } from '../server/db.js'
import { setStripeOverride } from '../server/stripe.js'
import { setAlchemistOverride } from '../server/ai-alchemist.js'
import { sendAuthEmail } from '../server/auth.js'
import { setTurnstileOverride, verifyTurnstileToken } from '../server/turnstile.js'

function mockRes() {
  const headers = {}
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v
    },
    getHeader(k) {
      return headers[k.toLowerCase()]
    },
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
}

function extractCookieHeader(res) {
  const raw = res.headers['set-cookie']
  if (!raw) return ''
  const list = Array.isArray(raw) ? raw : [raw]
  return list.map(c => c.split(';')[0]).join('; ')
}

const SAMPLE_PACKET = {
  perspective: 'geocentric',
  skyMode: 'birth',
  braidLineageName: 'Sirius',
  echoLineageName: 'Lyra',
  synthesizedCourts: [],
  eclipticLattice: [],
  tightConjunctions: [],
  workingConjunctions: [],
}

const SAMPLE_STAGE2 = {
  ok: true,
  stage: 2,
  provider: 'gemini',
  model: 'gemini-2.5-pro',
  generatedAt: '2026-12-29T00:00:00.000Z',
  synthesis: {
    richFinalSentence: 'A luminous thesis grounded in measured celestial ironwork.',
    alchemicalCrucible: 'Your primary courts and decagonal lattice fuse into a single disciplined instrument.',
    starlineSeedVow: 'I am a carrier of lucid, unhurried architectural truth.',
    courts: [],
    lattice: [],
    tightConjunctions: [],
    workingConjunctions: [],
    dualMirrorBridge: 'Earth vessel and Solar root hold a clean mirror across frames.',
    followUpThreads: [],
  },
}

test('passwordless OTP auth round-trip, single-use token, and logout', async () => {
  const store = createMemoryStore()
  setStoreOverride(store)
  const prevResend = process.env.RESEND_API_KEY
  const prevVercel = process.env.VERCEL
  delete process.env.RESEND_API_KEY
  delete process.env.VERCEL

  try {
    // 1. Request OTP
    const req1 = {
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test' },
      body: { action: 'request-otp', email: 'seeker@example.com' },
    }
    const res1 = mockRes()
    await authHandler(req1, res1)
    assert.equal(res1.statusCode, 200)
    assert.equal(res1.body.ok, true)
    assert.match(res1.body.devCode, /^\d{6}$/)

    // 2. Verify OTP
    const req2 = {
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test' },
      body: { action: 'verify', email: 'seeker@example.com', code: res1.body.devCode },
    }
    const res2 = mockRes()
    await authHandler(req2, res2)
    assert.equal(res2.statusCode, 200)
    assert.equal(res2.body.authenticated, true)
    assert.equal(res2.body.user.email, 'seeker@example.com')
    const cookie = extractCookieHeader(res2)
    assert.ok(cookie.includes('codex_session='))

    // 3. Reusing the same OTP must fail
    const resReuse = mockRes()
    await authHandler(req2, resReuse)
    assert.equal(resReuse.statusCode, 401)

    // 4. GET /api/auth returns signed-in session
    const resMe = mockRes()
    await authHandler({ method: 'GET', headers: { cookie } }, resMe)
    assert.equal(resMe.statusCode, 200)
    assert.equal(resMe.body.authenticated, true)
    assert.equal(resMe.body.credits, 0)

    // 5. Logout clears session
    const resLogout = mockRes()
    await authHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { action: 'logout' },
    }, resLogout)
    assert.equal(resLogout.statusCode, 200)

    const resAfter = mockRes()
    await authHandler({ method: 'GET', headers: { cookie } }, resAfter)
    assert.equal(resAfter.body.authenticated, false)
  } finally {
    setStoreOverride(null)
    if (prevResend !== undefined) process.env.RESEND_API_KEY = prevResend
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel
  }
})

test('Stripe checkout (dynamic payment methods), idempotent webhook, guest session claim, gated synthesis, vault & dialogue', async () => {
  const store = createMemoryStore()
  setStoreOverride(store)

  let createdSessionParams = null
  const fakeSession = {
    id: 'cs_test_123456',
    url: 'https://checkout.stripe.com/c/pay/cs_test_123456',
    payment_status: 'paid',
    customer: 'cus_test_1',
    customer_details: { email: 'guest@example.com' },
    metadata: { sku: 'bundle3', credits: '3', chartKey: 'chart_abc_1990' },
  }

  setStripeOverride({
    checkout: {
      sessions: {
        async create(params) {
          createdSessionParams = params
          return fakeSession
        },
        async retrieve(id) {
          assert.equal(id, fakeSession.id)
          return fakeSession
        },
      },
    },
    webhooks: {
      constructEvent(rawBody, sig, secret) {
        assert.equal(sig, 't=1,v1=valid')
        assert.equal(secret, 'whsec_test')
        return JSON.parse(rawBody.toString('utf8'))
      },
    },
  })

  let llmShouldFail = false
  let llmCalls = 0
  setAlchemistOverride({
    async runStage2Alchemist() {
      llmCalls += 1
      if (llmShouldFail) throw new Error('Simulated upstream LLM outage')
      return SAMPLE_STAGE2
    },
    async runChartDialogueTurn({ question }) {
      return {
        ok: true,
        content: `Grounded reflection on "${question}" across your measured Courts and Lattice.`,
        provider: 'gemini',
        model: 'gemini-2.5-pro',
      }
    },
  })

  const prevWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  const prevGeminiKey = process.env.GEMINI_API_KEY
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test'
  process.env.GEMINI_API_KEY = 'test-key'

  try {
    // 1. Checkout creates session without payment_method_types
    const resCheckout = mockRes()
    await checkoutHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test' },
      body: { sku: 'bundle3', chartKey: 'chart_abc_1990' },
    }, resCheckout)
    assert.equal(resCheckout.statusCode, 200)
    assert.equal(resCheckout.body.sessionId, 'cs_test_123456')
    assert.equal('payment_method_types' in createdSessionParams, false)

    // 2. Webhook fulfills paid session idempotently
    const webhookEvent = {
      id: 'evt_test_1',
      type: 'checkout.session.completed',
      data: { object: fakeSession },
    }
    const resWh1 = mockRes()
    await webhookHandler({
      method: 'POST',
      headers: { 'stripe-signature': 't=1,v1=valid' },
      rawBody: Buffer.from(JSON.stringify(webhookEvent), 'utf8'),
    }, resWh1)
    assert.equal(resWh1.statusCode, 200)
    assert.equal(resWh1.body.received, 'checkout.session.completed')

    // Duplicate webhook event is safely ignored
    const resWh2 = mockRes()
    await webhookHandler({
      method: 'POST',
      headers: { 'stripe-signature': 't=1,v1=valid' },
      rawBody: Buffer.from(JSON.stringify(webhookEvent), 'utf8'),
    }, resWh2)
    assert.equal(resWh2.statusCode, 200)
    assert.equal(resWh2.body.duplicate, true)

    // 3. Guest session claim auto-signs in guest buyer with 2 remaining credits (3 - 1 unlocked chart)
    const resClaim = mockRes()
    await sessionHandler({
      method: 'GET',
      headers: {},
      query: { session_id: 'cs_test_123456' },
    }, resClaim)
    assert.equal(resClaim.statusCode, 200)
    assert.equal(resClaim.body.paid, true)
    assert.equal(resClaim.body.user.email, 'guest@example.com')
    assert.equal(resClaim.body.credits, 2)
    assert.equal(resClaim.body.unlocks.length, 1)
    const cookie = extractCookieHeader(resClaim)
    assert.ok(cookie.includes('codex_session='))

    // 4. Unauthenticated synthesis returns 401
    const resUnauth = mockRes()
    await synthesizeHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test' },
      body: { chartKey: 'chart_abc_1990', packet: SAMPLE_PACKET },
    }, resUnauth)
    assert.equal(resUnauth.statusCode, 401)

    // 5. Unlocked chart generates Stage-2 Geo, persists, and serves from DB on repeat
    const resGeo1 = mockRes()
    await synthesizeHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_abc_1990', packet: SAMPLE_PACKET },
    }, resGeo1)
    assert.equal(resGeo1.statusCode, 200)
    assert.equal(llmCalls, 1)

    const resGeoCached = mockRes()
    await synthesizeHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_abc_1990', packet: SAMPLE_PACKET },
    }, resGeoCached)
    assert.equal(resGeoCached.statusCode, 200)
    assert.equal(resGeoCached.body.cached, true)
    assert.equal(llmCalls, 1)

    // 6. Companion Solar frame on same unlocked chart costs 0 extra credits — even with "|heliocentric|NASA/JPL Horizons" suffix
    const resHelio = mockRes()
    await synthesizeHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_abc_1990|heliocentric|NASA/JPL Horizons', packet: { ...SAMPLE_PACKET, perspective: 'heliocentric' } },
    }, resHelio)
    assert.equal(resHelio.statusCode, 200)
    assert.equal(resHelio.body.credits, 2)

    // 7. Re-improvise works once, then returns 403
    const resRe1 = mockRes()
    await synthesizeHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_abc_1990', packet: SAMPLE_PACKET, bypassCache: true },
    }, resRe1)
    assert.equal(resRe1.statusCode, 200)
    assert.equal(resRe1.body.reimproviseRemaining, 0)

    const resRe2 = mockRes()
    await synthesizeHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_abc_1990', packet: SAMPLE_PACKET, bypassCache: true },
    }, resRe2)
    assert.equal(resRe2.statusCode, 403)

    // 8. Failed LLM call on a new chart NEVER burns a credit
    llmShouldFail = true
    const resFail = mockRes()
    await synthesizeHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_brand_new', packet: SAMPLE_PACKET },
    }, resFail)
    assert.equal(resFail.statusCode, 502)
    const userAfterFail = await store.findOrCreateUser('guest@example.com')
    assert.equal(await store.getCreditBalance(userAfterFail.id), 2)
    llmShouldFail = false

    // 9. Saved Chart Vault upsert, list, and one-click hard-delete
    const resSave = mockRes()
    await chartsHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_abc_1990', label: 'My Natal Sky', skyMode: 'birth', birthParams: { date: '1990-06-15' } },
    }, resSave)
    assert.equal(resSave.statusCode, 200)
    const chartId = resSave.body.chart.id

    const resList = mockRes()
    await chartsHandler({ method: 'GET', headers: { cookie } }, resList)
    assert.equal(resList.statusCode, 200)
    assert.equal(resList.body.charts.length, 1)
    assert.equal(resList.body.charts[0].unlocked, true)

    const resDel = mockRes()
    await chartsHandler({
      method: 'DELETE',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      query: { id: chartId },
    }, resDel)
    assert.equal(resDel.statusCode, 200)

    // 10. Interactive Follow-Up Dialogue meters 10 turns & persists history
    const resAsk = mockRes()
    await dialogueHandler({
      method: 'POST',
      headers: { host: 'codex.test', origin: 'https://codex.test', cookie },
      body: { chartKey: 'chart_abc_1990', question: 'How does my Mars court act?', packet: SAMPLE_PACKET },
    }, resAsk)
    assert.equal(resAsk.statusCode, 200)
    assert.equal(resAsk.body.followupsRemaining, 9)
    assert.match(resAsk.body.assistantMessage.content, /Mars court/)

    const resHistory = mockRes()
    await dialogueHandler({
      method: 'GET',
      headers: { cookie },
      query: { chartKey: 'chart_abc_1990' },
    }, resHistory)
    assert.equal(resHistory.statusCode, 200)
    assert.equal(resHistory.body.messages.length, 2)
    assert.equal(resHistory.body.followupsRemaining, 9)
  } finally {
    setStoreOverride(null)
    setStripeOverride(null)
    setAlchemistOverride(null)
    if (prevWebhookSecret !== undefined) process.env.STRIPE_WEBHOOK_SECRET = prevWebhookSecret
    else delete process.env.STRIPE_WEBHOOK_SECRET
    if (prevGeminiKey !== undefined) process.env.GEMINI_API_KEY = prevGeminiKey
    else delete process.env.GEMINI_API_KEY
  }
})

test('Cloudflare Email Sending sends both html and text via REST API', async () => {
  const prevToken = process.env.CLOUDFLARE_EMAIL_TOKEN
  const prevAccount = process.env.CLOUDFLARE_ACCOUNT_ID
  const prevFrom = process.env.EMAIL_FROM
  const prevFetch = globalThis.fetch

  process.env.CLOUDFLARE_EMAIL_TOKEN = 'cf_test_token'
  process.env.CLOUDFLARE_ACCOUNT_ID = 'acct_123'
  process.env.EMAIL_FROM = 'Galactic Astrology Codex <oracle@skyglyph.net>'

  let captured = null
  globalThis.fetch = async (url, init) => {
    captured = { url, init, body: JSON.parse(init.body) }
    return {
      ok: true,
      status: 200,
      async json() {
        return { success: true, result: { message_id: '<msg-1@skyglyph.net>', delivered: ['elura@example.com'] } }
      },
    }
  }

  try {
    const out = await sendAuthEmail({
      to: 'elura@example.com',
      code: '424242',
      magicUrl: 'https://skyglyph.net/?auth_token=abc',
    })
    assert.equal(out.provider, 'cloudflare-email-sending')
    assert.equal(out.messageId, '<msg-1@skyglyph.net>')
    assert.equal(captured.url, 'https://api.cloudflare.com/client/v4/accounts/acct_123/email/sending/send')
    assert.equal(captured.init.headers.Authorization, 'Bearer cf_test_token')
    assert.equal(captured.body.from, 'Galactic Astrology Codex <oracle@skyglyph.net>')
    assert.equal(captured.body.to, 'elura@example.com')
    assert.ok(captured.body.html.includes('424242'))
    assert.ok(captured.body.text.includes('424242'))
  } finally {
    globalThis.fetch = prevFetch
    if (prevToken !== undefined) process.env.CLOUDFLARE_EMAIL_TOKEN = prevToken
    else delete process.env.CLOUDFLARE_EMAIL_TOKEN
    if (prevAccount !== undefined) process.env.CLOUDFLARE_ACCOUNT_ID = prevAccount
    else delete process.env.CLOUDFLARE_ACCOUNT_ID
    if (prevFrom !== undefined) process.env.EMAIL_FROM = prevFrom
    else delete process.env.EMAIL_FROM
  }
})

test('Turnstile siteverify enforces success, action, and hostname allowlist, gating OTP and Stripe checkout', async () => {
  const prevSecret = process.env.TURNSTILE_SECRET
  const prevHosts = process.env.TURNSTILE_HOSTNAMES
  const prevFetch = globalThis.fetch

  process.env.TURNSTILE_SECRET = 'ts_secret_test'
  process.env.TURNSTILE_HOSTNAMES = 'skyglyph.net,www.skyglyph.net'

  let mockResponse = { success: true, action: 'login_otp', hostname: 'skyglyph.net' }
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify')
    assert.equal(init.method, 'POST')
    return {
      ok: true,
      status: 200,
      async json() { return mockResponse },
    }
  }

  try {
    // 1. Valid token + matching action + approved hostname succeeds
    const okRes = await verifyTurnstileToken({
      token: 'valid-token-123',
      expectedAction: 'login_otp',
      request: { headers: { 'cf-connecting-ip': '203.0.113.1' } },
    })
    assert.equal(okRes.ok, true)

    // 2. Wrong action fails closed
    mockResponse = { success: true, action: 'checkout_start', hostname: 'skyglyph.net' }
    const wrongAction = await verifyTurnstileToken({ token: 'tok', expectedAction: 'login_otp', request: {} })
    assert.equal(wrongAction.ok, false)

    // 3. Unapproved hostname (e.g. localhost in prod) fails closed
    mockResponse = { success: true, action: 'login_otp', hostname: 'localhost' }
    const wrongHost = await verifyTurnstileToken({ token: 'tok', expectedAction: 'login_otp', request: {} })
    assert.equal(wrongHost.ok, false)

    // 4. Empty token fails closed
    const missingTok = await verifyTurnstileToken({ token: '', expectedAction: 'login_otp', request: {} })
    assert.equal(missingTok.ok, false)

    // 5. Endpoint gates return 403 when Turnstile fails
    const store = createMemoryStore()
    setStoreOverride(store)
    setTurnstileOverride(async () => ({ ok: false, error: 'Human verification failed.' }))

    const resOtp = mockRes()
    await authHandler({
      method: 'POST',
      headers: { host: 'skyglyph.net', origin: 'https://skyglyph.net' },
      body: { action: 'request-otp', email: 'bot@example.com' },
    }, resOtp)
    assert.equal(resOtp.statusCode, 403)
    assert.equal(resOtp.body.code, 'TURNSTILE_FAILED')
  } finally {
    setStoreOverride(null)
    setTurnstileOverride(null)
    globalThis.fetch = prevFetch
    if (prevSecret !== undefined) process.env.TURNSTILE_SECRET = prevSecret
    else delete process.env.TURNSTILE_SECRET
    if (prevHosts !== undefined) process.env.TURNSTILE_HOSTNAMES = prevHosts
    else delete process.env.TURNSTILE_HOSTNAMES
  }
})
