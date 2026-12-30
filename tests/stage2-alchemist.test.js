import test from 'node:test'
import assert from 'node:assert/strict'
import { runStage2Alchemist, setAlchemistOverride } from '../server/ai-alchemist.js'
import { playCalibrationAttunementTicks, playThermalPrinterSound } from '../src/sound-field.js'

const SAMPLE_PACKET = {
  perspective: 'geocentric',
  skyMode: 'birth',
  braidLineageName: 'Lyra',
  echoLineageName: 'Vega',
  synthesizedCourts: [
    {
      planetName: 'Sun',
      planetSubtitle: 'Identity',
      courtiers: [{ name: 'Hypatia', cat: '238', orbLabel: '0.12°', tier: 'Core', epithet: 'Sacred Rationality' }],
    },
  ],
  eclipticLattice: [
    {
      family: 'Vow',
      title: '108° Vow',
      aspects: [{ pairTitle: 'Sun × Hypatia', orbLabel: '0.04°', headline: 'Luminous oath', planetAnchored: true }],
    },
  ],
  tightConjunctions: [],
  workingConjunctions: [],
  crossFrameInvariants: [],
}

const VALID_STAGE2_JSON = JSON.stringify({
  richFinalSentence: 'A luminous sovereign synthesis woven from exact solar geometry.',
  alchemicalCrucible: 'The Solar court and Vow lattice hold one clear architecture of lucid inquiry.',
  starlineSeedVow: 'I am a carrier of unburned wisdom and lucid resonance.',
  courts: [{ planetName: 'Sun', focusTitle: 'Solar Archive', narrative: 'Hypatia stands beside the Sun in quiet rigor.' }],
  lattice: [{ family: 'Vow', pairTitle: 'Sun × Hypatia', headline: 'Luminous oath.', bodyText: 'Exact geometry seals clear inquiry.' }],
  tightConjunctions: [],
  workingConjunctions: [],
  dualMirrorBridge: 'Earth Vessel and Solar Root align cleanly.',
  followUpThreads: [],
})

test('runStage2Alchemist deduplicates preferredEngine=openrouter and falls back on HTTP-200 error payload', async () => {
  setAlchemistOverride(null)
  const prevEnv = {
    VERCEL: process.env.VERCEL,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    OPENROUTER_PAID_MODEL: process.env.OPENROUTER_PAID_MODEL,
    OPENROUTER_FALLBACK_MODEL: process.env.OPENROUTER_FALLBACK_MODEL,
  }
  const originalFetch = globalThis.fetch

  process.env.VERCEL = '1'
  process.env.OPENROUTER_API_KEY = 'test-or-key'
  delete process.env.GEMINI_API_KEY
  process.env.OPENROUTER_PAID_MODEL = 'google/gemini-4-hydrogen'
  process.env.OPENROUTER_FALLBACK_MODEL = 'google/gemini-3-flash-preview'

  const modelsCalled = []
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    modelsCalled.push(body.model)
    if (body.model === 'google/gemini-4-hydrogen') {
      // Simulate OpenRouter HTTP 200 with embedded upstream error object
      return {
        ok: true,
        status: 200,
        async json() {
          return { error: { message: 'Upstream provider timed out' } }
        },
      }
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return { choices: [{ message: { content: VALID_STAGE2_JSON } }] }
      },
    }
  }

  try {
    const result = await runStage2Alchemist({
      packet: SAMPLE_PACKET,
      preferredEngine: 'openrouter',
      bypassCache: true,
      paidMode: true,
    })
    assert.equal(result.ok, true)
    assert.equal(result.model, 'google/gemini-3-flash-preview')
    assert.deepEqual(modelsCalled, ['google/gemini-4-hydrogen', 'google/gemini-3-flash-preview'])
  } finally {
    globalThis.fetch = originalFetch
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  }
})

test('runStage2Alchemist stops before exceeding shared wall-clock budget', async () => {
  setAlchemistOverride(null)
  const prevEnv = {
    VERCEL: process.env.VERCEL,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    OPENROUTER_PAID_MODEL: process.env.OPENROUTER_PAID_MODEL,
    OPENROUTER_FALLBACK_MODEL: process.env.OPENROUTER_FALLBACK_MODEL,
  }
  const originalFetch = globalThis.fetch

  process.env.VERCEL = '1'
  process.env.OPENROUTER_API_KEY = 'test-or-key'
  delete process.env.GEMINI_API_KEY
  process.env.OPENROUTER_PAID_MODEL = 'google/gemini-4-hydrogen'
  process.env.OPENROUTER_FALLBACK_MODEL = 'google/gemini-3-flash-preview'

  const modelsCalled = []
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    modelsCalled.push(body.model)
    await new Promise(resolve => setTimeout(resolve, 450))
    return {
      ok: false,
      status: 504,
      async text() {
        return 'Gateway timeout'
      },
    }
  }

  try {
    await assert.rejects(
      () => runStage2Alchemist({
        packet: SAMPLE_PACKET,
        preferredEngine: 'auto',
        bypassCache: true,
        paidMode: true,
        totalBudgetMs: 400,
      }),
      /time budget exhausted/i
    )
    assert.deepEqual(modelsCalled, ['google/gemini-4-hydrogen'])
  } finally {
    globalThis.fetch = originalFetch
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  }
})

test('playThermalPrinterSound and playCalibrationAttunementTicks never throw when AudioContext fails', () => {
  const prevWindow = globalThis.window
  globalThis.window = {
    AudioContext: class BrokenAudioContext {
      constructor() {
        throw new Error('AudioContext blocked by browser policy')
      }
    },
  }
  try {
    const stopFeedSound = playThermalPrinterSound({ durationMs: 500, muted: false })
    const stopCalibration = playCalibrationAttunementTicks({ rootHz: 214, durationMs: 500, muted: false })
    assert.equal(typeof stopFeedSound, 'function')
    assert.equal(typeof stopCalibration, 'function')
    assert.doesNotThrow(() => stopFeedSound())
    assert.doesNotThrow(() => stopCalibration())
  } finally {
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
  }
})
