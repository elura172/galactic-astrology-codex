export const STAGE2_TIMEOUT_MS = 25_000
export const RECEIPT_HOLD_MAX_MS = 10_000

const FRIENDLY_MESSAGES = {
  timeout: 'AI synthesis timed out. Your Stage-1 deterministic reading is ready below.',
  unavailable: 'AI synthesis is unavailable on this deployment. Showing your Stage-1 deterministic reading.',
  rateLimited: 'AI synthesis limit reached. Please wait a moment before retrying.',
  gateway: 'The AI synthesis gateway did not respond in time. Showing your Stage-1 deterministic reading.',
  badRequest: 'The AI synthesis request could not be processed. Showing your Stage-1 deterministic reading.',
  invalidResponse: 'The AI synthesis service returned an unexpected response. Showing your Stage-1 deterministic reading.',
  network: 'Could not reach the AI synthesis service. Check your connection and try again.',
  generic: 'AI synthesis could not complete. Showing your Stage-1 deterministic reading.',
}

const KNOWN_FRIENDLY_SET = new Set(Object.values(FRIENDLY_MESSAGES))

/**
 * Map a Stage-2 failure into a clean, user-facing message that never leaks
 * raw HTML gateway pages, stack traces, or truncated JSON strings.
 */
export function formatStage2Error({
  status = null,
  serverMessage = '',
  timedOut = false,
  invalidResponse = false,
  error = null,
} = {}) {
  if (timedOut) return FRIENDLY_MESSAGES.timeout
  if (invalidResponse) return FRIENDLY_MESSAGES.invalidResponse

  if (status === 503) return FRIENDLY_MESSAGES.unavailable
  if (status === 429) return FRIENDLY_MESSAGES.rateLimited
  if (status === 502 || status === 504 || (typeof status === 'number' && status >= 500)) {
    return FRIENDLY_MESSAGES.gateway
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return FRIENDLY_MESSAGES.badRequest
  }

  const rawText = String(serverMessage || error?.message || '').trim()
  if (rawText) {
    return getFriendlyStage2Error(rawText)
  }

  if (error && (error.name === 'TypeError' || /network|fetch/i.test(String(error)))) {
    return FRIENDLY_MESSAGES.network
  }

  return FRIENDLY_MESSAGES.generic
}

/**
 * Idempotent sanitizer for UI views: guarantees any Stage-2 error string
 * renders as a clean, friendly message from a known category.
 */
export function getFriendlyStage2Error(rawError) {
  if (!rawError) return ''
  const text = String(rawError).trim()
  if (!text) return ''
  if (KNOWN_FRIENDLY_SET.has(text)) return text

  const lower = text.toLowerCase()
  if (lower.includes('timed out') || lower.includes('timeout')) {
    return FRIENDLY_MESSAGES.timeout
  }
  if (lower.includes('503') || lower.includes('not configured') || lower.includes('unavailable')) {
    return FRIENDLY_MESSAGES.unavailable
  }
  if (lower.includes('429') || lower.includes('limit reached') || lower.includes('rate limit')) {
    return FRIENDLY_MESSAGES.rateLimited
  }
  if (lower.includes('502') || lower.includes('504') || lower.includes('bad gateway') || lower.includes('gateway')) {
    return FRIENDLY_MESSAGES.gateway
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network')) {
    return FRIENDLY_MESSAGES.network
  }
  if (
    lower.includes('<!doctype') ||
    lower.includes('<html') ||
    lower.includes('unexpected token') ||
    lower.includes('json') ||
    lower.includes('syntaxerror')
  ) {
    return FRIENDLY_MESSAGES.invalidResponse
  }

  return FRIENDLY_MESSAGES.generic
}

/**
 * Safely inspect HTTP status and content-type BEFORE calling res.json().
 * Never throws a SyntaxError on HTML gateway error pages or malformed bodies.
 */
export async function parseStage2Response(res) {
  const contentType = String(res?.headers?.get?.('content-type') || '').toLowerCase()
  const isJson = contentType.includes('application/json')

  if (!res?.ok) {
    let serverMessage = ''
    if (isJson) {
      try {
        const errorBody = await res.json()
        if (typeof errorBody?.error === 'string') {
          serverMessage = errorBody.error
        }
      } catch {
        // Malformed JSON error payload; fall back to HTTP status mapping
      }
    }
    return {
      ok: false,
      errorMessage: formatStage2Error({
        status: res?.status ?? null,
        serverMessage,
      }),
    }
  }

  if (!isJson) {
    return {
      ok: false,
      errorMessage: formatStage2Error({ invalidResponse: true }),
    }
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    return {
      ok: false,
      errorMessage: formatStage2Error({ invalidResponse: true }),
    }
  }

  if (!data?.ok) {
    return {
      ok: false,
      errorMessage: formatStage2Error({
        status: res.status,
        serverMessage: typeof data?.error === 'string' ? data.error : '',
      }),
    }
  }

  return { ok: true, data }
}

/**
 * Reusable Stage-2 request coordinator with AbortController cancellation,
 * client timeout, monotonic request ID, and chartKey stale-response guards.
 */
export function createStage2RequestRunner({
  fetchImpl = globalThis.fetch,
  timeoutMs = STAGE2_TIMEOUT_MS,
} = {}) {
  let activeController = null
  let latestRequestId = 0
  let activeChartKey = null
  let disposed = false

  const cancel = () => {
    if (activeController) {
      activeController.abort()
      activeController = null
    }
    latestRequestId += 1
  }

  const setActiveChartKey = (chartKey) => {
    if (activeChartKey !== chartKey) {
      cancel()
      activeChartKey = chartKey
    }
  }

  const dispose = () => {
    disposed = true
    cancel()
  }

  const run = async ({
    chartKey,
    packet,
    preferredEngine = 'auto',
    bypassCache = false,
    onStart,
    onSuccess,
    onError,
    onSettle,
  }) => {
    cancel()
    activeChartKey = chartKey
    const requestId = ++latestRequestId
    const controller = new AbortController()
    activeController = controller

    let timedOut = false
    const timeoutId = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)

    const isCurrent = () => (
      !disposed &&
      latestRequestId === requestId &&
      activeChartKey === chartKey
    )

    onStart?.()

    try {
      const res = await fetchImpl('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          packet,
          preferredEngine,
          bypassCache,
        }),
      })

      const parsed = await parseStage2Response(res)
      if (!isCurrent()) return null

      if (!parsed.ok) {
        onError?.(parsed.errorMessage)
        return null
      }

      onSuccess?.({ chartKey, response: parsed.data })
      return parsed.data
    } catch (err) {
      if (timedOut) {
        if (isCurrent()) {
          onError?.(formatStage2Error({ timedOut: true }))
        }
        return null
      }
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        return null
      }
      if (isCurrent()) {
        onError?.(formatStage2Error({ error: err }))
      }
      return null
    } finally {
      clearTimeout(timeoutId)
      if (activeController === controller) {
        activeController = null
      }
      if (isCurrent()) {
        onSettle?.()
      }
    }
  }

  return {
    run,
    cancel,
    setActiveChartKey,
    dispose,
  }
}
