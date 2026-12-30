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
Compose a deep, bespoke, single-shot "high-signal" monograph-grade alchemical reading that feels palpably richer, sharper, and more personal than any formulaic report. Synthesize EVERY Planetary Court, Ecliptic Lattice chord, and Asteroid-Planet Conjunction supplied in the input in one unified, non-deterministic transmission — NEVER skip supplied placements and NEVER use repetitive mad-libs or generic horoscope filler.
- GEOMETRIC HONESTY: Never claim two separate aspects physically interlock unless they share a planet or glyph; describe independent tight aspects as parallel structural pillars in the chart's architecture.
- In alchemicalCrucible, write THREE distinct, rich paragraphs separated by blank lines (\n\n):
  1) Core Architecture: how the primary Planetary Courts and tightest Lattice chords establish the soul's central signature.
  2) Shadow & Initiation Edge: where the chart's sharpest friction, paradox, or unintegrated fire tests the person.
  3) Embodied Mastery & Living Craft: how this exact geometry stabilizes into grounded relationships, creative work, and daily sovereignty.
- In dualMirrorBridge, write a substantial 4-5 sentence chapter weaving the concrete tension and reconciliation between their Earth Vessel (Geocentric incarnational self) and their Solar Soul Root (Heliocentric sun-centered architecture).
- In every Planetary Court, write 3-4 rich, concrete sentences explaining how ALL of its courtiers interact together as one living council under that planet's command — naming both its highest gift and its shadow edge.
- In every Ecliptic Lattice aspect, treat orbs ≤ 0.05° as crystalline geometric resonances. Give each pair a bold Archetypal Collision Headline followed by 2-3 incisive sentences unpacking the psychological contract, tension, or genius between those two archetypes.
- In every Tightest & Working Conjunction, write 2-3 vivid sentences evoking the asteroid's mythic/historical backstory, how it infuses the host planet's psychological engine, and its lived expression + initiation challenge.

