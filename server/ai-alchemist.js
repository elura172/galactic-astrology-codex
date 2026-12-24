import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

// Vercel's deployment filesystem is read-only. Keep its opportunistic cache in
// the function's writable temp directory; local development keeps the repo cache.
export const VERCEL_TOTAL_BUDGET_MS = 52_000
export const VERCEL_ATTEMPT_TIMEOUT_MS = 16_000
export const LOCAL_ATTEMPT_TIMEOUT_MS = 28_000

function defaultSynthesisCacheDir(isVercel) {
  return isVercel
    ? new URL('file:///tmp/codex-synthesis-cache/').pathname
    : new URL('../.cache/synthesis/', import.meta.url).pathname
}

function loadLocalEnvKeys(env = process.env, { loadEnvFiles = true } = {}) {
  const keys = {
    GEMINI_API_KEY: env.GEMINI_API_KEY || '',
    OPENROUTER_API_KEY: env.OPENROUTER_API_KEY || '',
    DEEPSEEK_API_KEY: env.DEEPSEEK_API_KEY || '',
    LM_STUDIO_URL: env.LM_STUDIO_URL || 'http://127.0.0.1:1234/v1',
  }

  if (!loadEnvFiles) return keys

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

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1))
    }
    throw new Error('Model response did not contain valid JSON.')
  }
}

async function callGemini({
  apiKey,
  model,
  userPrompt,
  isVercel = false,
  fetchImpl = fetch,
  timeoutMs,
  sleep = ms => new Promise(r => setTimeout(r, ms)),
  getRemainingMs = () => Infinity,
}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
  let lastError = null

  const retryLimit = isVercel ? 1 : 2
  for (let attempt = 0; attempt < retryLimit; attempt += 1) {
    if (attempt > 0) {
      if (getRemainingMs() <= 900) break
      await sleep(900)
    }
    const remaining = getRemainingMs()
    if (remaining <= 0) {
      lastError = new Error('Stage-2 AI synthesis exceeded the time budget.')
      break
    }
    const effectiveTimeout = Math.max(1, Math.floor(Math.min(timeoutMs, remaining)))
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(effectiveTimeout),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.78,
        },
      }),
    })
    if (response.ok) {
      const data = await response.json()
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
      return {
        parsed: extractJsonObject(text),
        modelUsed: model,
        provider: 'gemini',
      }
    }
    const errText = await response.text()
    lastError = new Error(`Gemini (${model}) HTTP ${response.status}: ${errText.slice(0, 140)}`)
    if (response.status !== 503 && response.status !== 429) break
  }

  throw lastError
}

async function callOpenAiCompatible({
  baseUrl,
  apiKey,
  model,
  userPrompt,
  providerName,
  fetchImpl = fetch,
  timeoutMs,
}) {
  const headers = { 'Content-Type': 'application/json' }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  const effectiveTimeout = Math.max(1, Math.floor(timeoutMs))
  const response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(effectiveTimeout),
    body: JSON.stringify({
      model,
      temperature: 0.78,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    }),
  })
  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`${providerName} (${model}) HTTP ${response.status}: ${errText.slice(0, 180)}`)
  }
  const data = await response.json()
  const text = data?.choices?.[0]?.message?.content || ''
  return {
    parsed: extractJsonObject(text),
    modelUsed: model,
    provider: providerName,
  }
}

