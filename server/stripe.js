import Stripe from 'stripe'
import { getStore } from './db.js'

let stripeOverride = null
let cachedStripe = null

export const SKUS = {
  single: {
    id: 'single',
    credits: 1,
    unitAmountCents: 1200,
    priceLabel: '$12',
    name: 'Single Dual-Mirror Alchemy Reading',
    description: 'Unlocks Earth & Solar Stage-2 Alchemy, 1 free re-improvise, and 10 chart dialogue turns.',
    envPriceKey: 'STRIPE_PRICE_SINGLE_READING',
  },
  bundle3: {
    id: 'bundle3',
    credits: 3,
    unitAmountCents: 2700,
    priceLabel: '$27',
    name: '3-Reading Codex Credit Pack',
    description: '3 Dual-Mirror Alchemy credits ($9/reading) for personal natal, synastry, or archive charts.',
    envPriceKey: 'STRIPE_PRICE_THREE_PACK',
  },
}

export function isStripeConfigured() {
  return Boolean(stripeOverride || process.env.STRIPE_SECRET_KEY)
}

export function setStripeOverride(override) {
  stripeOverride = override || null
}

export function getStripeClient() {
  if (stripeOverride) return stripeOverride
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('Stripe is not configured (missing STRIPE_SECRET_KEY).')
  if (!cachedStripe) {
    cachedStripe = new Stripe(key)
  }
  return cachedStripe
}

export function buildLineItemForSku(skuId) {
  const sku = SKUS[skuId]
  if (!sku) throw new Error('Invalid reading package selected.')
  const configuredPriceId = process.env[sku.envPriceKey]
  if (configuredPriceId) {
    return { price: configuredPriceId, quantity: 1 }
  }
  return {
    price_data: {
      currency: 'usd',
      unit_amount: sku.unitAmountCents,
      product_data: {
        name: sku.name,
        description: sku.description,
      },
    },
    quantity: 1,
  }
}

export async function fulfillPaidCheckoutSession(session) {
  if (!session || session.payment_status !== 'paid') {
    return { fulfilled: false, reason: 'not_paid' }
  }

  const email = String(
    session.customer_details?.email ||
    session.customer_email ||
    session.metadata?.email ||
    ''
  ).trim().toLowerCase()

  if (!email) {
    return { fulfilled: false, reason: 'missing_email' }
  }

  const skuId = session.metadata?.sku && SKUS[session.metadata.sku] ? session.metadata.sku : 'single'
  const creditsToGrant = Number(session.metadata?.credits || SKUS[skuId].credits || 1)
  const chartKey = session.metadata?.chartKey ? String(session.metadata.chartKey).trim() : null
  const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id || null

  const store = getStore()
  const user = await store.findOrCreateUser(email, customerId)

  // Idempotent via UNIQUE partial index on stripe_session_id
  const creditEntry = await store.addCredits({
    userId: user.id,
    delta: creditsToGrant,
    reason: `stripe_checkout:${skuId}`,
    stripeSessionId: session.id,
    chartKey,
  })

  let unlock = null
  if (chartKey) {
    const result = await store.unlockChartWithCredit({ userId: user.id, chartKey })
    unlock = result.unlock || null
  }

  const balance = await store.getCreditBalance(user.id)
  return {
    fulfilled: true,
    newlyCredited: Boolean(creditEntry),
    user,
    credits: balance,
    unlock,
  }
}