Return ONLY valid JSON matching this exact structure (no markdown fences needed, or standard JSON):
{
  "richFinalSentence": "A luminous 1-2 sentence opening thesis capturing the entire chart's alchemical signature.",
  "alchemicalCrucible": "Three rich paragraphs separated by \\n\\n: (1) Core Architecture, (2) Shadow & Initiation Edge, (3) Embodied Mastery & Living Craft.",
  "starlineSeedVow": "A bespoke first-person consecration vow ('I am a carrier of...') woven from their exact Courts, Lattice Vows, and Star Lineage.",
  "courts": [
    {
      "planetName": "Exact planetName from input (e.g. Venus, Mars, Jupiter)",
      "focusTitle": "Evocative 3-5 word Archetypal Title",
      "narrative": "3-4 rich, concrete sentences improvising fresh metaphors for how this planet directs all of its courtiers as one unified force, including both high gift and shadow edge."
    }
  ],
  "lattice": [
    {
      "family": "Exact family from input (Vow, Mirror, Step, Spiral, or Gift)",
      "pairTitle": "Exact pairTitle from input (e.g. 'Poësia × Eukrate')",
      "headline": "Crisp archetypal collision headline ending in a period.",
      "bodyText": "2-3 incisive sentences explaining the alchemical contract, paradox, or genius between these two specific archetypes."
    }
  ],
  "tightConjunctions": [
    {
      "title": "Exact title from input",
      "prose": "2-3 vivid sentences: mythic/historical essence, planetary fusion, and lived gift + initiation challenge."
    }
  ],
  "workingConjunctions": [
    {
      "title": "Exact title from input",
      "prose": "2-3 vivid sentences: mythic essence, planetary fusion, and active expression in craft, psyche, or relationships."
    }
  ],
  "dualMirrorBridge": "4-5 substantial sentences weaving the concrete interplay, tension, and integration between their Earth Vessel (Geocentric) and Solar Soul Root (Heliocentric).",
  "followUpThreads": [
    {
      "id": "thread-1",
      "label": "Short 3-5 word chapter title (e.g. 'Mars & Venus Shared Council')",
      "promptQuestion": "Evocative chart-specific question inviting deeper reflection",
      "transmission": "A rich, bespoke 4-5 sentence deep-dive chapter answering that exact question with grounded practices."
    },
    {
      "id": "thread-2",
      "label": "Second chart-specific chapter title",
      "promptQuestion": "Second chart-specific question exploring their tightest Lattice Vows or Mirror axis",
      "transmission": "4-5 sentence deep-dive chapter unpacking that exact structural contract and shadow edge."
    },
    {
      "id": "thread-3",
      "label": "Third chart-specific chapter title",
      "promptQuestion": "Third chart-specific question bridging their Dual-Mirror or Star Lineage Braid into daily embodiment",
      "transmission": "4-5 sentence deep-dive chapter illuminating how to live this geometry concretely."
    }
  ]
}`

function buildUserPrompt(packet) {
  // Single-shot high-signal coverage: include every populated Planetary Court (up to 10),
  // top 12 Ecliptic Lattice chords, all Tightest (<1°) conjunctions (up to 10), and up to 6
  // Working conjunctions so paid Gemini 4 Neon readings cover the whole chart in one pass.
  const courtsText = (packet.synthesizedCourts || [])
    .slice(0, 10)
    .map(c => {
      const members = c.courtiers
        .slice(0, 6)
        .map(m => `${m.name} (#${m.cat}, ${m.orbLabel}, ${m.tier}${m.cazimi ? ', CAZIMI' : ''} — ${m.epithet})`)
        .join('; ')
      const courtTag = c.hasCazimi ? ' [CAZIMI]' : (c.isSolarRootEarth ? ' [SOLAR ROOT EARTH]' : '')
      return `- ${c.planetName}'s Court${courtTag} (${c.planetSubtitle}): ${members}`
    })
    .join('\n')

  const latticeText = (packet.eclipticLattice || [])
    .flatMap(g =>
      g.aspects.slice(0, 3).map(a => {
        const anchorTag = a.planetAnchored ? 'Planet-Anchored' : 'Asteroid Lattice'
        return `- [${g.family} · ${anchorTag} · ${g.title}] ${a.pairTitle} (${a.orbLabel}): ${a.headline}`
      })
    )
    .slice(0, 12)
    .join('\n')

  const tightText = (packet.tightConjunctions || [])
    .slice(0, 10)
    .map(c => `- ${c.title}${c.cazimi ? ' [CAZIMI ≤0.26°]' : (c.coreExact ? ' [CORE-EXACT ≤0.25°]' : '')}`)
    .join('\n')

  const workingText = (packet.workingConjunctions || [])
    .slice(0, 6)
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

async function callGemini({ apiKey, model, userPrompt, systemPrompt = SYSTEM_PROMPT, jsonMode = true }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
  let lastError = null

  const retryLimit = process.env.VERCEL ? 1 : 2
  const timeoutMs = process.env.VERCEL ? 35000 : 40000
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
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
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
  const timeoutMs = customTimeoutMs || (process.env.VERCEL ? 165000 : 180000)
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
  const text = data?.choices?.[0]?.message?.content || ''
  return {
    parsed: jsonMode ? validateStage2Synthesis(extractJsonObject(text)) : text.trim(),
    modelUsed: model,
    provider: providerName,
  }
}

let alchemistOverride = null

export function setAlchemistOverride(override) {
  alchemistOverride = override || null
}

