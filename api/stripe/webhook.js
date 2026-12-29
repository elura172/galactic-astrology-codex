import { isDatabaseConfigured, getStore } from '../../server/db.js'
import { respondJson } from '../../server/http.js'
import { fulfillPaidCheckoutSession, getStripeClient, isStripeConfigured } from '../../server/stripe.js'

export const config = {
  api: {
    bodyParser: false,
  },
}

async function readRawBody(request) {
  if (Buffer.isBuffer(request.rawBody)) return request.rawBody
  if (typeof request.rawBody === 'string') return Buffer.from(request.rawBody, 'utf8')
  if (Buffer.isBuffer(request.body)) return request.body
  if (typeof request.body === 'string') return Buffer.from(request.body, 'utf8')
  const chunks = []
  for await (const chunk of request) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk)
  }
  return Buffer.concat(chunks)
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    return respondJson(response, 405, { ok: false, error: 'Method not allowed.' })
  }
  if (!isStripeConfigured() || !isDatabaseConfigured()) {
    return respondJson(response, 503, { ok: false, error: 'Stripe webhook is not configured.' })
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    return respondJson(response, 503, { ok: false, error: 'Missing STRIPE_WEBHOOK_SECRET.' })
  }

  const signature = request.headers?.['stripe-signature']
  if (!signature) {
    return respondJson(response, 400, { ok: false, error: 'Missing stripe-signature header.' })
  }

  let event
  try {
    const rawBody = await readRawBody(request)
    const stripe = getStripeClient()
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch (err) {
    return respondJson(response, 400, { ok: false, error: `Webhook signature verification failed: ${err.message}` })
  }

  const store = getStore()
  const isNew = await store.recordStripeEvent(event.id, event.type)
  if (!isNew) {
    return respondJson(response, 200, { ok: true, duplicate: true })
  }

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data?.object
    if (session?.payment_status === 'paid') {
      await fulfillPaidCheckoutSession(session)
    }
  }

  return respondJson(response, 200, { ok: true, received: event.type })
}
