import { isDatabaseConfigured } from '../../server/db.js'
import { getAuthenticatedUser } from '../../server/auth.js'
import { getBaseOrigin, isSameOrigin, parseJsonBody, respondJson } from '../../server/http.js'
import { buildLineItemForSku, getStripeClient, isStripeConfigured, SKUS } from '../../server/stripe.js'
import { verifyTurnstileToken } from '../../server/turnstile.js'

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return respondJson(response, 405, { ok: false, error: 'Method not allowed.' })
  }
  if (!isSameOrigin(request)) {
    return respondJson(response, 403, { ok: false, error: 'Cross-origin checkout requests are not allowed.' })
  }
  if (!isStripeConfigured() || !isDatabaseConfigured()) {
    return respondJson(response, 503, { ok: false, error: 'Paid readings are not configured for this deployment yet.' })
  }

  const body = parseJsonBody(request)
  if (!body) return respondJson(response, 400, { ok: false, error: 'Invalid JSON request body.' })

  const turnstileCheck = await verifyTurnstileToken({
    token: body.turnstileToken || body['cf-turnstile-response'],
    expectedAction: 'checkout_start',
    request,
  })
  if (!turnstileCheck.ok) {
    return respondJson(response, 403, { ok: false, code: 'TURNSTILE_FAILED', error: turnstileCheck.error })
  }

  const skuId = body.sku === 'bundle3' ? 'bundle3' : 'single'
  const sku = SKUS[skuId]
  const chartKey = body.chartKey ? String(body.chartKey).trim().slice(0, 200) : ''

  try {
    const user = await getAuthenticatedUser(request)
    const stripe = getStripeClient()
    const origin = getBaseOrigin(request)

    const successParams = new URLSearchParams({ checkout: 'success' })
    if (chartKey) successParams.set('chart', chartKey)
    const successUrl = `${origin}/?${successParams.toString()}&session_id={CHECKOUT_SESSION_ID}`
    const cancelUrl = `${origin}/?checkout=cancelled`

    const sessionParams = {
      mode: 'payment',
      line_items: [buildLineItemForSku(skuId)],
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: true,
      customer_creation: 'always',
      metadata: {
        sku: sku.id,
        credits: String(sku.credits),
        ...(chartKey ? { chartKey } : {}),
        ...(user?.id ? { userId: user.id } : {}),
        ...(user?.email ? { email: user.email } : {}),
      },
    }

    if (user?.stripe_customer_id) {
      sessionParams.customer = user.stripe_customer_id
    } else if (user?.email) {
      sessionParams.customer_email = user.email
    }

    const session = await stripe.checkout.sessions.create(sessionParams)
    return respondJson(response, 200, {
      ok: true,
      sessionId: session.id,
      url: session.url,
    })
  } catch (err) {
    return respondJson(response, 502, { ok: false, error: err.message || 'Could not start Stripe Checkout.' })
  }
}
