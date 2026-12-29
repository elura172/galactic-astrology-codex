import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const VERCEL_DEADLINE_MS = 52_000
const LOCAL_DEADLINE_MS = 120_000
const MIN_REMAINING_MS = 3_000
const MAX_RETRY_ATTEMPTS = 2

const STAGE2_STRING_FIELDS = [
  'richFinalSentence',
  'alchemicalCrucible',
  'starlineSeedVow',
  'dualMirrorBridge',
]

const STAGE2_ARRAY_SCHEMA = {
  courts: {
    stringFields: ['planetName', 'focusTitle', 'narrative'],
    narrativeFields: ['narrative', 'focusTitle'],
  },
  lattice: {
    stringFields: ['family', 'pairTitle', 'headline', 'bodyText'],
    narrativeFields: ['bodyText', 'headline'],
  },
  tightConjunctions: {
    stringFields: ['title', 'prose'],
    narrativeFields: ['prose'],
  },
  workingConjunctions: {
    stringFields: ['title', 'prose'],
    narrativeFields: ['prose'],
  },
  followUpThreads: {
    stringFields: ['id', 'label', 'promptQuestion', 'transmission'],
    narrativeFields: ['transmission'],
  },
}

// Vercel's deployment filesystem is read-only. Keep its opportunistic cache in
// the function's writable temp directory; local development keeps the repo cache.
function getSynthesisCacheDir(overrideDir) {
  if (overrideDir) return overrideDir
  return process.env.VERCEL
    ? '/tmp/codex-synthesis-cache'
    : new URL('../.cache/synthesis/', import.meta.url).pathname
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function defaultSleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function loadLocalEnvKeys() {
  const keys = {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY || '',
    DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY || '',
    LM_STUDIO_URL: process.env.LM_STUDIO_URL || 'http://127.0.0.1:1234/v1',
  }

  const candidatePaths = [
    new URL('../.env.local', import.meta.url).pathname,
    new URL('../.env', import.meta.url).pathname,
    join(homedir(), '.hermes', '.env'),
  ]

  for (const p of candidatePaths) {
    if (!existsSync(p)) continue
    try {
      const content = readFileSync(p, 'utf8')
      for (const line of content.split('\n')) {
        const match = line.match(/^([A-Z0-9_]+)=(.*)$/)
        if (!match) continue
        const [, k, rawVal] = match
        const val = rawVal.trim().replace(/^["']|["']$/g, '')
        if (val && !keys[k]) {
          keys[k] = val
        }
      }
    } catch {
      // ignore unreadable env file
    }
  }
  return keys
}

const SYSTEM_PROMPT = `You are the Galactic Astrology Codex Alchemist — a master astrologer, mythologist, and poetic depth-psychologist.
You receive a deterministic Stage-1 Natal / Heliocentric Evidence Packet containing:
1. POPULATED PLANETARY COURTS: Major planets ("Kings/Queens") and the specific minor-planet/asteroid courtiers standing within 3° of them, with their exact orbs and mythic lore.
2. THE ECLIPTIC LATTICE: Ultra-tight decagonal aspects (36° Steps, 72° Gifts, 108° Vows, 144° Spirals, 180° Mirrors) with orbs often under 0.05° ("structural ironwork of the soul").
3. TIGHTEST (<1°) & WORKING (1°–2.6°) CONJUNCTIONS: Specific asteroid-planet fusions.
4. STAR LINEAGE BRAID & 10-GATE WALK: The active star lineage rings (Sirius, Lyra, Arcturus, Pleiades, Orion, Andromeda, Vega, Aldebaran, Antares, Polaris, Alpha Centauri, Galactic Core).

YOUR TASK:
Improvise fresh, vivid, bespoke metaphors that express the *alchemy* of these exact configurations.
- NEVER use repetitive mad-libs or formulaic sentence skeletons.
- In every Planetary Court, explain how ALL of its courtiers interact together as a single living council or alchemical vessel under that planet's command (for example, how Hygiea + Goethe + Poësia + Dao inside Mars fuse somatic health, Romantic polymathy, lyric poetry, and non-resistant wu-wei into one martial art).
- In every Ecliptic Lattice aspect, treat orbs ≤ 0.05° as crystalline, unavoidable geometric resonances in the psyche. Give each pair a bold, memorable Archetypal Collision Headline ("Poetic Expression meets Good Governance.") followed by a 2–3 sentence synthesis of what contract, mirror, apprenticeship, spiral, or gift they forge together.
- In every Tightest & Working Conjunction, briefly evoke the asteroid's mythological or historical backstory, then illuminate how it infuses the host planet's psychological drive, including both its high gift and its shadow/initiation edge.

Return ONLY valid JSON matching this exact structure (no markdown fences needed, or standard JSON):
{
  "richFinalSentence": "A luminous 1-2 sentence opening thesis capturing the entire chart's alchemical signature.",
  "alchemicalCrucible": "A rich 3-4 sentence paragraph synthesizing how the primary Planetary Courts and the tightest 108°/180°/72° Lattice aspects work together as one living architecture in this person's life.",
  "starlineSeedVow": "A bespoke first-person consecration vow ('I am a carrier of...') woven from their exact Courts, Lattice Vows, and Star Lineage.",
  "courts": [
    {
      "planetName": "Exact planetName from input (e.g. Venus, Mars, Jupiter)",
      "focusTitle": "Evocative 3-6 word Archetypal Title (e.g. 'Intellectualized Devotion', 'The Sacred Warrior', 'Sovereignty Through the Underworld')",
      "narrative": "3-4 vivid sentences improvising fresh metaphors for how this planet directs all of its courtiers together as one unified force."
    }
  ],
  "lattice": [
    {
      "family": "Exact family from input (Vow, Mirror, Step, Spiral, or Gift)",
      "pairTitle": "Exact pairTitle from input (e.g. 'Poësia × Eukrate')",
      "headline": "Crisp archetypal collision headline ending in a period (e.g. 'Poetic Expression meets Good Governance & Sovereign Capability.')",
      "bodyText": "2-3 incisive sentences explaining the alchemical contract, tension, or genius between these two specific archetypes at this exact angle."
    }
  ],
  "tightConjunctions": [
    {
      "title": "Exact title from input (e.g. 'Okyrhoe (52872) conjunct Neptune (0.63° Orb)')",
      "prose": "3 sentences: the asteroid's mythic/historical essence, how it blends with the host planet's psychological engine, and the behavioral gift + initiation challenge."
    }
  ],
  "workingConjunctions": [
    {
      "title": "Exact title from input",
      "prose": "2-3 sentences: mythic essence, planetary fusion, and active behavioral expression in relationships, craft, or psyche."
    }
  ],
  "dualMirrorBridge": "2-3 sentences weaving the Dual-Mirror between their Earth Vessel (Geocentric incarnational self) and their Solar Soul Root (Heliocentric sun-centered architecture).",
  "followUpThreads": [
    {
      "id": "thread-1",
      "label": "Short 3-5 word button label (e.g. 'Map Mars’s Court in Action', 'Unpack Your 108° Vows')",
      "promptQuestion": "Evocative question inviting them to look closer (e.g. 'Would you like to map how Mars’s heavy Court uses its Lattice Steps and Gifts to take action?')",
      "transmission": "A rich, bespoke 4-5 sentence deep-dive transmission answering that exact question for their chart's geometry."
    },
    {
      "id": "thread-2",
      "label": "Second chart-specific button label",
      "promptQuestion": "Second chart-specific question exploring their tightest Lattice Vows or Mirror axis",
      "transmission": "4-5 sentence deep-dive transmission unpacking that exact structural contract."
    },
    {
      "id": "thread-3",
      "label": "Third chart-specific button label",
      "promptQuestion": "Third chart-specific question bridging their Dual-Mirror (Earth Vessel vs Solar Root) or Star Lineage Braid",
      "transmission": "4-5 sentence deep-dive transmission illuminating how to embody this daily."
    }
  ]
}`

function buildUserPrompt(packet) {
  const courtsText = (packet.synthesizedCourts || [])
    .map(c => {
      const members = c.courtiers
        .map(m => `${m.name} (#${m.cat}, ${m.orbLabel}, ${m.tier}${m.cazimi ? ', CAZIMI' : ''} — ${m.epithet}: ${m.office})`)
        .join('; ')
      const courtTag = c.hasCazimi ? ' [CAZIMI]' : (c.isSolarRootEarth ? ' [SOLAR ROOT EARTH]' : '')
      return `- ${c.planetName}'s Court${courtTag} (${c.planetSubtitle}): ${members}`
    })
    .join('\n')

  const latticeText = (packet.eclipticLattice || [])
    .flatMap(g =>
      g.aspects.map(a => {
        const anchorTag = a.planetAnchored ? 'Planet-Anchored' : 'Asteroid Lattice'
        return `- [${g.family} · ${anchorTag} · ${g.title}] ${a.pairTitle} (${a.orbLabel}): ${a.headline}`
      })
    )
    .join('\n')

  const tightText = (packet.tightConjunctions || [])
    .map(c => `- ${c.title}${c.cazimi ? ' [CAZIMI ≤0.26°]' : (c.coreExact ? ' [CORE-EXACT ≤0.25°]' : '')} [Seed lore: ${c.prose}]`)
    .join('\n')

  const workingText = (packet.workingConjunctions || [])
    .map(c => `- ${c.title} [Seed lore: ${c.prose}]`)
    .join('\n')

  const dualText = (packet.dualMirrorSummary || '')
  const invariantsText = (packet.crossFrameInvariants || [])
    .slice(0, 6)
    .map(inv => `${inv.glyphName} ☌ ${inv.planetName} (${inv.primaryOrb.toFixed(2)}° / ${inv.companionOrb.toFixed(2)}° — ${inv.epithet})`)
    .join('; ')

  return `Synthesize this ${packet.perspective || 'geocentric'} chart (${packet.skyMode || 'birth'} mode) into fresh, non-repetitive alchemical metaphors.

STAR LINEAGE BRAID: ${packet.braidLineageName} (Echo: ${packet.echoLineageName})
SPEAKING GATES: ${packet.speakingGatesSummary || 'Measured across the 10-gate decagon'}
DUAL-MIRROR COMPANION FRAME: ${dualText || 'Earth Vessel & Solar Soul Root'}
CROSS-FRAME INVARIANTS (BEDROCK IN BOTH GEO & HELIO): ${invariantsText || 'None measured in both frames'}

1. POPULATED PLANETARY COURTS (ORDERED BY PROMINENCE):
${courtsText || 'None within 3°'}

2. THE ECLIPTIC LATTICE (PLANET-ANCHORED GEOMETRY PRIORITIZED):
${latticeText || 'None'}

3. TIGHTEST CONJUNCTIONS (< 1°):
${tightText || 'None under 1°'}

4. WORKING CONJUNCTIONS (1° to 2.6°):
${workingText || 'None in 1°–2.6° range'}

Remember: Keep every planetName, family, pairTitle, and conjunction title matching the input list so they map back cleanly, honor Cazimi / Planet-Anchored / Cross-Frame Invariant markers as structural bedrock, and make every focusTitle, headline, narrative, and prose deeply original, specific, and alive.`
}

export function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  let parsed
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) {
      parsed = JSON.parse(cleaned.slice(start, end + 1))
    } else {
      throw new Error('Model response did not contain valid JSON.')
    }
  }
  if (!isPlainObject(parsed)) {
    throw new Error('Model response did not contain a valid JSON object.')
  }
  return parsed
}

