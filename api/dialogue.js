import { runChartDialogueTurn } from '../server/ai-alchemist.js'
import { isDatabaseConfigured, getStore } from '../server/db.js'
import { getAuthenticatedUser } from '../server/auth.js'
import { isSameOrigin, parseJsonBody, respondJson } from '../server/http.js'

export default async function handler(request, response) {
  if (!isDatabaseConfigured()) {
    return respondJson(response, 503, { ok: false, error: 'Chart dialogue is not configured for this deployment.' })
  }

  const user = await getAuthenticatedUser(request)
  if (!user) {
    return respondJson(response, 401, { ok: false, error: 'Sign in to access your chart dialogue.' })
  }

  const store = getStore()

  if (request.method === 'GET') {
    const chartKey = String(request.query?.chartKey || '').trim()
    if (!chartKey) return respondJson(response, 400, { ok: false, error: 'chartKey is required.' })

    const [unlock, messages] = await Promise.all([
      store.getChartUnlock(user.id, chartKey),
      store.listDialogues(user.id, chartKey),
    ])
    return respondJson(response, 200, {
      ok: true,
      unlocked: Boolean(unlock),
      followupsRemaining: unlock?.followups_remaining ?? 0,
      messages: messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        model: m.model,
        createdAt: m.created_at,
      })),
    })
  }

  if (request.method !== 'POST') {
    return respondJson(response, 405, { ok: false, error: 'Method not allowed.' })
  }
  if (!isSameOrigin(request)) {
    return respondJson(response, 403, { ok: false, error: 'Cross-origin dialogue requests are not allowed.' })
  }

  const body = parseJsonBody(request)
  if (!body) return respondJson(response, 400, { ok: false, error: 'Invalid JSON request body.' })

  const chartKey = String(body.chartKey || '').trim()
  const question = String(body.question || '').trim()
  const packet = body.packet
  const perspective = packet?.perspective === 'heliocentric' ? 'heliocentric' : 'geocentric'

  if (!chartKey) return respondJson(response, 400, { ok: false, error: 'chartKey is required.' })
  if (question.length < 3 || question.length > 600) {
    return respondJson(response, 400, { ok: false, error: 'Ask a question between 3 and 600 characters.' })
  }
  if (!packet || typeof packet !== 'object') {
    return respondJson(response, 400, { ok: false, error: 'A chart evidence packet is required.' })
  }

  const unlock = await store.getChartUnlock(user.id, chartKey)
  if (!unlock) {
    return respondJson(response, 402, {
      ok: false,
      code: 'PAYMENT_REQUIRED',
      error: 'Unlock this chart first to begin an interactive follow-up dialogue.',
    })
  }
  if (unlock.followups_remaining <= 0) {
    return respondJson(response, 403, {
      ok: false,
      code: 'FOLLOWUPS_EXHAUSTED',
      error: 'All 10 included follow-up dialogue turns for this chart have been used.',
    })
  }

  try {
    const [history, persistedStage2] = await Promise.all([
      store.listDialogues(user.id, chartKey),
      store.getStage2Reading(user.id, chartKey, perspective),
    ])

    const answer = await runChartDialogueTurn({
      packet,
      stage2Synthesis: persistedStage2?.synthesis_json || null,
      history,
      question,
    })

    const updatedUnlock = await store.decrementFollowups(user.id, chartKey)
    const userMsg = await store.appendDialogue({ userId: user.id, chartKey, role: 'user', content: question })
    const assistantMsg = await store.appendDialogue({
      userId: user.id,
      chartKey,
      role: 'assistant',
      content: answer.content,
      model: answer.model,
    })

    return respondJson(response, 200, {
      ok: true,
      followupsRemaining: updatedUnlock?.followups_remaining ?? Math.max(0, unlock.followups_remaining - 1),
      userMessage: {
        id: userMsg.id,
        role: userMsg.role,
        content: userMsg.content,
        createdAt: userMsg.created_at,
      },
      assistantMessage: {
        id: assistantMsg.id,
        role: assistantMsg.role,
        content: assistantMsg.content,
        model: assistantMsg.model,
        createdAt: assistantMsg.created_at,
      },
    })
  } catch (err) {
    return respondJson(response, 502, {
      ok: false,
      error: err.message || 'Dialogue engine could not answer. No follow-up turn was deducted.',
    })
  }
}
