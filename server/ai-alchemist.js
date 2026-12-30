import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

// Vercel's deployment filesystem is read-only. Keep its opportunistic cache in
// the function's writable temp directory; local development keeps the repo cache.
const synthesisCacheDir = process.env.VERCEL
  ? new URL('file:///tmp/codex-synthesis-cache/')
  : new URL('../.cache/synthesis/', import.meta.url)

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
Improvise fresh, vivid, bespoke metaphors that express the *alchemy* of these exact configurations. Keep prose dense, poetic, and crisp — never verbose filler or formulaic skeletons.
- In every Planetary Court, explain in 2-3 vivid sentences how ALL of its courtiers interact together as a single living council under that planet's command.
- In every Ecliptic Lattice aspect, treat orbs ≤ 0.05° as crystalline geometric resonances in the psyche. Give each pair a bold Archetypal Collision Headline followed by 2 incisive sentences of synthesis.
- In every Tightest & Working Conjunction, write 2 crisp sentences evoking the asteroid's mythic/historical essence, planetary fusion, and behavioral gift + initiation edge.

Return ONLY valid JSON matching this exact structure (no markdown fences needed, or standard JSON):
{
  "richFinalSentence": "A luminous 1-2 sentence opening thesis capturing the entire chart's alchemical signature.",
  "alchemicalCrucible": "A rich 3 sentence paragraph synthesizing how the primary Planetary Courts and the tightest 108°/180°/72° Lattice aspects work together as one living architecture.",
  "starlineSeedVow": "A bespoke first-person consecration vow ('I am a carrier of...') woven from their exact Courts, Lattice Vows, and Star Lineage.",
  "courts": [
    {
      "planetName": "Exact planetName from input (e.g. Venus, Mars, Jupiter)",
      "focusTitle": "Evocative 3-5 word Archetypal Title",
      "narrative": "2-3 vivid sentences improvising fresh metaphors for how this planet directs its courtiers as one unified force."
    }
  ],
  "lattice": [
    {
      "family": "Exact family from input (Vow, Mirror, Step, Spiral, or Gift)",
      "pairTitle": "Exact pairTitle from input (e.g. 'Poësia × Eukrate')",
      "headline": "Crisp archetypal collision headline ending in a period.",
      "bodyText": "2 incisive sentences explaining the alchemical contract, tension, or genius between these two archetypes."
    }
  ],
  "tightConjunctions": [
    {
      "title": "Exact title from input",
      "prose": "2 sentences: mythic essence, planetary fusion, and active gift + initiation edge."
    }
  ],
  "workingConjunctions": [
    {
      "title": "Exact title from input",
      "prose": "2 sentences: mythic essence and active expression in craft, psyche, or relationships."
    }
  ],
  "dualMirrorBridge": "2-3 sentences weaving the Dual-Mirror between their Earth Vessel (Geocentric incarnational self) and their Solar Soul Root (Heliocentric sun-centered architecture).",
  "followUpThreads": [
    {
      "id": "thread-1",
      "label": "Short 3-5 word button label",
      "promptQuestion": "Evocative chart-specific question inviting them to look closer",
      "transmission": "A rich, bespoke 3-4 sentence deep-dive transmission answering that exact question."
    },
    {
      "id": "thread-2",
      "label": "Second chart-specific button label",
      "promptQuestion": "Second chart-specific question exploring their tightest Lattice Vows or Mirror axis",
      "transmission": "3-4 sentence deep-dive transmission unpacking that structural contract."
    },
    {
      "id": "thread-3",
      "label": "Third chart-specific button label",
      "promptQuestion": "Third chart-specific question bridging their Dual-Mirror or Star Lineage Braid",
      "transmission": "3-4 sentence deep-dive transmission illuminating how to embody this daily."
    }
  ]
}`

function buildUserPrompt(packet) {
  // Right-size to highest-signal geometry so Stage-2 finishes crisply in ~15-25s
  // (mergeStage2Synthesis seamlessly retains Stage-1 canonical prose for any remaining items).
  const courtsText = (packet.synthesizedCourts || [])
    .slice(0, 6)
    .map(c => {
      const members = c.courtiers
        .slice(0, 5)
        .map(m => `${m.name} (#${m.cat}, ${m.orbLabel}, ${m.tier}${m.cazimi ? ', CAZIMI' : ''} — ${m.epithet})`)
        .join('; ')
      const courtTag = c.hasCazimi ? ' [CAZIMI]' : (c.isSolarRootEarth ? ' [SOLAR ROOT EARTH]' : '')
      return `- ${c.planetName}'s Court${courtTag} (${c.planetSubtitle}): ${members}`
    })
    .join('\n')

  const latticeText = (packet.eclipticLattice || [])
    .flatMap(g =>
      g.aspects.slice(0, 2).map(a => {
        const anchorTag = a.planetAnchored ? 'Planet-Anchored' : 'Asteroid Lattice'
        return `- [${g.family} · ${anchorTag} · ${g.title}] ${a.pairTitle} (${a.orbLabel}): ${a.headline}`
      })
    )
    .slice(0, 8)
    .join('\n')

  const tightText = (packet.tightConjunctions || [])
    .slice(0, 5)
    .map(c => `- ${c.title}${c.cazimi ? ' [CAZIMI ≤0.26°]' : (c.coreExact ? ' [CORE-EXACT ≤0.25°]' : '')}`)
    .join('\n')

  const workingText = (packet.workingConjunctions || [])
    .slice(0, 4)
    .map(c => `- ${c.title}`)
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