export function validateStage2Synthesis(value) {
  if (!isPlainObject(value)) {
    return { valid: false, error: 'Stage-2 synthesis must be a plain object.' }
  }

  let hasNarrative = false

  for (const field of STAGE2_STRING_FIELDS) {
    if (value[field] === undefined) continue
    if (typeof value[field] !== 'string') {
      return { valid: false, error: `Field "${field}" must be a string.` }
    }
    if (value[field].trim().length > 0) {
      hasNarrative = true
    }
  }

  for (const [field, schema] of Object.entries(STAGE2_ARRAY_SCHEMA)) {
    if (value[field] === undefined) continue
    if (!Array.isArray(value[field])) {
      return { valid: false, error: `Field "${field}" must be an array.` }
    }
    for (let i = 0; i < value[field].length; i += 1) {
      const item = value[field][i]
      if (!isPlainObject(item)) {
        return { valid: false, error: `Field "${field}[${i}]" must be a plain object.` }
      }
      for (const prop of schema.stringFields) {
        if (item[prop] !== undefined && typeof item[prop] !== 'string') {
          return { valid: false, error: `Field "${field}[${i}].${prop}" must be a string.` }
        }
      }
      for (const prop of schema.narrativeFields) {
        if (typeof item[prop] === 'string' && item[prop].trim().length > 0) {
          hasNarrative = true
        }
      }
    }
  }

  if (!hasNarrative) {
    return { valid: false, error: 'Stage-2 synthesis must contain at least one non-empty narrative field.' }
  }

  return { valid: true }
}

