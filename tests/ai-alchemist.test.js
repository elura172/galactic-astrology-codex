import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { rm, rmdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Ensure VERCEL is unset before importing ai-alchemist so local LM Studio
// participates in the fallback chain and local cache paths are exercised.
const originalVercel = process.env.VERCEL
delete process.env.VERCEL

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cacheRoot = join(root, '.cache')
const synthesisCacheDir = join(cacheRoot, 'synthesis')
const cacheRootExisted = existsSync(cacheRoot)
const synthesisDirExisted = existsSync(synthesisCacheDir)

const { runStage2Alchemist } = await import('../server/ai-alchemist.js')

const createdCacheFiles = new Set()

function cachePathFor(packet, preferredEngine = 'auto', paidMode = false) {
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
  return join(synthesisCacheDir, `stage2_${hash}.json`)
}

function validSynthesis(overrides = {}) {
  return {
    richFinalSentence: 'Local alchemy holds across every court.',
    alchemicalCrucible: 'Council unified under measured geometry.',
    starlineSeedVow: 'I am a carrier of measured clarity.',
    courts: [],
    lattice: [],
    ...overrides,
  }
}

function saveEnv() {
  return {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    OPENROUTER_PAID_MODEL: process.env.OPENROUTER_PAID_MODEL,
    OPENROUTER_FALLBACK_MODEL: process.env.OPENROUTER_FALLBACK_MODEL,
    LM_STUDIO_URL: process.env.LM_STUDIO_URL,
  }
}

function restoreEnv(saved) {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

function samplePacket(tag) {
  return {
    perspective: `test-${tag}`,
    skyMode: 'birth',
    braidLineageName: 'Sirius',
    echoLineageName: 'Lyra',
    synthesizedCourts: [
      {
        planetName: 'Mars',
        planetSubtitle: 'Will',
        courtiers: [{ name: 'Hygiea', cat: '10', orbLabel: '0.42°', tier: 'tight', epithet: 'Keeper', office: 'Wholeness' }],
      },
    ],
    eclipticLattice: [
      {
        family: 'Vow',
        title: '108° Vow',
        aspects: [{ pairTitle: 'Poësia × Eukrate', orbLabel: '0.03°', headline: 'Craft meets governance.' }],
      },
    ],
  }
}

test.after(async () => {
  for (const filePath of createdCacheFiles) {
    await rm(filePath, { force: true })
  }
  if (!synthesisDirExisted) {
    await rmdir(synthesisCacheDir).catch(() => {})
  }
  if (!cacheRootExisted) {
    await rmdir(cacheRoot).catch(() => {})
  }
  if (originalVercel === undefined) delete process.env.VERCEL
  else process.env.VERCEL = originalVercel
})

test('falls back from Gemini models to OpenRouter to local LM Studio in exact order', async () => {
  const saved = saveEnv()
  const realFetch = globalThis.fetch
  const packet = samplePacket('fallback-order')
  createdCacheFiles.add(cachePathFor(packet, 'auto'))

  process.env.GEMINI_API_KEY = 'test-gemini-key'
  process.env.OPENROUTER_API_KEY = 'test-openrouter-key'
  delete process.env.OPENROUTER_PAID_MODEL
  delete process.env.OPENROUTER_FALLBACK_MODEL
  process.env.LM_STUDIO_URL = 'http://127.0.0.1:1234/v1'

  const expectedSynthesis = validSynthesis()
  const calledUrls = []
  const openRouterModels = []
  globalThis.fetch = async (url, init) => {
    const target = String(url)
    calledUrls.push(target)
    if (target.includes('openrouter.ai') && init?.body) {
      openRouterModels.push(JSON.parse(init.body).model)
    }
    if (calledUrls.length <= 4) {
      return { ok: false, status: 500, text: async () => `failure-${calledUrls.length}` }
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{
          message: {
            content: `\`\`\`json\n${JSON.stringify(expectedSynthesis)}\n\`\`\``,
          },
        }],
      }),
    }
  }

  try {
    const result = await runStage2Alchemist({ packet, bypassCache: true })

    assert.equal(calledUrls.length, 5)
    assert.match(calledUrls[0], /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-3-flash-preview:generateContent/)
    assert.match(calledUrls[1], /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-flash-lite-latest:generateContent/)
    assert.equal(calledUrls[2], 'https://openrouter.ai/api/v1/chat/completions')
    assert.equal(calledUrls[3], 'https://openrouter.ai/api/v1/chat/completions')
    assert.deepEqual(openRouterModels, ['google/gemini-4-argon', 'google/gemini-3.8-flash'])
    assert.equal(calledUrls[4], 'http://127.0.0.1:1234/v1/chat/completions')

    assert.equal(result.ok, true)
    assert.equal(result.stage, 2)
    assert.equal(result.provider, 'lm-studio-local')
    assert.equal(result.model, 'local-model')
    assert.equal(result.cached, false)
    assert.deepEqual(result.synthesis, expectedSynthesis)
  } finally {
    globalThis.fetch = realFetch
    restoreEnv(saved)
  }
})