function validateStage2Synthesis(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Stage-2 synthesis output was not a JSON object.')
  }
  const requiredStrings = ['richFinalSentence', 'alchemicalCrucible', 'starlineSeedVow']
  for (const field of requiredStrings) {
    if (typeof parsed[field] !== 'string' || parsed[field].trim().length < 12) {
      throw new Error(`Stage-2 synthesis missing required field: ${field}`)
    }
  }
  if (!Array.isArray(parsed.courts) || !Array.isArray(parsed.lattice)) {
    throw new Error('Stage-2 synthesis missing courts or lattice arrays.')
  }
  return parsed
}

async function callGemini({ apiKey, model, userPrompt, systemPrompt = SYSTEM_PROMPT, jsonMode = true, timeoutMs: customTimeoutMs = null }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
  let lastError = null

  const retryLimit = process.env.VERCEL ? 1 : 2
  const timeoutMs = Math.max(1000, customTimeoutMs || (process.env.VERCEL ? 32000 : 40000))
  for (let attempt = 0; attempt < retryLimit; attempt += 1) {
    if (attempt > 0) {
      await new Promise(r => setTimeout(r, 900))
    }
    const generationConfig = {
      temperature: jsonMode ? 0.75 : 0.72,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    }
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig,
      }),
    })
    if (response.ok) {
      const data = await response.json()
      if (data?.error) {
        const msg = data.error.message || JSON.stringify(data.error).slice(0, 180)
        throw new Error(`Gemini (${model}) error: ${msg}`)
      }
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
      if (!text.trim()) {
        const reason = data?.candidates?.[0]?.finishReason || 'empty response'
        throw new Error(`Gemini (${model}) returned no text (${reason}).`)
      }
      return {
        parsed: jsonMode ? validateStage2Synthesis(extractJsonObject(text)) : text.trim(),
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

async function callOpenAiCompatible({ baseUrl, apiKey, model, userPrompt, providerName, systemPrompt = SYSTEM_PROMPT, jsonMode = true, timeoutMs: customTimeoutMs = null }) {
  const headers = { 'Content-Type': 'application/json' }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  if (providerName === 'openrouter') {
    headers['HTTP-Referer'] = process.env.APP_URL || 'https://skyglyph.net'
    headers['X-Title'] = 'Galactic Astrology Codex'
  }
  const timeoutMs = Math.max(1000, customTimeoutMs || (process.env.VERCEL ? 32000 : 40000))
  const useLowReasoning = providerName === 'openrouter' && /^google\/gemini-4/i.test(model)
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      temperature: jsonMode ? 0.75 : 0.72,
      ...(jsonMode && providerName !== 'lm-studio-local' ? { response_format: { type: 'json_object' } } : {}),
      ...(useLowReasoning ? { reasoning: { effort: 'low' } } : {}),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  })
  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`${providerName} (${model}) HTTP ${response.status}: ${errText.slice(0, 180)}`)
  }
  const data = await response.json()
  if (data?.error) {
    const msg = data.error.message || JSON.stringify(data.error).slice(0, 180)
    throw new Error(`${providerName} (${model}) error: ${msg}`)
  }
  const text = data?.choices?.[0]?.message?.content || ''
  if (!text.trim()) {
    const reason = data?.choices?.[0]?.finish_reason || 'empty response'
    throw new Error(`${providerName} (${model}) returned no content (${reason}).`)
  }
  return {
    parsed: jsonMode ? validateStage2Synthesis(extractJsonObject(text)) : text.trim(),
    modelUsed: model,
    provider: providerName,
  }
}