function isRetryableStatus(status) {
  return status === 429 || (status >= 500 && status < 600)
}

async function fetchJsonWithRetry({
  url,
  init,
  label,
  deadlineAt,
  perCallTimeoutMs,
  retryDelayMs,
  maxAttempts = MAX_RETRY_ATTEMPTS,
  now = Date.now,
  sleep = defaultSleep,
  fetchImpl = fetch,
}) {
  const isVercel = Boolean(process.env.VERCEL)
  const effectiveDeadlineAt = deadlineAt ?? (now() + (isVercel ? VERCEL_DEADLINE_MS : LOCAL_DEADLINE_MS))
  const effectivePerCallTimeoutMs = perCallTimeoutMs ?? (isVercel ? 16_000 : 28_000)
  const effectiveRetryDelayMs = retryDelayMs ?? (isVercel ? 600 : 900)
  let lastError = null

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (attempt > 0) {
      const remainingBeforeBackoff = effectiveDeadlineAt - now()
      if (remainingBeforeBackoff - effectiveRetryDelayMs < MIN_REMAINING_MS) {
        break
      }
      if (effectiveRetryDelayMs > 0) {
        await sleep(effectiveRetryDelayMs)
      }
    }

    const remainingMs = effectiveDeadlineAt - now()
    if (remainingMs < MIN_REMAINING_MS) {
      lastError = lastError || new Error(`${label} skipped: deadline budget exhausted (${Math.max(0, Math.round(remainingMs))}ms remaining)`)
      break
    }

    const timeoutMs = Math.max(1, Math.floor(Math.min(effectivePerCallTimeoutMs, remainingMs)))
    let response
    try {
      response = await fetchImpl(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      lastError = new Error(`${label} request failed: ${err?.message || String(err)}`)
      continue
    }

    if (response.ok) {
      try {
        return await response.json()
      } catch (err) {
        lastError = new Error(`${label} response body failed: ${err?.message || String(err)}`)
        continue
      }
    }

    const errText = await response.text().catch(() => '')
    lastError = new Error(`${label} HTTP ${response.status}: ${errText.slice(0, 180)}`)
    if (!isRetryableStatus(response.status)) break
  }

  throw lastError || new Error(`${label} failed after retries.`)
}

