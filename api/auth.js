import { isDatabaseConfigured, getStore } from '../server/db.js'
import {
  buildAccountSnapshot,
  createUserSession,
  destroyUserSession,
  getAuthenticatedUser,
  hashSecret,
  isValidEmail,
  issueOtpAndMagicLink,
} from '../server/auth.js'
import { getBaseOrigin, isSameOrigin, parseJsonBody, respondJson } from '../server/http.js'
import { verifyTurnstileToken } from '../server/turnstile.js'

const OTP_WINDOW_MS = 10 * 60_000
const OTP_LIMIT = 6
const otpBuckets = new Map()

function otpLimited(request, email) {
  const now = Date.now()
  const ip = String(request.headers?.['x-forwarded-for'] || 'unknown').split(',')[0].trim()
  const key = `${ip}|${String(email || '').toLowerCase()}`
  const bucket = otpBuckets.get(key)
  if (bucket && now - bucket.start < OTP_WINDOW_MS && bucket.count >= OTP_LIMIT) return true
  otpBuckets.set(key, !bucket || now - bucket.start >= OTP_WINDOW_MS ? { start: now, count: 1 } : { ...bucket, count: bucket.count + 1 })
  if (otpBuckets.size > 2000) {
    for (const [k, v] of otpBuckets) if (now - v.start >= OTP_WINDOW_MS) otpBuckets.delete(k)
  }
  return false
}

export default async function handler(request, response) {
  if (!isDatabaseConfigured()) {
    if (request.method === 'GET') {
      return respondJson(response, 200, {
        ok: true,
        configured: false,
        authenticated: false,
        user: null,
        credits: 0,
        unlocks: [],
      })
    }
    return respondJson(response, 503, { ok: false, error: 'Account vault is not configured for this deployment.' })
  }

  if (request.method === 'GET') {
    try {
      const user = await getAuthenticatedUser(request)
      const snapshot = await buildAccountSnapshot(user)
      return respondJson(response, 200, { ok: true, configured: true, ...snapshot })
    } catch (err) {
      return respondJson(response, 500, { ok: false, error: err.message || 'Could not load session.' })
    }
  }

  if (request.method !== 'POST') {
    return respondJson(response, 405, { ok: false, error: 'Method not allowed.' })
  }
  if (!isSameOrigin(request)) {
    return respondJson(response, 403, { ok: false, error: 'Cross-origin auth requests are not allowed.' })
  }

  const body = parseJsonBody(request)
  if (!body) return respondJson(response, 400, { ok: false, error: 'Invalid JSON request body.' })

  const action = String(body.action || '')

  if (action === 'logout') {
    await destroyUserSession(request, response)
    return respondJson(response, 200, { ok: true, authenticated: false })
  }

  if (action === 'request-otp') {
    const email = String(body.email || '').trim().toLowerCase()
    if (!isValidEmail(email)) {
      return respondJson(response, 400, { ok: false, error: 'Please enter a valid email address.' })
    }
    const turnstileCheck = await verifyTurnstileToken({
      token: body.turnstileToken || body['cf-turnstile-response'],
      expectedAction: 'login_otp',
      request,
    })
    if (!turnstileCheck.ok) {
      return respondJson(response, 403, { ok: false, code: 'TURNSTILE_FAILED', error: turnstileCheck.error })
    }
    if (otpLimited(request, email)) {
      return respondJson(response, 429, { ok: false, error: 'Too many sign-in codes requested. Please wait a few minutes.' })
    }
    try {
      const result = await issueOtpAndMagicLink({ email, baseOrigin: getBaseOrigin(request) })
      return respondJson(response, 200, {
        ok: true,
        sent: true,
        expiresAt: result.expiresAt,
        ...(result.devCode ? { devCode: result.devCode } : {}),
      })
    } catch (err) {
      return respondJson(response, 502, { ok: false, error: err.message || 'Could not deliver sign-in email.' })
    }
  }

  if (action === 'verify') {
    const store = getStore()
    let verified = null

    if (body.token) {
      verified = await store.consumeAuthTokenByMagicHash(hashSecret(String(body.token).trim()))
    } else if (body.email && body.code) {
      const email = String(body.email).trim().toLowerCase()
      const code = String(body.code).trim()
      if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
        return respondJson(response, 400, { ok: false, error: 'Enter your email and 6-digit code.' })
      }
      verified = await store.consumeAuthTokenByCode(email, hashSecret(code))
    } else {
      return respondJson(response, 400, { ok: false, error: 'Provide either a magic token or email + 6-digit code.' })
    }

    if (!verified) {
      return respondJson(response, 401, { ok: false, error: 'That sign-in code is invalid or expired.' })
    }

    const user = await store.findOrCreateUser(verified.email)
    await createUserSession(response, user.id)
    const snapshot = await buildAccountSnapshot(user)
    return respondJson(response, 200, { ok: true, ...snapshot })
  }

  return respondJson(response, 400, { ok: false, error: 'Unsupported auth action.' })
}