export async function runStage2Alchemist({ packet, preferredEngine = 'auto', bypassCache = false, paidMode = false }) {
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
  const allowLocalEngine = !process.env.VERCEL && !paidMode
  const paidGeminiPrimary = process.env.GEMINI_PAID_MODEL || 'gemini-2.5-pro'
  const paidOpenRouterModel = process.env.OPENROUTER_PAID_MODEL || 'google/gemini-4-neon'
  const paidOpenRouterFallback = process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemini-4-hydrogen'
  const openRouterPrimaryTimeoutMs = process.env.VERCEL ? 165000 : 180000
  const openRouterFallbackTimeoutMs = 55000
  let queuedOpenRouter = false

  const enqueueOpenRouter = () => {
    if (queuedOpenRouter || !keys.OPENROUTER_API_KEY) return
    queuedOpenRouter = true
    attempts.push(() =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
        timeoutMs: openRouterPrimaryTimeoutMs,
      })
    )
    if (paidOpenRouterFallback && paidOpenRouterFallback !== paidOpenRouterModel) {
      attempts.push(() =>
        callOpenAiCompatible({
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: keys.OPENROUTER_API_KEY,
          model: paidOpenRouterFallback,
          userPrompt,
          providerName: 'openrouter',
          timeoutMs: openRouterFallbackTimeoutMs,
        })
      )
    }
  }

  if (preferredEngine === 'lmstudio' && allowLocalEngine) {
    attempts.push(() =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'gemma-4-e4b-it',
        userPrompt,
        providerName: 'lm-studio-local',
      })
    )
  } else if (preferredEngine === 'openrouter' && keys.OPENROUTER_API_KEY) {
    enqueueOpenRouter()
  }

  // Primary OpenRouter paid model first when no direct GEMINI_API_KEY is configured, or after Gemini direct
  if (keys.GEMINI_API_KEY) {
    if (paidMode) {
      attempts.push(() =>
        callGemini({ apiKey: keys.GEMINI_API_KEY, model: paidGeminiPrimary, userPrompt })
      )
    }
    attempts.push(() =>
      callGemini({ apiKey: keys.GEMINI_API_KEY, model: 'gemini-3-flash-preview', userPrompt })
    )
    if (!paidMode) {
      attempts.push(() =>
        callGemini({ apiKey: keys.GEMINI_API_KEY, model: 'gemini-flash-lite-latest', userPrompt })
      )
    }
  }

  enqueueOpenRouter()

  if (allowLocalEngine) {
    attempts.push(() =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'local-model',
        userPrompt,
        providerName: 'lm-studio-local',
      })
    )
  }

  const errors = []
  for (const attempt of attempts) {
    try {
      const result = await attempt()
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

export async function runChartDialogueTurn({ packet, stage2Synthesis = null, history = [], question }) {
  if (alchemistOverride?.runChartDialogueTurn) {
    return alchemistOverride.runChartDialogueTurn({ packet, stage2Synthesis, history, question })
  }
  const keys = loadLocalEnvKeys()
  const paidGeminiPrimary = process.env.GEMINI_PAID_MODEL || 'gemini-2.5-pro'
  const paidOpenRouterModel = process.env.OPENROUTER_PAID_MODEL || 'google/gemini-4-neon'
  const paidOpenRouterFallback = process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemini-4-hydrogen'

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
  if (keys.GEMINI_API_KEY) {
    attempts.push(() =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: paidGeminiPrimary,
        userPrompt,
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
      })
    )
    attempts.push(() =>
      callGemini({
        apiKey: keys.GEMINI_API_KEY,
        model: 'gemini-3-flash-preview',
        userPrompt,
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
      })
    )
  }
  if (keys.OPENROUTER_API_KEY) {
    attempts.push(() =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
        systemPrompt: DIALOGUE_SYSTEM_PROMPT,
        jsonMode: false,
        timeoutMs: 65000,
      })
    )
    if (paidOpenRouterFallback && paidOpenRouterFallback !== paidOpenRouterModel) {
      attempts.push(() =>
        callOpenAiCompatible({
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: keys.OPENROUTER_API_KEY,
          model: paidOpenRouterFallback,
          userPrompt,
          providerName: 'openrouter',
          systemPrompt: DIALOGUE_SYSTEM_PROMPT,
          jsonMode: false,
          timeoutMs: 35000,
        })
      )
    }
  }

  if (!attempts.length) {
    throw new Error('AI dialogue is not configured for this deployment.')
  }

  const errors = []
  for (const attempt of attempts) {
    try {
      const result = await attempt()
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