test('honors preferredEngine openrouter before falling back to Gemini', async () => {
  const saved = saveEnv()
  const realFetch = globalThis.fetch
  const packet = samplePacket('preferred-openrouter')
  createdCacheFiles.add(cachePathFor(packet, 'openrouter'))

  process.env.GEMINI_API_KEY = 'test-gemini-key'
  process.env.OPENROUTER_API_KEY = 'test-openrouter-key'
  delete process.env.OPENROUTER_PAID_MODEL
  delete process.env.OPENROUTER_FALLBACK_MODEL

  const calledUrls = []
  globalThis.fetch = async (url) => {
    calledUrls.push(String(url))
    if (calledUrls.length === 1) {
      return { ok: false, status: 500, text: async () => 'openrouter busy' }
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{ text: JSON.stringify(validSynthesis({ richFinalSentence: 'Gemini caught the fallback cleanly.' })) }],
          },
        }],
      }),
    }
  }

  try {
    const result = await runStage2Alchemist({ packet, preferredEngine: 'openrouter', bypassCache: true })
    assert.equal(calledUrls.length, 2)
    assert.equal(calledUrls[0], 'https://openrouter.ai/api/v1/chat/completions')
    assert.match(calledUrls[1], /gemini-3-flash-preview:generateContent/)
    assert.equal(result.provider, 'gemini')
    assert.equal(result.model, 'gemini-3-flash-preview')
  } finally {
    globalThis.fetch = realFetch
    restoreEnv(saved)
  }
})

test('writes synthesis cache on miss, reads cache on hit, and respects bypassCache', async () => {
  const saved = saveEnv()
  const realFetch = globalThis.fetch
  const packet = samplePacket('cache-roundtrip')
  const cacheFile = cachePathFor(packet, 'auto')
  createdCacheFiles.add(cacheFile)
  await rm(cacheFile, { force: true })

  process.env.GEMINI_API_KEY = 'test-gemini-key'
  delete process.env.OPENROUTER_API_KEY

  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{ text: JSON.stringify(validSynthesis({ richFinalSentence: `Synthesis call #${calls} succeeded.` })) }],
          },
        }],
      }),
    }
  }

  try {
    const first = await runStage2Alchemist({ packet, bypassCache: false })
    assert.equal(calls, 1)
    assert.equal(first.cached, false)
    assert.equal(first.synthesis.richFinalSentence, 'Synthesis call #1 succeeded.')
    assert.equal(existsSync(cacheFile), true)

    const second = await runStage2Alchemist({ packet, bypassCache: false })
    assert.equal(calls, 1, 'cache hit must not invoke fetch')
    assert.equal(second.cached, true)
    assert.equal(second.synthesis.richFinalSentence, 'Synthesis call #1 succeeded.')

    const bypassed = await runStage2Alchemist({ packet, bypassCache: true })
    assert.equal(calls, 2, 'bypassCache should force a fresh provider call')
    assert.equal(bypassed.cached, false)
    assert.equal(bypassed.synthesis.richFinalSentence, 'Synthesis call #2 succeeded.')
  } finally {
    globalThis.fetch = realFetch
    restoreEnv(saved)
  }
})

test('aggregates errors from every attempted provider when all engines fail', async () => {
  const saved = saveEnv()
  const realFetch = globalThis.fetch
  const packet = samplePacket('all-fail')
  createdCacheFiles.add(cachePathFor(packet, 'auto'))

  process.env.GEMINI_API_KEY = 'test-gemini-key'
  process.env.OPENROUTER_API_KEY = 'test-openrouter-key'
  delete process.env.OPENROUTER_PAID_MODEL
  delete process.env.OPENROUTER_FALLBACK_MODEL
  process.env.LM_STUDIO_URL = 'http://127.0.0.1:1234/v1'

  globalThis.fetch = async (url) => {
    const target = String(url)
    if (target.includes('gemini-3-flash-preview')) return { ok: false, status: 500, text: async () => 'flash-preview-err' }
    if (target.includes('gemini-flash-lite-latest')) return { ok: false, status: 500, text: async () => 'flash-lite-err' }
    if (target.includes('openrouter.ai')) return { ok: false, status: 502, text: async () => 'openrouter-err' }
    return { ok: false, status: 500, text: async () => 'lm-studio-err' }
  }

  try {
    await assert.rejects(
      runStage2Alchemist({ packet, bypassCache: true }),
      (error) => {
        assert.match(error.message, /^All Stage-2 AI engines failed:/)
        assert.match(error.message, /Gemini \(gemini-3-flash-preview\) HTTP 500: flash-preview-err/)
        assert.match(error.message, /Gemini \(gemini-flash-lite-latest\) HTTP 500: flash-lite-err/)
        assert.match(error.message, /openrouter \(google\/gemini-4-argon\) HTTP 502: openrouter-err/)
        assert.match(error.message, /openrouter \(google\/gemini-3\.8-flash\) HTTP 502: openrouter-err/)
        assert.match(error.message, /lm-studio-local \(local-model\) HTTP 500: lm-studio-err/)
        return true
      },
    )
  } finally {
    globalThis.fetch = realFetch
    restoreEnv(saved)
  }
})
