import { createHash, randomBytes, randomInt } from 'node:crypto'
import { getStore } from './db.js'
import { parseCookies, setCookieHeader } from './http.js'

export const SESSION_COOKIE_NAME = 'codex_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days
const OTP_TTL_MS = 15 * 60 * 1000 // 15 minutes

export function hashSecret(value) {
  return createHash('sha256').update(String(value)).digest('hex')
}

export function isValidEmail(email) {
  const s = String(email || '').trim().toLowerCase()
  return s.length >= 5 && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)
}

export function buildSessionCookie(rawToken, { maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000) } = {}) {
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production'
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ]
  if (isProd) parts.push('Secure')
  return parts.join('; ')
}

export function clearSessionCookie(response) {
  setCookieHeader(response, buildSessionCookie('', { maxAgeSeconds: 0 }))
}

export async function createUserSession(response, userId) {
  const store = getStore()
  const rawToken = randomBytes(32).toString('base64url')
  const tokenHash = hashSecret(rawToken)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()
  await store.createSession({ userId, tokenHash, expiresAt })
  setCookieHeader(response, buildSessionCookie(rawToken))
  return { rawToken, expiresAt }
}

export async function getAuthenticatedUser(request) {
  const cookies = parseCookies(request.headers?.cookie)
  const rawToken = cookies[SESSION_COOKIE_NAME]
  if (!rawToken) return null
  const store = getStore()
  return store.getSessionUser(hashSecret(rawToken))
}

export async function destroyUserSession(request, response) {
  const cookies = parseCookies(request.headers?.cookie)
  const rawToken = cookies[SESSION_COOKIE_NAME]
  if (rawToken) {
    const store = getStore()
    await store.deleteSession(hashSecret(rawToken))
  }
  clearSessionCookie(response)
}

export async function issueOtpAndMagicLink({ email, baseOrigin }) {
  const normalized = String(email).trim().toLowerCase()
  const code = String(randomInt(100000, 1000000))
  const magicToken = randomBytes(24).toString('base64url')
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString()

  const store = getStore()
  await store.createAuthToken({
    email: normalized,
    tokenHash: hashSecret(magicToken),
    codeHash: hashSecret(code),
    expiresAt,
  })

  const magicUrl = `${baseOrigin}/?auth_token=${encodeURIComponent(magicToken)}`
  const delivered = await sendAuthEmail({ to: normalized, code, magicUrl })
  return { delivered, expiresAt, ...(delivered.devPreview ? { devCode: code, devMagicUrl: magicUrl } : {}) }
}

export async function sendAuthEmail({ to, code, magicUrl }) {
  const from =
    process.env.EMAIL_FROM ||
    process.env.RESEND_FROM_EMAIL ||
    'Galactic Astrology Codex <oracle@skyglyph.net>'
  const subject = `Your Skyglyph Codex sign-in code: ${code}`
  const text = [
    'Galactic Astrology Codex — Enter Your Celestial Vault',
    '',
    `Your 6-digit sign-in code (valid for 15 minutes): ${code}`,
    '',
    `Or sign in directly: ${magicUrl}`,
    '',
    "If you didn't request this sign-in, you can safely ignore this email.",
  ].join('\n')
  const html = `
    <div style="font-family: Georgia, serif; max-width: 520px; margin: 0 auto; color: #141413; background: #faf8f4; padding: 28px; border: 1px solid #dfdcd4; border-radius: 10px;">
      <p style="font-family: monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #5e606e; margin: 0 0 12px;">Galactic Astrology Codex · skyglyph.net</p>
      <h2 style="margin: 0 0 16px; font-size: 22px; font-weight: 600;">Enter Your Celestial Vault</h2>
      <p style="font-size: 15px; line-height: 1.6; margin: 0 0 18px;">Use this 6-digit code to sign in (valid for 15 minutes):</p>
      <div style="font-family: monospace; font-size: 28px; letter-spacing: 0.25em; font-weight: 700; color: #0037b0; background: #ffffff; border: 1px solid #b8c8ef; padding: 14px 18px; text-align: center; border-radius: 8px; margin-bottom: 20px;">${code}</div>
      <p style="font-size: 14px; line-height: 1.6; margin: 0 0 16px;">Or sign in with one click:</p>
      <a href="${magicUrl}" style="display: inline-block; background: #0037b0; color: #ffffff; text-decoration: none; font-family: monospace; font-size: 13px; padding: 10px 18px; border-radius: 6px;">Open Codex Vault</a>
      <p style="font-size: 12px; color: #5e606e; margin-top: 22px;">If you didn't request this sign-in, you can safely ignore this email.</p>
    </div>
  `

  // Primary: Cloudflare Email Sending REST API
  const cfToken = process.env.CLOUDFLARE_EMAIL_TOKEN
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID
  if (cfToken && cfAccountId) {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/email/sending/send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          from,
          to,
          subject,
          html,
          text,
        }),
      }
    )
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.success) {
      const errDetail = data?.errors?.[0]?.message || `HTTP ${res.status}`
      throw new Error(`Cloudflare Email Sending failed: ${errDetail}`)
    }
    return {
      provider: 'cloudflare-email-sending',
      messageId: data?.result?.message_id || null,
      devPreview: false,
    }
  }

  // Secondary fallback: Resend
  const resendKey = process.env.RESEND_API_KEY
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        text,
      }),
    })

    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      throw new Error(`Resend delivery failed (HTTP ${res.status}): ${errText.slice(0, 140)}`)
    }
    return { provider: 'resend', devPreview: false }
  }

  if (process.env.VERCEL === '1') {
    throw new Error('Email delivery is not configured (missing CLOUDFLARE_EMAIL_TOKEN or RESEND_API_KEY).')
  }
  // Safe local dev preview fallback
  console.log(`[codex-auth dev] OTP for ${to}: ${code} | Magic link: ${magicUrl}`)
  return { provider: 'dev-console', devPreview: true }
}

export async function buildAccountSnapshot(user) {
  if (!user) return { authenticated: false, user: null, credits: 0, unlocks: [] }
  const store = getStore()
  const [credits, unlocks] = await Promise.all([
    store.getCreditBalance(user.id),
    store.listChartUnlocks(user.id),
  ])
  return {
    authenticated: true,
    user: { id: user.id, email: user.email },
    credits,
    unlocks: unlocks.map(u => ({
      chartKey: u.chart_key,
      reimproviseRemaining: u.reimprovise_remaining,
      followupsRemaining: u.followups_remaining,
      unlockedAt: u.created_at,
    })),
  }
}
