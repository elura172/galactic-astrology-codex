import { runStage2Alchemist } from '../server/ai-alchemist.js'
import { ClientError, toSafeErrorResponse } from '../server/http-errors.js'
import { isDatabaseConfigured, getStore } from '../server/db.js'
import { getAuthenticatedUser } from '../server/auth.js'
import { isSameOrigin, parseJsonBody, respondJson } from '../server/http.js'

const WINDOW_MS = 10 * 60_000
const LIMIT = 10
const requests = new Map()
const MAX_BODY_BYTES = 250_000

function limited(request) {
  const now = Date.now()
  const ip = String(request.headers?.['x-forwarded-for'] || 'unknown').split(',')[0].trim()
  const bucket = requests.get(ip)
  if (bucket && now - bucket.start < WINDOW_MS && bucket.count >= LIMIT) return true
  requests.set(ip, !bucket || now - bucket.start >= WINDOW_MS ? { start: now, count: 1 } : { ...bucket, count: bucket.count + 1 })
  if (requests.size > 2000) {
    for (const [key, value] of requests) if (now - value.start >= WINDOW_MS) requests.delete(key)
  }
  return false
}

export default async function handler(request, response) {
  if (request.method === 'GET') {
    if (!isDatabaseConfigured()) {
      return respondJson(response, 200, { ok: true, reading: null, unlocked: false })
    }
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return respondJson(response, 200, { ok: true, reading: null, unlocked: false })
    }
    const chartKey = String(request.query?.chartKey || '').trim()
    const perspective = request.query?.perspective === 'heliocentric' ? 'heliocentric' : 'geocentric'
    if (!chartKey) {
      return respondJson(response, 400, { ok: false, error: 'chartKey is required.' })
    }
    const store = getStore()
    const [unlock, persisted] = await Promise.all([
      store.getChartUnlock(user.id, chartKey),
      store.getStage2Reading(user.id, chartKey, perspective),
    ])
    return respondJson(response, 200, {
      ok: true,
      unlocked: Boolean(unlock),
      reimproviseRemaining: unlock?.reimprovise_remaining ?? 0,
      followupsRemaining: unlock?.followups_remaining ?? 0,
      reading: persisted
        ? {
            ok: true,
            stage: 2,
            provider: persisted.provider,
            model: persisted.model,
            generatedAt: persisted.updated_at || persisted.created_at,
            synthesis: persisted.synthesis_json,
            cached: true,
          }
        : null,
    })
  }

  if (request.method !== 'POST') return respondJson(response, 405, { ok: false, error: 'Method not allowed.' })
  if (!isSameOrigin(request)) return respondJson(response, 403, { ok: false, error: 'Cross-origin synthesis requests are not allowed.' })
  if (limited(request)) {
    response.setHeader('retry-after', String(Math.ceil(WINDOW_MS / 1000)))
    return respondJson(response, 429, { ok: false, error: 'Synthesis limit reached. Try again later.' })
  }

  if (
    (typeof request.body === 'string' && Buffer.byteLength(request.body, 'utf8') > MAX_BODY_BYTES) ||
    (Buffer.isBuffer(request.body) && request.body.byteLength > MAX_BODY_BYTES)
  ) {
    return respondJson(response, 413, { ok: false, error: 'The synthesis packet is too large.' })
  }

  const body = parseJsonBody(request)
  if (!body) return respondJson(response, 400, { ok: false, error: 'A JSON synthesis packet is required.' })
  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY_BYTES) {
    return respondJson(response, 413, { ok: false, error: 'The synthesis packet is too large.' })
  }
  const packet = body.packet !== undefined ? body.packet : body
  if (!packet || typeof packet !== 'object' || Array.isArray(packet)) {
    return respondJson(response, 400, { ok: false, error: 'A valid synthesis packet is required.' })
  }

  const dbGated = isDatabaseConfigured()
  const chartKey = String(body.chartKey || packet.chartKey || '').trim()
  const perspective = packet.perspective === 'heliocentric' ? 'heliocentric' : 'geocentric'
  const wantReimprovise = Boolean(body.bypassCache)

  if (dbGated) {
    const user = await getAuthenticatedUser(request)
    if (!user) {
      return respondJson(response, 401, {
        ok: false,
        code: 'AUTH_REQUIRED',
        error: 'Sign in or unlock this reading with Stripe to generate Stage-2 Alchemy.',
      })
    }
    if (!chartKey) {
      return respondJson(response, 400, { ok: false, error: 'A valid chartKey is required for unlocked readings.' })
    }

    const store = getStore()
    let unlock = await store.getChartUnlock(user.id, chartKey)
    const credits = await store.getCreditBalance(user.id)

    if (!unlock && credits < 1) {
      return respondJson(response, 402, {
        ok: false,
        code: 'PAYMENT_REQUIRED',
        credits,
        error: 'Unlock this Dual-Mirror reading with 1 credit ($12 single or $27 for 3).',
      })
    }

    if (unlock && !wantReimprovise) {
      const existing = await store.getStage2Reading(user.id, chartKey, perspective)
      if (existing) {
        return respondJson(response, 200, {
          ok: true,
          stage: 2,
          provider: existing.provider,
          model: existing.model,
          generatedAt: existing.updated_at || existing.created_at,
          synthesis: existing.synthesis_json,
          cached: true,
          credits,
          reimproviseRemaining: unlock.reimprovise_remaining,
          followupsRemaining: unlock.followups_remaining,
        })
      }
    }

    if (unlock && wantReimprovise && unlock.reimprovise_remaining <= 0) {
      return respondJson(response, 403, {
        ok: false,
        code: 'REIMPROVISE_EXHAUSTED',
        error: 'Your included re-improvise for this chart has already been used.',
      })
    }

    const hasRemoteProvider = Boolean(process.env.GEMINI_API_KEY || process.env.OPENROUTER_API_KEY)
    if (!hasRemoteProvider) {
      return respondJson(response, 503, { ok: false, error: 'AI synthesis is not configured for this deployment.' })
    }

    try {
      const result = await runStage2Alchemist({
        packet,
        preferredEngine: body.preferredEngine === 'openrouter' ? 'openrouter' : 'auto',
        bypassCache: wantReimprovise,
        paidMode: true,
      })

      // Commit credit consumption / re-improvise decrement ONLY after valid LLM output
      if (!unlock) {
        const unlocked = await store.unlockChartWithCredit({ userId: user.id, chartKey })
        unlock = unlocked.unlock
      } else if (wantReimprovise) {
        unlock = (await store.decrementReimprovise(user.id, chartKey)) || unlock
      }

      await store.saveStage2Reading({
        userId: user.id,
        chartKey,
        perspective,
        provider: result.provider,
        model: result.model,
        synthesis: result.synthesis,
      })

      const updatedCredits = await store.getCreditBalance(user.id)
      return respondJson(response, 200, {
        ...result,
        credits: updatedCredits,
        reimproviseRemaining: unlock?.reimprovise_remaining ?? 0,
        followupsRemaining: unlock?.followups_remaining ?? 10,
      })
    } catch (error) {
      if (!(error instanceof ClientError)) {
        console.error('[api/synthesize]', error)
      }
      const { status, message } = toSafeErrorResponse(
        error,
        'AI synthesis is temporarily unavailable. No credit was charged.',
        502
      )
      return respondJson(response, status, { ok: false, error: message })
    }
  }

  // Fallback when Neon Postgres is not configured (local dev / ungated mode)
  const hasRemoteProvider = Boolean(process.env.GEMINI_API_KEY || process.env.OPENROUTER_API_KEY)
  if (!hasRemoteProvider) {
    return respondJson(response, 503, { ok: false, error: 'AI synthesis is not configured for this deployment.' })
  }

  try {
    const result = await runStage2Alchemist({
      packet,
      preferredEngine: body.preferredEngine === 'openrouter' ? 'openrouter' : 'auto',
      bypassCache: wantReimprovise,
      paidMode: false,
    })
    return respondJson(response, 200, result)
  } catch (error) {
    if (!(error instanceof ClientError)) {
      console.error('[api/synthesize]', error)
    }
    const { status, message } = toSafeErrorResponse(error, 'AI synthesis is temporarily unavailable.', 502)
    return respondJson(response, status, { ok: false, error: message })
  }
}