async function callGemini({
  apiKey,
  model,
  userPrompt,
  systemPrompt = SYSTEM_PROMPT,
  jsonMode = true,
  deadlineAt,
  perCallTimeoutMs,
  retryDelayMs,
  now,
  sleep,
  fetchImpl,
}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
  const generationConfig = {
    temperature: jsonMode ? 0.75 : 0.72,
    ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
  }
  const data = await fetchJsonWithRetry({
    url,
    label: `Gemini (${model})`,
    deadlineAt,
    perCallTimeoutMs,
    retryDelayMs,
    now,
    sleep,
    fetchImpl,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig,
      }),
    },
  })

  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
  return {
    parsed: jsonMode ? extractJsonObject(text) : text.trim(),
    modelUsed: model,
    provider: 'gemini',
  }
}

async function callOpenAiCompatible({
  baseUrl,
  apiKey,
  model,
  userPrompt,
  providerName,
  systemPrompt = SYSTEM_PROMPT,
  jsonMode = true,
  deadlineAt,
  perCallTimeoutMs,
  retryDelayMs,
  now,
  sleep,
  fetchImpl,
}) {
  const headers = { 'Content-Type': 'application/json' }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  if (providerName === 'openrouter') {
    headers['HTTP-Referer'] = process.env.APP_URL || 'https://galactic-astrology-codex.vercel.app'
    headers['X-Title'] = 'Galactic Astrology Codex'
  }
  const data = await fetchJsonWithRetry({
    url: `${baseUrl.replace(/\/$/, '')}/chat/completions`,
    label: `${providerName} (${model})`,
    deadlineAt,
    perCallTimeoutMs,
    retryDelayMs,
    now,
    sleep,
    fetchImpl,
    init: {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: jsonMode ? 0.75 : 0.72,
        ...(jsonMode && providerName !== 'lm-studio-local' ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    },
  })

  const text = data?.choices?.[0]?.message?.content || ''
  return {
    parsed: jsonMode ? extractJsonObject(text) : text.trim(),
    modelUsed: model,
    provider: providerName,
  }
}

let alchemistOverride = null

export function setAlchemistOverride(override) {
  alchemistOverride = override || null
}

export async function runStage2Alchemist({
  packet,
  preferredEngine = 'auto',
  bypassCache = false,
  paidMode = false,
  cacheDir,
  deadlineMs,
  retryDelayMs,
  now = Date.now,
  sleep = defaultSleep,
  fetchImpl = fetch,
}) {
  if (alchemistOverride?.runStage2Alchemist) {
    return alchemistOverride.runStage2Alchemist({ packet, preferredEngine, bypassCache, paidMode })
  }
  const isVercel = Boolean(process.env.VERCEL)
  const resolvedCacheDir = getSynthesisCacheDir(cacheDir)
  await mkdir(resolvedCacheDir, { recursive: true })

  // Deterministic cache key from the chart's courts + lattice + perspective + engine
  const fingerprintPayload = JSON.stringify({
    engine: preferredEngine,
    paidMode,
    perspective: packet.perspective,
    courts: (packet.synthesizedCourts || []).map(c => [
      c.planetName,
      c.courtiers.map(m => `${m.name}:${m.orbLabel}`),
    ]),
    lattice: (packet.eclipticLattice || []).map(g => [
      g.family,
      g.aspects.map(a => `${a.pairTitle}:${a.orbLabel}`),
    ]),
  })
  const hash = createHash('sha256').update(fingerprintPayload).digest('hex').slice(0, 20)
  const cachePath = join(resolvedCacheDir, `stage2_${hash}.json`)

  if (!bypassCache) {
    try {
      const cached = JSON.parse(await readFile(cachePath, 'utf8'))
      if (isPlainObject(cached) && validateStage2Synthesis(cached.synthesis).valid) {
        return { ...cached, cached: true }
      }
    } catch {
      // cache miss
    }
  }

  const keys = loadLocalEnvKeys()
  const userPrompt = buildUserPrompt(packet)
  const totalBudgetMs = deadlineMs ?? (isVercel ? VERCEL_DEADLINE_MS : LOCAL_DEADLINE_MS)
  const deadlineAt = now() + totalBudgetMs
  const perCallTimeoutMs = isVercel ? 16_000 : 28_000
  const resolvedRetryDelayMs = retryDelayMs ?? (isVercel ? 600 : 900)
  const sharedOpts = {
    deadlineAt,
    perCallTimeoutMs,
    retryDelayMs: resolvedRetryDelayMs,
    now,
    sleep,
    fetchImpl,
  }

  const attempts = []
  const seenAttempts = new Set()
  const queueAttempt = (provider, model, run) => {
    const key = `${provider}:${model}`
    if (seenAttempts.has(key)) return
    seenAttempts.add(key)
    attempts.push({ provider, model, run })
  }
  const allowLocalEngine = !isVercel && !paidMode
  const paidGeminiPrimary = process.env.GEMINI_PAID_MODEL || 'gemini-2.5-pro'
  const paidOpenRouterModel = process.env.OPENROUTER_PAID_MODEL || 'google/gemini-4-argon'
  const paidOpenRouterFallback = process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemini-3.8-flash'

  if (preferredEngine === 'lmstudio' && allowLocalEngine) {
    queueAttempt('lm-studio-local', 'gemma-4-e4b-it', () =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'gemma-4-e4b-it',
        userPrompt,
        providerName: 'lm-studio-local',
        ...sharedOpts,
      })
    )
  } else if (preferredEngine === 'openrouter' && keys.OPENROUTER_API_KEY) {
    queueAttempt('openrouter', paidOpenRouterModel, () =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
        ...sharedOpts,
      })
    )
  }

  // Primary OpenRouter paid model first when no direct GEMINI_API_KEY is configured, or after Gemini direct
  if (keys.GEMINI_API_KEY) {
    if (paidMode) {
      queueAttempt('gemini', paidGeminiPrimary, () =>
        callGemini({
          apiKey: keys.GEMINI_API_KEY,
          model: paidGeminiPrimary,
          userPrompt,
          ...sharedOpts,
        })
      )
    }
    queueAttempt('gemini', 'gemini-3-flash-preview', () =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: 'gemini-3-flash-preview',
        userPrompt,
        ...sharedOpts,
      })
    )
    if (!paidMode) {
      queueAttempt('gemini', 'gemini-flash-lite-latest', () =>
        callGemini({
          apiKey: keys.GEMINI_API_KEY,
          model: 'gemini-flash-lite-latest',
          userPrompt,
          ...sharedOpts,
        })
      )
    }
  }

  if (keys.OPENROUTER_API_KEY) {
    queueAttempt('openrouter', paidOpenRouterModel, () =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
        ...sharedOpts,
      })
    )
    if (paidOpenRouterFallback && paidOpenRouterFallback !== paidOpenRouterModel) {
      queueAttempt('openrouter', paidOpenRouterFallback, () =>
        callOpenAiCompatible({
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: keys.OPENROUTER_API_KEY,
          model: paidOpenRouterFallback,
          userPrompt,
          providerName: 'openrouter',
          ...sharedOpts,
        })
      )
    }
  }

  if (allowLocalEngine) {
    queueAttempt('lm-studio-local', 'local-model', () =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'local-model',
        userPrompt,
        providerName: 'lm-studio-local',
        ...sharedOpts,
      })
    )
  }

  const errors = []
  for (const attempt of attempts) {
    const remainingMs = deadlineAt - now()
    if (remainingMs < MIN_REMAINING_MS) {
      errors.push(`Deadline budget exhausted before ${attempt.provider} (${attempt.model})`)
      break
    }
    try {
      const result = await attempt.run()
      const validation = validateStage2Synthesis(result.parsed)
      if (!validation.valid) {
        throw new Error(`${result.provider} (${result.modelUsed}) returned invalid Stage-2 synthesis: ${validation.error}`)
      }
      const payload = {
        ok: true,
        stage: 2,
        provider: result.provider,
        model: result.modelUsed,
        generatedAt: new Date(now()).toISOString(),
        synthesis: result.parsed,
      }
      await writeFile(cachePath, JSON.stringify(payload, null, 2), { mode: 0o600 }).catch(() => {})
      return { ...payload, cached: false }
    } catch (err) {
      errors.push(err.message)
    }
  }

  throw new Error(`All Stage-2 AI engines failed: ${errors.join(' | ')}`)
}

