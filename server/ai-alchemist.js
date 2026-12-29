import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

// Vercel's deployment filesystem is read-only. Keep its opportunistic cache in
// the function's writable temp directory; local development keeps the repo cache.
const synthesisCacheDir = process.env.VERCEL
  ? new URL('file:///tmp/codex-synthesis-cache/')
  : new URL('../.cache/synthesis/', import.meta.url)

const ALLOWED_PERSPECTIVES = new Set(['geocentric', 'heliocentric'])
const ALLOWED_SKY_MODES = new Set(['birth', 'live'])
const ALLOWED_ENGINES = new Set(['auto', 'openrouter', 'lmstudio'])
const MAX_CACHE_ENTRIES = 200

export class PacketValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'PacketValidationError'
    this.statusCode = 400
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function validateString(value, fieldName, { required = false, maxLength = 200, defaultValue = '' } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new PacketValidationError(`${fieldName} is required.`)
    return defaultValue
  }
  if (typeof value !== 'string') {
    throw new PacketValidationError(`${fieldName} must be a string.`)
  }
  if (value.length > maxLength) {
    throw new PacketValidationError(`${fieldName} exceeds maximum length of ${maxLength} characters.`)
  }
  return value
}

function validateStringOrNumber(value, fieldName, { maxLength = 40, defaultValue = '' } = {}) {
  if (value === undefined || value === null) return defaultValue
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new PacketValidationError(`${fieldName} must be a finite number or string.`)
    const str = String(value)
    if (str.length > maxLength) {
      throw new PacketValidationError(`${fieldName} exceeds maximum length of ${maxLength} characters.`)
    }
    return str
  }
  return validateString(value, fieldName, { maxLength, defaultValue })
}

function validateEnum(value, fieldName, allowedSet, defaultValue) {
  if (value === undefined || value === null || value === '') return defaultValue
  if (typeof value !== 'string' || !allowedSet.has(value)) {
    throw new PacketValidationError(`${fieldName} must be one of: ${[...allowedSet].join(', ')}.`)
  }
  return value
}

function validateBoolean(value, fieldName, defaultValue = false) {
  if (value === undefined || value === null) return defaultValue
  if (typeof value !== 'boolean') {
    throw new PacketValidationError(`${fieldName} must be a boolean.`)
  }
  return value
}

function validateFiniteNumber(value, fieldName) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new PacketValidationError(`${fieldName} must be a finite number.`)
  }
  return value
}

