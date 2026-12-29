let turnstileOverride = null

export function setTurnstileOverride(override) {
  turnstileOverride = override || null
}

export function isTurnstileConfigured() {
  return Boolean(turnstileOverride || process.env.TURNSTILE_SECRET)
}

export function getExpectedHostnames() {
  return new Set(
    String(process.env.TURNSTILE_HOSTNAMES || '')
      .split(',')
      .map(h => h.trim().toLowerCase())
      .filter(Boolean)
  )
}

export async function verifyTurnstileToken({ token, expectedAction, request }) {
  if (turnstileOverride) {
    return turnstileOverride({ token, expectedAction, request })
  }

  const secret = process.env.TURNSTILE_SECRET
  if (!secret) {
    return { ok: true, skipped: true }
  }

  const expectedHostnames = getExpectedHostnames()
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048 || expectedHostnames.size === 0) {
    return { ok: false, error: 'Please complete the human verification check and try again.' }
  }

  const clientIp = String(
    request?.headers?.['cf-connecting-ip'] ||
    request?.headers?.['x-forwarded-for'] ||
    ''
  )
    .split(',')[0]
    .trim()

  const form = new URLSearchParams({
    secret,
    response: token,
  })
  if (clientIp) form.set('remoteip', clientIp)

  let result
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: form,
    })
    if (!response.ok) {
      return { ok: false, error: 'Verification service temporarily unavailable. Please try again.' }
    }
    result = await response.json()
  } catch {
    return { ok: false, error: 'Could not verify challenge. Please retry.' }
  }

  const returnedHostname = String(result?.hostname || '').toLowerCase()
  if (
    result?.success !== true ||
    result?.action !== expectedAction ||
    !expectedHostnames.has(returnedHostname)
  ) {
    return { ok: false, error: 'Human verification failed or expired. Please retry.' }
  }

  return { ok: true, hostname: returnedHostname, action: result.action }
}