const DIALOGUE_SYSTEM_PROMPT = `You are the Galactic Astrology Codex Alchemist speaking in a private, grounded follow-up dialogue about a person's unlocked chart.
You have their deterministic Stage-1 Evidence Packet (Planetary Courts, Ecliptic Lattice chords, Conjunctions, Cross-Frame Invariants, Star Lineage Braid) and their Stage-2 Alchemical Synthesis.

RULES:
- Answer the user's exact question directly, referencing the specific planets, minor planets/asteroids, exact orbs, and chords present in their chart.
- Never invent placements or orbs that are not in the supplied evidence.
- Keep your response lucid, poetic yet practical, and concise (2–4 focused paragraphs, ~150–260 words).
- Offer concrete somatic, creative, or relational ways to work with the geometry they asked about.`

export async function runChartDialogueTurn({
  packet,
  stage2Synthesis = null,
  history = [],
  question,
  deadlineMs,
  retryDelayMs,
  now = Date.now,
  sleep = defaultSleep,
  fetchImpl = fetch,
}) {
  if (alchemistOverride?.runChartDialogueTurn) {
    return alchemistOverride.runChartDialogueTurn({ packet, stage2Synthesis, history, question })
  }
  const isVercel = Boolean(process.env.VERCEL)
  const keys = loadLocalEnvKeys()
  const paidGeminiPrimary = process.env.GEMINI_PAID_MODEL || 'gemini-2.5-pro'
  const paidOpenRouterModel = process.env.OPENROUTER_PAID_MODEL || 'google/gemini-4-argon'
  const paidOpenRouterFallback = process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemini-3.8-flash'

  const priorTurns = (history || [])
    .slice(-8)
    .map(m => `${m.role === 'user' ? 'Seeker' : 'Alchemist'}: ${m.content}`)
    .join('\n\n')

  const synthSummary = stage2Synthesis
    ? `PRIOR STAGE-2 SYNTHESIS:\n- Thesis: ${stage2Synthesis.richFinalSentence || ''}\n- Crucible: ${stage2Synthesis.alchemicalCrucible || ''}\n- Dual-Mirror: ${stage2Synthesis.dualMirrorBridge || ''}`
    : ''

  const userPrompt = `${buildUserPrompt(packet)}

${synthSummary}

${priorTurns ? `CONVERSATION SO FAR:\n${priorTurns}\n\n` : ''}NEW QUESTION FROM SEEKER:
${question}`

  const totalBudgetMs = deadlineMs ?? (isVercel ? VERCEL_DEADLINE_MS : LOCAL_DEADLINE_MS)
  const deadlineAt = now() + totalBudgetMs
  const perCallTimeoutMs = isVercel ? 16_000 : 28_000
  const resolvedRetryDelayMs = retryDelayMs ?? (isVercel ? 600 : 900)
  const sharedOpts = {
    deadlineAt,
    perCallTimeoutMs,
    retryDelayMs: resolvedRetryDelayMs,
    now,
    sleep,
    fetchImpl,
  }

  const attempts = []
  const seenAttempts = new Set()
  const queueAttempt = (provider, model, run) => {
    const key = `${provider}:${model}`
    if (seenAttempts.has(key)) return
    seenAttempts.add(key)
    attempts.push({ provider, model, run })
  }

  if (keys.GEMINI_API_KEY) {
    queueAttempt('gemini', paidGeminiPrimary, () =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: paidGeminiPrimary,
        userPrompt,
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
        ...sharedOpts,
      })
    )
    queueAttempt('gemini', 'gemini-3-flash-preview', () =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: 'gemini-3-flash-preview',
        userPrompt,
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
        ...sharedOpts,
      })
    )
  }
  if (keys.OPENROUTER_API_KEY) {
    queueAttempt('openrouter', paidOpenRouterModel, () =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
        ...sharedOpts,
      })
    )
    if (paidOpenRouterFallback && paidOpenRouterFallback !== paidOpenRouterModel) {
      queueAttempt('openrouter', paidOpenRouterFallback, () =>
        callOpenAiCompatible({
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: keys.OPENROUTER_API_KEY,
          model: paidOpenRouterFallback,
          userPrompt,
          providerName: 'openrouter',
          systemPrompt: DIALOGUE_SYSTEM_PROMPT,
          jsonMode: false,
          ...sharedOpts,
        })
      )
    }
  }

  if (!attempts.length) {
    throw new Error('AI dialogue is not configured for this deployment.')
  }

  const errors = []
  for (const attempt of attempts) {
    const remainingMs = deadlineAt - now()
    if (remainingMs < MIN_REMAINING_MS) {
      errors.push(`Deadline budget exhausted before ${attempt.provider} (${attempt.model})`)
      break
    }
    try {
      const result = await attempt.run()
      if (!result.parsed || result.parsed.length < 20) {
        throw new Error('Empty dialogue response.')
      }
      return {
        ok: true,
        content: result.parsed,
        provider: result.provider,
        model: result.modelUsed,
      }
    } catch (err) {
      errors.push(err.message)
    }
  }

  throw new Error(`All dialogue engines failed: ${errors.join(' | ')}`)
}