export function validateSynthesisPacket(packet) {
  if (!isPlainObject(packet)) {
    throw new PacketValidationError('A valid synthesis packet object is required.')
  }

  const perspective = validateEnum(packet.perspective, 'perspective', ALLOWED_PERSPECTIVES, 'geocentric')
  const skyMode = validateEnum(packet.skyMode, 'skyMode', ALLOWED_SKY_MODES, 'birth')
  const braidLineageName = validateString(packet.braidLineageName, 'braidLineageName', { maxLength: 80 })
  const echoLineageName = validateString(packet.echoLineageName, 'echoLineageName', { maxLength: 80 })
  const speakingGatesSummary = validateString(packet.speakingGatesSummary, 'speakingGatesSummary', { maxLength: 1200 })
  const dualMirrorSummary = validateString(packet.dualMirrorSummary, 'dualMirrorSummary', { maxLength: 1500 })

  const rawCourts = packet.synthesizedCourts ?? []
  if (!Array.isArray(rawCourts)) {
    throw new PacketValidationError('synthesizedCourts must be an array.')
  }
  if (rawCourts.length > 20) {
    throw new PacketValidationError('synthesizedCourts exceeds maximum of 20 items.')
  }
  const synthesizedCourts = rawCourts.map((court, i) => {
    if (!isPlainObject(court)) {
      throw new PacketValidationError(`synthesizedCourts[${i}] must be an object.`)
    }
    const rawCourtiers = court.courtiers ?? []
    if (!Array.isArray(rawCourtiers)) {
      throw new PacketValidationError(`synthesizedCourts[${i}].courtiers must be an array.`)
    }
    if (rawCourtiers.length > 40) {
      throw new PacketValidationError(`synthesizedCourts[${i}].courtiers exceeds maximum of 40 items.`)
    }
    return {
      planetName: validateString(court.planetName, `synthesizedCourts[${i}].planetName`, { required: true, maxLength: 60 }),
      planetSubtitle: validateString(court.planetSubtitle, `synthesizedCourts[${i}].planetSubtitle`, { maxLength: 160 }),
      hasCazimi: validateBoolean(court.hasCazimi, `synthesizedCourts[${i}].hasCazimi`, false),
      isSolarRootEarth: validateBoolean(court.isSolarRootEarth, `synthesizedCourts[${i}].isSolarRootEarth`, false),
      courtiers: rawCourtiers.map((member, j) => {
        if (!isPlainObject(member)) {
          throw new PacketValidationError(`synthesizedCourts[${i}].courtiers[${j}] must be an object.`)
        }
        return {
          name: validateString(member.name, `synthesizedCourts[${i}].courtiers[${j}].name`, { required: true, maxLength: 80 }),
          cat: validateStringOrNumber(member.cat, `synthesizedCourts[${i}].courtiers[${j}].cat`, { maxLength: 40 }),
          orbLabel: validateString(member.orbLabel, `synthesizedCourts[${i}].courtiers[${j}].orbLabel`, { maxLength: 30 }),
          tier: validateString(member.tier, `synthesizedCourts[${i}].courtiers[${j}].tier`, { maxLength: 40 }),
          cazimi: validateBoolean(member.cazimi, `synthesizedCourts[${i}].courtiers[${j}].cazimi`, false),
          epithet: validateString(member.epithet, `synthesizedCourts[${i}].courtiers[${j}].epithet`, { maxLength: 160 }),
          office: validateString(member.office, `synthesizedCourts[${i}].courtiers[${j}].office`, { maxLength: 300 }),
        }
      }),
    }
  })

  const rawLattice = packet.eclipticLattice ?? []
  if (!Array.isArray(rawLattice)) {
    throw new PacketValidationError('eclipticLattice must be an array.')
  }
  if (rawLattice.length > 10) {
    throw new PacketValidationError('eclipticLattice exceeds maximum of 10 groups.')
  }
  const eclipticLattice = rawLattice.map((group, i) => {
    if (!isPlainObject(group)) {
      throw new PacketValidationError(`eclipticLattice[${i}] must be an object.`)
    }
    const rawAspects = group.aspects ?? []
    if (!Array.isArray(rawAspects)) {
      throw new PacketValidationError(`eclipticLattice[${i}].aspects must be an array.`)
    }
    if (rawAspects.length > 20) {
      throw new PacketValidationError(`eclipticLattice[${i}].aspects exceeds maximum of 20 items.`)
    }
    return {
      family: validateString(group.family, `eclipticLattice[${i}].family`, { required: true, maxLength: 40 }),
      title: validateString(group.title, `eclipticLattice[${i}].title`, { maxLength: 160 }),
      aspects: rawAspects.map((aspect, j) => {
        if (!isPlainObject(aspect)) {
          throw new PacketValidationError(`eclipticLattice[${i}].aspects[${j}] must be an object.`)
        }
        return {
          pairTitle: validateString(aspect.pairTitle, `eclipticLattice[${i}].aspects[${j}].pairTitle`, { required: true, maxLength: 120 }),
          orbLabel: validateString(aspect.orbLabel, `eclipticLattice[${i}].aspects[${j}].orbLabel`, { maxLength: 30 }),
          headline: validateString(aspect.headline, `eclipticLattice[${i}].aspects[${j}].headline`, { maxLength: 300 }),
          planetAnchored: validateBoolean(aspect.planetAnchored, `eclipticLattice[${i}].aspects[${j}].planetAnchored`, false),
        }
      }),
    }
  })

  const validateConjunctionList = (rawList, fieldName, { includeExactFlags = false } = {}) => {
    const list = rawList ?? []
    if (!Array.isArray(list)) {
      throw new PacketValidationError(`${fieldName} must be an array.`)
    }
    if (list.length > 20) {
      throw new PacketValidationError(`${fieldName} exceeds maximum of 20 items.`)
    }
    return list.map((item, i) => {
      if (!isPlainObject(item)) {
        throw new PacketValidationError(`${fieldName}[${i}] must be an object.`)
      }
      const validated = {
        title: validateString(item.title, `${fieldName}[${i}].title`, { required: true, maxLength: 160 }),
        prose: validateString(item.prose, `${fieldName}[${i}].prose`, { maxLength: 1200 }),
      }
      if (includeExactFlags) {
        validated.cazimi = validateBoolean(item.cazimi, `${fieldName}[${i}].cazimi`, false)
        validated.coreExact = validateBoolean(item.coreExact, `${fieldName}[${i}].coreExact`, false)
      }
      return validated
    })
  }

  const tightConjunctions = validateConjunctionList(packet.tightConjunctions, 'tightConjunctions', { includeExactFlags: true })
  const workingConjunctions = validateConjunctionList(packet.workingConjunctions, 'workingConjunctions')

  const rawInvariants = packet.crossFrameInvariants ?? []
  if (!Array.isArray(rawInvariants)) {
    throw new PacketValidationError('crossFrameInvariants must be an array.')
  }
  if (rawInvariants.length > 60) {
    throw new PacketValidationError('crossFrameInvariants exceeds maximum of 60 items.')
  }
  const crossFrameInvariants = rawInvariants.map((inv, i) => {
    if (!isPlainObject(inv)) {
      throw new PacketValidationError(`crossFrameInvariants[${i}] must be an object.`)
    }
    return {
      glyphName: validateString(inv.glyphName, `crossFrameInvariants[${i}].glyphName`, { required: true, maxLength: 80 }),
      planetName: validateString(inv.planetName, `crossFrameInvariants[${i}].planetName`, { required: true, maxLength: 60 }),
      primaryOrb: validateFiniteNumber(inv.primaryOrb, `crossFrameInvariants[${i}].primaryOrb`),
      companionOrb: validateFiniteNumber(inv.companionOrb, `crossFrameInvariants[${i}].companionOrb`),
      epithet: validateString(inv.epithet, `crossFrameInvariants[${i}].epithet`, { maxLength: 160 }),
    }
  })

  return {
    perspective,
    skyMode,
    braidLineageName,
    echoLineageName,
    speakingGatesSummary,
    dualMirrorSummary,
    synthesizedCourts,
    eclipticLattice,
    tightConjunctions,
    workingConjunctions,
    crossFrameInvariants,
  }
}