export async function runStage2Alchemist({
  packet,
  preferredEngine = 'auto',
  bypassCache = false,
  fetchImpl = fetch,
  cacheDir = null,
  fsOps = null,
  env = process.env,
  loadEnvFiles = true,
  now = () => Date.now(),
  totalBudgetMs = null,
  attemptTimeoutMs = null,
  sleep = ms => new Promise(r => setTimeout(r, ms)),
}) {
  const isVercel = Boolean(env?.VERCEL)
  const fs = {
    mkdir: fsOps?.mkdir || mkdir,
    readFile: fsOps?.readFile || readFile,
    writeFile: fsOps?.writeFile || writeFile,
  }
  const resolvedCacheDir = cacheDir
    ? (cacheDir instanceof URL ? cacheDir.pathname : String(cacheDir))
    : defaultSynthesisCacheDir(isVercel)

  try {
    await fs.mkdir(resolvedCacheDir, { recursive: true })
  } catch {
    // Cache directory creation is opportunistic and non-fatal.
  }

  // Deterministic cache key from the chart's courts + lattice + perspective + engine
  const fingerprintPayload = JSON.stringify({
    engine: preferredEngine,
    perspective: packet.perspective,
    courts: (packet.synthesizedCourts || []).map(c => [
      c.planetName,
      (c.courtiers || []).map(m => `${m.name}:${m.orbLabel}`),
    ]),
    lattice: (packet.eclipticLattice || []).map(g => [
      g.family,
      (g.aspects || []).map(a => `${a.pairTitle}:${a.orbLabel}`),
    ]),
  })
  const hash = createHash('sha256').update(fingerprintPayload).digest('hex').slice(0, 20)
  const cachePath = join(resolvedCacheDir, `stage2_${hash}.json`)

  if (!bypassCache) {
    try {
      const cached = JSON.parse(await fs.readFile(cachePath, 'utf8'))
      return { ...cached, cached: true }
    } catch {
      // cache miss
    }
  }

  const keys = loadLocalEnvKeys(env, { loadEnvFiles })
  const userPrompt = buildUserPrompt(packet)

  const effectiveTotalBudgetMs =
    totalBudgetMs ?? (isVercel ? VERCEL_TOTAL_BUDGET_MS : Infinity)
  const effectiveAttemptTimeoutMs =
    attemptTimeoutMs ?? (isVercel ? VERCEL_ATTEMPT_TIMEOUT_MS : LOCAL_ATTEMPT_TIMEOUT_MS)
  const deadlineMs = Number.isFinite(effectiveTotalBudgetMs)
    ? now() + effectiveTotalBudgetMs
    : Infinity
  const getRemainingMs = () => (Number.isFinite(deadlineMs) ? deadlineMs - now() : Infinity)

  const attempts = []
  const queuedKeys = new Set()
  const queueAttempt = (attemptKey, fn) => {
    if (queuedKeys.has(attemptKey)) return
    queuedKeys.add(attemptKey)
    attempts.push(fn)
  }

  const allowLocalEngine = !isVercel

  if (preferredEngine === 'lmstudio' && allowLocalEngine) {
    queueAttempt('lm-studio-local:gemma-4-e4b-it', timeoutMs =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'gemma-4-e4b-it',
        userPrompt,
        providerName: 'lm-studio-local',
        fetchImpl,
        timeoutMs,
      }),
    )
  } else if (preferredEngine === 'openrouter' && keys.OPENROUTER_API_KEY) {
    queueAttempt('openrouter:openrouter/free', timeoutMs =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: 'openrouter/free',
        userPrompt,
        providerName: 'openrouter',
        fetchImpl,
        timeoutMs,
      }),
    )
  }

  // Default fallback chain: Gemini 3 Flash Preview -> Gemini Flash Lite Latest -> OpenRouter -> Local LM Studio
  if (keys.GEMINI_API_KEY) {
    queueAttempt('gemini:gemini-3-flash-preview', timeoutMs =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: 'gemini-3-flash-preview',
        userPrompt,
        isVercel,
        fetchImpl,
        timeoutMs,
        sleep,
        getRemainingMs,
      }),
    )
    queueAttempt('gemini:gemini-flash-lite-latest', timeoutMs =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: 'gemini-flash-lite-latest',
        userPrompt,
        isVercel,
        fetchImpl,
        timeoutMs,
        sleep,
        getRemainingMs,
      }),
    )
  }

  if (keys.OPENROUTER_API_KEY) {
    queueAttempt('openrouter:openrouter/free', timeoutMs =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: 'openrouter/free',
        userPrompt,
        providerName: 'openrouter',
        fetchImpl,
        timeoutMs,
      }),
    )
  }

  if (allowLocalEngine) {
    queueAttempt('lm-studio-local:local-model', timeoutMs =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'local-model',
        userPrompt,
        providerName: 'lm-studio-local',
        fetchImpl,
        timeoutMs,
      }),
    )
  }

  if (!attempts.length) {
    const error = new Error('AI synthesis is not configured for this deployment.')
    error.code = 'AI_NOT_CONFIGURED'
    error.status = 503
    throw error
  }

  const errors = []
  for (const attempt of attempts) {
    const remainingMs = getRemainingMs()
    if (remainingMs <= 0) {
      errors.push('Stage-2 AI synthesis exceeded the time budget.')
      break
    }
    const perAttemptTimeout = Math.min(effectiveAttemptTimeoutMs, remainingMs)
    let result
    try {
      result = await attempt(perAttemptTimeout)
    } catch (err) {
      errors.push(err.message)
      continue
    }

    const payload = {
      ok: true,
      stage: 2,
      provider: result.provider,
      model: result.modelUsed,
      generatedAt: new Date(now()).toISOString(),
      synthesis: result.parsed,
    }

    try {
      await fs.mkdir(resolvedCacheDir, { recursive: true })
      await fs.writeFile(cachePath, JSON.stringify(payload, null, 2), { mode: 0o600 })
    } catch {
      // Cache write failure is non-fatal; never discard a valid AI synthesis response.
    }

    return { ...payload, cached: false }
  }

  throw new Error(`All Stage-2 AI engines failed: ${errors.join(' | ')}`)
}
