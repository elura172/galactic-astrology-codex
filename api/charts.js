import { isDatabaseConfigured, getStore } from '../server/db.js'
import { getAuthenticatedUser } from '../server/auth.js'
import { isSameOrigin, parseJsonBody, respondJson } from '../server/http.js'

export default async function handler(request, response) {
  if (!isDatabaseConfigured()) {
    return respondJson(response, 503, { ok: false, error: 'Chart vault is not configured for this deployment.' })
  }

  const user = await getAuthenticatedUser(request)
  if (!user) {
    return respondJson(response, 401, { ok: false, error: 'Sign in to access your saved chart vault.' })
  }

  const store = getStore()

  if (request.method === 'GET') {
    const charts = await store.listSavedCharts(user.id)
    return respondJson(response, 200, {
      ok: true,
      charts: charts.map(c => ({
        id: c.id,
        chartKey: c.chart_key,
        label: c.label,
        skyMode: c.sky_mode,
        birthParams: c.birth_params_json,
        unlocked: Boolean(c.unlocked),
        reimproviseRemaining: c.reimprovise_remaining ?? 0,
        followupsRemaining: c.followups_remaining ?? 0,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      })),
    })
  }

  if (!isSameOrigin(request)) {
    return respondJson(response, 403, { ok: false, error: 'Cross-origin vault requests are not allowed.' })
  }

  if (request.method === 'POST') {
    const body = parseJsonBody(request)
    if (!body) return respondJson(response, 400, { ok: false, error: 'Invalid JSON body.' })
    const chartKey = String(body.chartKey || '').trim()
    const label = String(body.label || '').trim().slice(0, 120)
    const skyMode = body.skyMode === 'live' ? 'live' : 'birth'
    if (!chartKey || chartKey.length > 200) {
      return respondJson(response, 400, { ok: false, error: 'A valid chartKey is required.' })
    }
    if (!label) {
      return respondJson(response, 400, { ok: false, error: 'Please provide a label for this chart.' })
    }

    const birthParams = body.birthParams && typeof body.birthParams === 'object' ? body.birthParams : null
    const saved = await store.upsertSavedChart({
      userId: user.id,
      chartKey,
      label,
      skyMode,
      birthParams,
    })
    return respondJson(response, 200, {
      ok: true,
      chart: {
        id: saved.id,
        chartKey: saved.chart_key,
        label: saved.label,
        skyMode: saved.sky_mode,
        birthParams: saved.birth_params_json,
        createdAt: saved.created_at,
        updatedAt: saved.updated_at,
      },
    })
  }

  if (request.method === 'DELETE') {
    const chartId = String(request.query?.id || '').trim()
    if (!chartId) return respondJson(response, 400, { ok: false, error: 'Chart id is required.' })
    const deleted = await store.deleteSavedChart(user.id, chartId)
    if (!deleted) return respondJson(response, 404, { ok: false, error: 'Saved chart not found.' })
    return respondJson(response, 200, { ok: true, deletedId: deleted.id })
  }

  return respondJson(response, 405, { ok: false, error: 'Method not allowed.' })
}