async function pruneCacheDirectory(dirPath, maxEntries = MAX_CACHE_ENTRIES) {
  try {
    const entries = (await readdir(dirPath)).filter(name => name.startsWith('stage2_') && name.endsWith('.json'))
    if (entries.length <= maxEntries) return
    const withMtime = await Promise.all(
      entries.map(async name => {
        const fullPath = join(dirPath, name)
        try {
          const info = await stat(fullPath)
          return { fullPath, mtimeMs: info.mtimeMs }
        } catch {
          return null
        }
      })
    )
    const valid = withMtime.filter(Boolean).sort((a, b) => a.mtimeMs - b.mtimeMs)
    const excess = valid.length - maxEntries
    for (let i = 0; i < excess; i += 1) {
      try {
        await unlink(valid[i].fullPath)
      } catch {
        // ignore concurrent deletion
      }
    }
  } catch {
    // cache pruning is best-effort
  }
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

export function buildUserPrompt(packet) {
  const courtsText = (packet.synthesizedCourts || [])
    .map(c => {
      const members = (c.courtiers || [])
        .map(m => `${m.name} (#${m.cat}, ${m.orbLabel}, ${m.tier}${m.cazimi ? ', CAZIMI' : ''} — ${m.epithet}: ${m.office})`)
        .join('; ')
      const courtTag = c.hasCazimi ? ' [CAZIMI]' : (c.isSolarRootEarth ? ' [SOLAR ROOT EARTH]' : '')
      return `- ${c.planetName}'s Court${courtTag} (${c.planetSubtitle}): ${members}`
    })
    .join('\n')

  const latticeText = (packet.eclipticLattice || [])
    .flatMap(g =>
      (g.aspects || []).map(a => {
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

export function computeStage2CacheKey({ packet, userPrompt, preferredEngine = 'auto', paidMode = false }) {
  const normalizedEngine = validateEnum(preferredEngine, 'preferredEngine', ALLOWED_ENGINES, 'auto')
  const renderedPrompt = typeof userPrompt === 'string'
    ? userPrompt
    : buildUserPrompt(validateSynthesisPacket(packet))

  const fingerprintPayload = JSON.stringify({
    engine: normalizedEngine,
    paidMode: Boolean(paidMode),
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: renderedPrompt,
  })
  return createHash('sha256').update(fingerprintPayload).digest('hex')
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

async function callOpenAiCompatible({ baseUrl, apiKey, model, userPrompt, providerName, systemPrompt = SYSTEM_PROMPT, jsonMode = true }) {
  const headers = { 'Content-Type': 'application/json' }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  if (providerName === 'openrouter') {
    headers['HTTP-Referer'] = process.env.APP_URL || 'https://galactic-astrology-codex.vercel.app'
    headers['X-Title'] = 'Galactic Astrology Codex'
  }
  const timeoutMs = process.env.VERCEL ? 35000 : 40000
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      temperature: jsonMode ? 0.75 : 0.72,
      ...(jsonMode && providerName !== 'lm-studio-local' ? { response_format: { type: 'json_object' } } : {}),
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

export async function runStage2Alchemist({
  packet,
  preferredEngine = 'auto',
  bypassCache = false,
  paidMode = false,
  cacheDir = null,
}) {
  if (alchemistOverride?.runStage2Alchemist) {
    return alchemistOverride.runStage2Alchemist({ packet, preferredEngine, bypassCache, paidMode })
  }
  const validatedPacket = validateSynthesisPacket(packet)
  const normalizedEngine = validateEnum(preferredEngine, 'preferredEngine', ALLOWED_ENGINES, 'auto')
  const effectiveCacheDir = cacheDir || synthesisCacheDir.pathname

  await mkdir(effectiveCacheDir, { recursive: true })

  // Build the full rendered prompt before deriving the cache key so every interpolated field is hashed.
  const userPrompt = buildUserPrompt(validatedPacket)
  const hash = computeStage2CacheKey({
    userPrompt,
    preferredEngine: normalizedEngine,
    paidMode,
  })
  const cachePath = join(effectiveCacheDir, `stage2_${hash}.json`)

  if (!bypassCache) {
    try {
      const cached = JSON.parse(await readFile(cachePath, 'utf8'))
      return { ...cached, cached: true }
    } catch {
      // cache miss
    }
  }

  const keys = loadLocalEnvKeys()

  const attempts = []
  const allowLocalEngine = !process.env.VERCEL && !paidMode
  const paidGeminiPrimary = process.env.GEMINI_PAID_MODEL || 'gemini-2.5-pro'
  const paidOpenRouterModel = process.env.OPENROUTER_PAID_MODEL || 'google/gemini-4-argon'
  const paidOpenRouterFallback = process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemini-3.8-flash'

  if (normalizedEngine === 'lmstudio' && allowLocalEngine) {
    attempts.push(() =>
      callOpenAiCompatible({
        baseUrl: keys.LM_STUDIO_URL,
        apiKey: 'lm-studio',
        model: 'gemma-4-e4b-it',
        userPrompt,
        providerName: 'lm-studio-local',
      })
    )
  } else if (normalizedEngine === 'openrouter' && keys.OPENROUTER_API_KEY) {
    attempts.push(() =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidMode ? paidOpenRouterModel : paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
      })
    )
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

  if (keys.OPENROUTER_API_KEY) {
    attempts.push(() =>
      callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: keys.OPENROUTER_API_KEY,
        model: paidOpenRouterModel,
        userPrompt,
        providerName: 'openrouter',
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
        })
      )
    }
  }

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
      if (!bypassCache) {
        await writeFile(cachePath, JSON.stringify(payload, null, 2), { mode: 0o600 }).catch(() => {})
        await pruneCacheDirectory(effectiveCacheDir)
      }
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
