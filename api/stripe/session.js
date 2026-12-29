import { isDatabaseConfigured } from '../../server/db.js'
import { buildAccountSnapshot, createUserSession, getAuthenticatedUser } from '../../server/auth.js'
import { respondJson } from '../../server/http.js'
import { fulfillPaidCheckoutSession, getStripeClient, isStripeConfigured } from '../../server/stripe.js'

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    return respondJson(response, 405, { ok: false, error: 'Method not allowed.' })
  }
  if (!isStripeConfigured() || !isDatabaseConfigured()) {
    return respondJson(response, 503, { ok: false, error: 'Stripe session verification is not configured.' })
  }

  const sessionId = String(request.query?.session_id || '').trim()
  if (!sessionId || !sessionId.startsWith('cs_')) {
    return respondJson(response, 400, { ok: false, error: 'A valid Stripe Checkout session_id is required.' })
  }

  try {
    const stripe = getStripeClient()
    const session = await stripe.checkout.sessions.retrieve(sessionId)

    if (session.payment_status !== 'paid') {
      return respondJson(response, 200, {
        ok: true,
        paid: false,
        paymentStatus: session.payment_status,
      })
    }

    const fulfillment = await fulfillPaidCheckoutSession(session)
    if (!fulfillment.fulfilled || !fulfillment.user) {
      return respondJson(response, 422, { ok: false, error: 'Could not resolve buyer account from checkout session.' })
    }

    // Auto-sign-in guest buyers (or refresh session if not yet signed in)
    const existingUser = await getAuthenticatedUser(request)
    if (!existingUser || existingUser.id !== fulfillment.user.id) {
      await createUserSession(response, fulfillment.user.id)
    }

    const snapshot = await buildAccountSnapshot(fulfillment.user)
    return respondJson(response, 200, {
      ok: true,
      paid: true,
      chartKey: session.metadata?.chartKey || null,
      ...snapshot,
    })
  } catch (err) {
    return respondJson(response, 502, { ok: false, error: err.message || 'Could not verify checkout session.' })
  }
}
