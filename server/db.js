import { neon } from '@neondatabase/serverless'
import { randomUUID } from 'node:crypto'

let cachedClient = null
let storeOverride = null

export function isDatabaseConfigured() {
  return Boolean(storeOverride || process.env.DATABASE_URL || process.env.POSTGRES_URL)
}

export function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) throw new Error('Neon Postgres is not configured (missing DATABASE_URL).')
  if (!cachedClient) {
    cachedClient = neon(url)
  }
  return cachedClient
}

export function setStoreOverride(override) {
  storeOverride = override || null
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

export function normalizeChartKey(chartKey) {
  const raw = String(chartKey || '').trim()
  if (!raw) return ''
  // Strip "|geocentric|NASA/JPL Horizons" suffix so Earth + Solar + ephemeris refinements share one Dual-Mirror unlock
  return raw.split('|')[0].trim()
}

function createNeonStore() {
  return {
    async findOrCreateUser(email, stripeCustomerId = null) {
      const normalized = normalizeEmail(email)
      const sql = getSql()
      const rows = await sql`
        INSERT INTO users (email, stripe_customer_id)
        VALUES (${normalized}, ${stripeCustomerId})
        ON CONFLICT (email) DO UPDATE
          SET stripe_customer_id = COALESCE(EXCLUDED.stripe_customer_id, users.stripe_customer_id)
        RETURNING id, email, stripe_customer_id, created_at
      `
      return rows[0]
    },

    async getUserById(userId) {
      const sql = getSql()
      const rows = await sql`
        SELECT id, email, stripe_customer_id, created_at
        FROM users
        WHERE id = ${userId}
        LIMIT 1
      `
      return rows[0] || null
    },

    async createAuthToken({ email, tokenHash, codeHash, expiresAt }) {
      const normalized = normalizeEmail(email)
      const sql = getSql()
      const rows = await sql`
        INSERT INTO auth_tokens (email, token_hash, code_hash, expires_at)
        VALUES (${normalized}, ${tokenHash}, ${codeHash}, ${expiresAt})
        RETURNING id, email, expires_at
      `
      return rows[0]
    },

    async consumeAuthTokenByMagicHash(tokenHash) {
      const sql = getSql()
      const rows = await sql`
        UPDATE auth_tokens
        SET consumed_at = now()
        WHERE token_hash = ${tokenHash}
          AND consumed_at IS NULL
          AND expires_at > now()
        RETURNING id, email
      `
      return rows[0] || null
    },

    async consumeAuthTokenByCode(email, codeHash) {
      const normalized = normalizeEmail(email)
      const sql = getSql()
      const rows = await sql`
        UPDATE auth_tokens
        SET consumed_at = now()
        WHERE id = (
          SELECT id FROM auth_tokens
          WHERE email = ${normalized}
            AND code_hash = ${codeHash}
            AND consumed_at IS NULL
            AND expires_at > now()
          ORDER BY created_at DESC
          LIMIT 1
        )
        RETURNING id, email
      `
      return rows[0] || null
    },

    async createSession({ userId, tokenHash, expiresAt }) {
      const sql = getSql()
      const rows = await sql`
        INSERT INTO sessions (user_id, token_hash, expires_at)
        VALUES (${userId}, ${tokenHash}, ${expiresAt})
        RETURNING id, user_id, expires_at
      `
      return rows[0]
    },

    async getSessionUser(tokenHash) {
      const sql = getSql()
      const rows = await sql`
        SELECT u.id, u.email, u.stripe_customer_id, u.created_at, s.expires_at AS session_expires_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ${tokenHash}
          AND s.expires_at > now()
        LIMIT 1
      `
      return rows[0] || null
    },

    async deleteSession(tokenHash) {
      const sql = getSql()
      await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`
    },

    async recordStripeEvent(eventId, type) {
      const sql = getSql()
      const rows = await sql`
        INSERT INTO stripe_events (event_id, type)
        VALUES (${eventId}, ${type})
        ON CONFLICT (event_id) DO NOTHING
        RETURNING event_id
      `
      return rows.length > 0
    },

    async getCreditBalance(userId) {
      const sql = getSql()
      const rows = await sql`
        SELECT COALESCE(SUM(delta), 0)::int AS balance
        FROM credit_ledger
        WHERE user_id = ${userId}
      `
      return rows[0]?.balance ?? 0
    },

    async addCredits({ userId, delta, reason, stripeSessionId = null, chartKey = null }) {
      const normalizedKey = chartKey ? normalizeChartKey(chartKey) : null
      const sql = getSql()
      const rows = await sql`
        INSERT INTO credit_ledger (user_id, delta, reason, stripe_session_id, chart_key)
        VALUES (${userId}, ${delta}, ${reason}, ${stripeSessionId}, ${normalizedKey})
        ON CONFLICT (stripe_session_id) WHERE stripe_session_id IS NOT NULL DO NOTHING
        RETURNING id, delta, reason
      `
      return rows[0] || null
    },

    async getChartUnlock(userId, chartKey) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      const rows = await sql`
        SELECT id, user_id, chart_key, reimprovise_remaining, followups_remaining, created_at
        FROM chart_unlocks
        WHERE user_id = ${userId} AND chart_key = ${key}
        LIMIT 1
      `
      return rows[0] || null
    },

    async listChartUnlocks(userId) {
      const sql = getSql()
      return sql`
        SELECT chart_key, reimprovise_remaining, followups_remaining, created_at
        FROM chart_unlocks
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
      `
    },

    async unlockChartWithCredit({ userId, chartKey }) {
      const key = normalizeChartKey(chartKey)
      const existing = await this.getChartUnlock(userId, key)
      if (existing) return { unlock: existing, alreadyUnlocked: true }

      const balance = await this.getCreditBalance(userId)
      if (balance < 1) return { unlock: null, insufficientCredits: true }

      const sql = getSql()
      await sql`
        INSERT INTO credit_ledger (user_id, delta, reason, chart_key)
        VALUES (${userId}, -1, 'unlock_chart', ${key})
      `
      const rows = await sql`
        INSERT INTO chart_unlocks (user_id, chart_key, reimprovise_remaining, followups_remaining)
        VALUES (${userId}, ${key}, 1, 10)
        ON CONFLICT (user_id, chart_key) DO UPDATE SET chart_key = EXCLUDED.chart_key
        RETURNING id, user_id, chart_key, reimprovise_remaining, followups_remaining, created_at
      `
      return { unlock: rows[0], alreadyUnlocked: false }
    },

    async decrementReimprovise(userId, chartKey) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      const rows = await sql`
        UPDATE chart_unlocks
        SET reimprovise_remaining = reimprovise_remaining - 1
        WHERE user_id = ${userId}
          AND chart_key = ${key}
          AND reimprovise_remaining > 0
        RETURNING id, reimprovise_remaining, followups_remaining
      `
      return rows[0] || null
    },

    async decrementFollowups(userId, chartKey) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      const rows = await sql`
        UPDATE chart_unlocks
        SET followups_remaining = followups_remaining - 1
        WHERE user_id = ${userId}
          AND chart_key = ${key}
          AND followups_remaining > 0
        RETURNING id, reimprovise_remaining, followups_remaining
      `
      return rows[0] || null
    },

    async getStage2Reading(userId, chartKey, perspective) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      const rows = await sql`
        SELECT id, chart_key, perspective, provider, model, synthesis_json, created_at, updated_at
        FROM stage2_readings
        WHERE user_id = ${userId} AND chart_key = ${key} AND perspective = ${perspective}
        LIMIT 1
      `
      return rows[0] || null
    },

    async saveStage2Reading({ userId, chartKey, perspective, provider, model, synthesis }) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      const rows = await sql`
        INSERT INTO stage2_readings (user_id, chart_key, perspective, provider, model, synthesis_json)
        VALUES (${userId}, ${key}, ${perspective}, ${provider}, ${model}, ${JSON.stringify(synthesis)}::jsonb)
        ON CONFLICT (user_id, chart_key, perspective) DO UPDATE
          SET provider = EXCLUDED.provider,
              model = EXCLUDED.model,
              synthesis_json = EXCLUDED.synthesis_json,
              updated_at = now()
        RETURNING id, chart_key, perspective, provider, model, synthesis_json, created_at, updated_at
      `
      return rows[0]
    },

    async listSavedCharts(userId) {
      const sql = getSql()
      return sql`
        SELECT sc.id, sc.chart_key, sc.label, sc.sky_mode, sc.birth_params_json,
               sc.created_at, sc.updated_at,
               (cu.id IS NOT NULL) AS unlocked,
               COALESCE(cu.reimprovise_remaining, 0) AS reimprovise_remaining,
               COALESCE(cu.followups_remaining, 0) AS followups_remaining
        FROM saved_charts sc
        LEFT JOIN chart_unlocks cu
          ON cu.user_id = sc.user_id AND cu.chart_key = sc.chart_key
        WHERE sc.user_id = ${userId}
        ORDER BY sc.updated_at DESC
      `
    },

    async upsertSavedChart({ userId, chartKey, label, skyMode = 'birth', birthParams = null }) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      const rows = await sql`
        INSERT INTO saved_charts (user_id, chart_key, label, sky_mode, birth_params_json)
        VALUES (${userId}, ${key}, ${label}, ${skyMode}, ${birthParams ? JSON.stringify(birthParams) : null}::jsonb)
        ON CONFLICT (user_id, chart_key) DO UPDATE
          SET label = EXCLUDED.label,
              sky_mode = EXCLUDED.sky_mode,
              birth_params_json = COALESCE(EXCLUDED.birth_params_json, saved_charts.birth_params_json),
              updated_at = now()
        RETURNING id, chart_key, label, sky_mode, birth_params_json, created_at, updated_at
      `
      return rows[0]
    },

    async deleteSavedChart(userId, chartId) {
      const sql = getSql()
      const rows = await sql`
        DELETE FROM saved_charts
        WHERE id = ${chartId} AND user_id = ${userId}
        RETURNING id, chart_key
      `
      return rows[0] || null
    },

    async listDialogues(userId, chartKey) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      return sql`
        SELECT id, role, content, model, created_at
        FROM chart_dialogues
        WHERE user_id = ${userId} AND chart_key = ${key}
        ORDER BY created_at ASC
      `
    },

    async appendDialogue({ userId, chartKey, role, content, model = null }) {
      const key = normalizeChartKey(chartKey)
      const sql = getSql()
      const rows = await sql`
        INSERT INTO chart_dialogues (user_id, chart_key, role, content, model)
        VALUES (${userId}, ${key}, ${role}, ${content}, ${model})
        RETURNING id, role, content, model, created_at
      `
      return rows[0]
    },
  }
}

export function getStore() {
  return storeOverride || createNeonStore()
}

// Deterministic in-memory store for unit & integration tests (zero network)
export function createMemoryStore() {
  const users = new Map() // id -> user
  const usersByEmail = new Map() // email -> id
  const authTokens = []
  const sessions = new Map() // tokenHash -> { userId, expiresAt }
  const stripeEvents = new Set()
  const ledger = []
  const unlocks = new Map() // `${userId}|${chartKey}` -> unlock
  const readings = new Map() // `${userId}|${chartKey}|${perspective}` -> reading
  const savedCharts = new Map() // id -> chart
  const dialogues = []

  return {
    async findOrCreateUser(email, stripeCustomerId = null) {
      const normalized = normalizeEmail(email)
      const existingId = usersByEmail.get(normalized)
      if (existingId) {
        const u = users.get(existingId)
        if (stripeCustomerId && !u.stripe_customer_id) u.stripe_customer_id = stripeCustomerId
        return u
      }
      const u = {
        id: randomUUID(),
        email: normalized,
        stripe_customer_id: stripeCustomerId,
        created_at: new Date().toISOString(),
      }
      users.set(u.id, u)
      usersByEmail.set(normalized, u.id)
      return u
    },
    async getUserById(userId) {
      return users.get(userId) || null
    },
    async createAuthToken({ email, tokenHash, codeHash, expiresAt }) {
      const rec = {
        id: randomUUID(),
        email: normalizeEmail(email),
        token_hash: tokenHash,
        code_hash: codeHash,
        expires_at: new Date(expiresAt).toISOString(),
        consumed_at: null,
        created_at: new Date().toISOString(),
      }
      authTokens.push(rec)
      return rec
    },
    async consumeAuthTokenByMagicHash(tokenHash) {
      const now = Date.now()
      const rec = authTokens.find(
        t => t.token_hash === tokenHash && !t.consumed_at && new Date(t.expires_at).getTime() > now
      )
      if (!rec) return null
      rec.consumed_at = new Date().toISOString()
      return { id: rec.id, email: rec.email }
    },
    async consumeAuthTokenByCode(email, codeHash) {
      const normalized = normalizeEmail(email)
      const now = Date.now()
      for (let i = authTokens.length - 1; i >= 0; i -= 1) {
        const t = authTokens[i]
        if (t.email === normalized && t.code_hash === codeHash && !t.consumed_at && new Date(t.expires_at).getTime() > now) {
          t.consumed_at = new Date().toISOString()
          return { id: t.id, email: t.email }
        }
      }
      return null
    },
    async createSession({ userId, tokenHash, expiresAt }) {
      const rec = { id: randomUUID(), user_id: userId, token_hash: tokenHash, expires_at: new Date(expiresAt).toISOString() }
      sessions.set(tokenHash, rec)
      return rec
    },
    async getSessionUser(tokenHash) {
      const s = sessions.get(tokenHash)
      if (!s || new Date(s.expires_at).getTime() <= Date.now()) return null
      const u = users.get(s.user_id)
      if (!u) return null
      return { ...u, session_expires_at: s.expires_at }
    },
    async deleteSession(tokenHash) {
      sessions.delete(tokenHash)
    },
    async recordStripeEvent(eventId) {
      if (stripeEvents.has(eventId)) return false
      stripeEvents.add(eventId)
      return true
    },
    async getCreditBalance(userId) {
      return ledger.filter(l => l.user_id === userId).reduce((sum, l) => sum + l.delta, 0)
    },
    async addCredits({ userId, delta, reason, stripeSessionId = null, chartKey = null }) {
      if (stripeSessionId && ledger.some(l => l.stripe_session_id === stripeSessionId)) {
        return null
      }
      const entry = {
        id: randomUUID(),
        user_id: userId,
        delta,
        reason,
        stripe_session_id: stripeSessionId,
        chart_key: chartKey ? normalizeChartKey(chartKey) : null,
        created_at: new Date().toISOString(),
      }
      ledger.push(entry)
      return entry
    },
    async getChartUnlock(userId, chartKey) {
      return unlocks.get(`${userId}|${normalizeChartKey(chartKey)}`) || null
    },
    async listChartUnlocks(userId) {
      return [...unlocks.values()].filter(u => u.user_id === userId)
    },
    async unlockChartWithCredit({ userId, chartKey }) {
      const normalizedKey = normalizeChartKey(chartKey)
      const key = `${userId}|${normalizedKey}`
      const existing = unlocks.get(key)
      if (existing) return { unlock: existing, alreadyUnlocked: true }
      const balance = await this.getCreditBalance(userId)
      if (balance < 1) return { unlock: null, insufficientCredits: true }
      await this.addCredits({ userId, delta: -1, reason: 'unlock_chart', chartKey: normalizedKey })
      const unlock = {
        id: randomUUID(),
        user_id: userId,
        chart_key: normalizedKey,
        reimprovise_remaining: 1,
        followups_remaining: 10,
        created_at: new Date().toISOString(),
      }
      unlocks.set(key, unlock)
      return { unlock, alreadyUnlocked: false }
    },
    async decrementReimprovise(userId, chartKey) {
      const u = unlocks.get(`${userId}|${normalizeChartKey(chartKey)}`)
      if (!u || u.reimprovise_remaining <= 0) return null
      u.reimprovise_remaining -= 1
      return u
    },
    async decrementFollowups(userId, chartKey) {
      const u = unlocks.get(`${userId}|${normalizeChartKey(chartKey)}`)
      if (!u || u.followups_remaining <= 0) return null
      u.followups_remaining -= 1
      return u
    },
    async getStage2Reading(userId, chartKey, perspective) {
      return readings.get(`${userId}|${normalizeChartKey(chartKey)}|${perspective}`) || null
    },
    async saveStage2Reading({ userId, chartKey, perspective, provider, model, synthesis }) {
      const normalizedKey = normalizeChartKey(chartKey)
      const key = `${userId}|${normalizedKey}|${perspective}`
      const existing = readings.get(key)
      const rec = {
        id: existing?.id || randomUUID(),
        user_id: userId,
        chart_key: normalizedKey,
        perspective,
        provider,
        model,
        synthesis_json: synthesis,
        created_at: existing?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      readings.set(key, rec)
      return rec
    },
    async listSavedCharts(userId) {
      return [...savedCharts.values()]
        .filter(c => c.user_id === userId)
        .map(c => {
          const u = unlocks.get(`${userId}|${c.chart_key}`)
          return {
            ...c,
            unlocked: Boolean(u),
            reimprovise_remaining: u?.reimprovise_remaining ?? 0,
            followups_remaining: u?.followups_remaining ?? 0,
          }
        })
    },
    async upsertSavedChart({ userId, chartKey, label, skyMode = 'birth', birthParams = null }) {
      const normalizedKey = normalizeChartKey(chartKey)
      const existing = [...savedCharts.values()].find(c => c.user_id === userId && c.chart_key === normalizedKey)
      if (existing) {
        existing.label = label
        existing.sky_mode = skyMode
        if (birthParams) existing.birth_params_json = birthParams
        existing.updated_at = new Date().toISOString()
        return existing
      }
      const rec = {
        id: randomUUID(),
        user_id: userId,
        chart_key: normalizedKey,
        label,
        sky_mode: skyMode,
        birth_params_json: birthParams,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      savedCharts.set(rec.id, rec)
      return rec
    },
    async deleteSavedChart(userId, chartId) {
      const rec = savedCharts.get(chartId)
      if (!rec || rec.user_id !== userId) return null
      savedCharts.delete(chartId)
      return { id: rec.id, chart_key: rec.chart_key }
    },
    async listDialogues(userId, chartKey) {
      const normalizedKey = normalizeChartKey(chartKey)
      return dialogues.filter(d => d.user_id === userId && d.chart_key === normalizedKey)
    },
    async appendDialogue({ userId, chartKey, role, content, model = null }) {
      const rec = {
        id: randomUUID(),
        user_id: userId,
        chart_key: normalizeChartKey(chartKey),
        role,
        content,
        model,
        created_at: new Date().toISOString(),
      }
      dialogues.push(rec)
      return rec
    },
  }
}