async function runAttemptsWithinBudget(attempts, totalBudgetMs) {
  const deadline = Date.now() + totalBudgetMs
  const minAttemptMs = Math.min(3500, Math.max(250, Math.floor(totalBudgetMs / 3)))
  const errors = []

  for (const attempt of attempts) {
    const remainingMs = deadline - Date.now()
    if (remainingMs < minAttemptMs) {
      errors.push('Stage-2 time budget exhausted before trying remaining fallback models')
      break
    }
    const perAttemptTimeout = Math.min(attempt.timeoutMs, remainingMs)
    try {
      return { result: await attempt.run(perAttemptTimeout), errors }
    } catch (err) {
      errors.push(err?.message || String(err))
    }
  }

  return { result: null, errors }
}

let alchemistOverride = null

export function setAlchemistOverride(override) {
  alchemistOverride = override || null
}

export async function runStage2Alchemist({ packet, preferredEngine = 'auto', bypassCache = false, paidMode = false, totalBudgetMs = null }) {
  if (alchemistOverride?.runStage2Alchemist) {
    return alchemistOverride.runStage2Alchemist({ packet, preferredEngine, bypassCache, paidMode })
  }
  await mkdir(synthesisCacheDir, { recursive: true })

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
  const cachePath = join(synthesisCacheDir.pathname, `stage2_${hash}.json`)

  if (!bypassCache) {
    try {
      const cached = JSON.parse(await readFile(cachePath, 'utf8'))
      return { ...cached, cached: true }
    } catch {
      // cache miss
    }
  }

  const keys = loadLocalEnvKeys()
  const userPrompt = buildUserPrompt(packet)

  const attempts = []
  const seenAttemptKeys = new Set()
  const addAttempt = (key, timeoutMs, run) => {
    if (seenAttemptKeys.has(key)) return
    seenAttemptKeys.add(key)
    attempts.push({ key, timeoutMs, run })
  }

  const allowLocalEngine = !process.env.VERCEL && !paidMode
  const paidGeminiPrimary = process.env.GEMINI_PAID_MODEL || 'gemini-2.5-pro'
  const paidOpenRouterModel = process.env.OPENROUTER_PAID_MODEL || 'google/gemini-4-hydrogen'
  const paidOpenRouterFallback = process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemini-3-flash-preview'
  const primaryTimeoutMs = process.env.VERCEL ? 32000 : 40000
  const fallbackTimeoutMs = process.env.VERCEL ? 18000 : 30000

  const addOpenRouterAttempts = () => {
    if (!keys.OPENROUTER_API_KEY) return
    addAttempt(`openrouter:${paidOpenRouterModel}`, primaryTimeoutMs, (timeoutMs) =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
        timeoutMs,
      })
    )
    if (paidOpenRouterFallback && paidOpenRouterFallback !== paidOpenRouterModel) {
      addAttempt(`openrouter:${paidOpenRouterFallback}`, fallbackTimeoutMs, (timeoutMs) =>
        callOpenAiCompatible({
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: keys.OPENROUTER_API_KEY,
          model: paidOpenRouterFallback,
          userPrompt,
          providerName: 'openrouter',
          timeoutMs,
        })
      )
    }
  }

  if (preferredEngine === 'lmstudio' && allowLocalEngine) {
    addAttempt('lm-studio-local:gemma-4-e4b-it', primaryTimeoutMs, (timeoutMs) =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'gemma-4-e4b-it',
        userPrompt,
        providerName: 'lm-studio-local',
        timeoutMs,
      })
    )
  } else if (preferredEngine === 'openrouter') {
    addOpenRouterAttempts()
  }

  // Primary OpenRouter paid model first when no direct GEMINI_API_KEY is configured, or after Gemini direct
  if (keys.GEMINI_API_KEY) {
    if (paidMode) {
      addAttempt(`gemini:${paidGeminiPrimary}`, primaryTimeoutMs, (timeoutMs) =>
        callGemini({ apiKey: keys.GEMINI_API_KEY, model: paidGeminiPrimary, userPrompt, timeoutMs })
      )
    }
    addAttempt('gemini:gemini-3-flash-preview', fallbackTimeoutMs, (timeoutMs) =>
      callGemini({ apiKey: keys.GEMINI_API_KEY, model: 'gemini-3-flash-preview', userPrompt, timeoutMs })
    )
    if (!paidMode) {
      addAttempt('gemini:gemini-flash-lite-latest', fallbackTimeoutMs, (timeoutMs) =>
        callGemini({ apiKey: keys.GEMINI_API_KEY, model: 'gemini-flash-lite-latest', userPrompt, timeoutMs })
      )
    }
  }

  addOpenRouterAttempts()

  if (allowLocalEngine) {
    addAttempt('lm-studio-local:local-model', primaryTimeoutMs, (timeoutMs) =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'local-model',
        userPrompt,
        providerName: 'lm-studio-local',
        timeoutMs,
      })
    )
  }

  const budgetMs = totalBudgetMs || (process.env.VERCEL ? 50000 : 90000)
  const { result, errors } = await runAttemptsWithinBudget(attempts, budgetMs)
  if (result) {
    const payload = {
      ok: true,
      stage: 2,
      provider: result.provider,
      model: result.modelUsed,
      generatedAt: new Date().toISOString(),
      synthesis: result.parsed,
    }
    await writeFile(cachePath, JSON.stringify(payload, null, 2), { mode: 0o600 }).catch(() => {})
    return { ...payload, cached: false }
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

export async function runChartDialogueTurn({ packet, stage2Synthesis = null, history = [], question, totalBudgetMs = null }) {
  if (alchemistOverride?.runChartDialogueTurn) {
    return alchemistOverride.runChartDialogueTurn({ packet, stage2Synthesis, history, question })
  }
  const keys = loadLocalEnvKeys()
  const paidGeminiPrimary = process.env.GEMINI_PAID_MODEL || 'gemini-2.5-pro'
  const paidOpenRouterModel = process.env.OPENROUTER_PAID_MODEL || 'google/gemini-4-hydrogen'
  const paidOpenRouterFallback = process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemini-3-flash-preview'
  const primaryTimeoutMs = process.env.VERCEL ? 32000 : 40000
  const fallbackTimeoutMs = process.env.VERCEL ? 18000 : 30000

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

  const attempts = []
  const seenAttemptKeys = new Set()
  const addAttempt = (key, timeoutMs, run) => {
    if (seenAttemptKeys.has(key)) return
    seenAttemptKeys.add(key)
    attempts.push({ key, timeoutMs, run })
  }

  if (keys.GEMINI_API_KEY) {
    addAttempt(`gemini:${paidGeminiPrimary}`, primaryTimeoutMs, (timeoutMs) =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: paidGeminiPrimary,
        userPrompt,
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
        timeoutMs,
      })
    )
    addAttempt('gemini:gemini-3-flash-preview', fallbackTimeoutMs, (timeoutMs) =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: 'gemini-3-flash-preview',
        userPrompt,
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
        timeoutMs,
      })
    )
  }
  if (keys.OPENROUTER_API_KEY) {
    addAttempt(`openrouter:${paidOpenRouterModel}`, primaryTimeoutMs, (timeoutMs) =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
        timeoutMs,
      })
    )
    if (paidOpenRouterFallback && paidOpenRouterFallback !== paidOpenRouterModel) {
      addAttempt(`openrouter:${paidOpenRouterFallback}`, fallbackTimeoutMs, (timeoutMs) =>
        callOpenAiCompatible({
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: keys.OPENROUTER_API_KEY,
          model: paidOpenRouterFallback,
          userPrompt,
          providerName: 'openrouter',
          systemPrompt: DIALOGUE_SYSTEM_PROMPT,
          jsonMode: false,
          timeoutMs,
        })
      )
    }
  }

  if (!attempts.length) {
    throw new Error('AI dialogue is not configured for this deployment.')
  }

  const budgetMs = totalBudgetMs || (process.env.VERCEL ? 50000 : 90000)
  const { result, errors } = await runAttemptsWithinBudget(
    attempts.map(a => ({
      ...a,
      run: async (timeoutMs) => {
        const res = await a.run(timeoutMs)
        if (!res.parsed || res.parsed.length < 20) {
          throw new Error('Empty dialogue response.')
        }
        return res
      },
    })),
    budgetMs
  )

  if (result) {
    return {
      ok: true,
      content: result.parsed,
      provider: result.provider,
      model: result.modelUsed,
    }
  }

  throw new Error(`All dialogue engines failed: ${errors.join(' | ')}`)
}
