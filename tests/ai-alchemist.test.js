import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { VERCEL_TOTAL_BUDGET_MS, runStage2Alchemist } from '../server/ai-alchemist.js'

const SAMPLE_PACKET = {
  perspective: 'heliocentric',
  skyMode: 'birth',
  braidLineageName: 'Sirius',
  echoLineageName: 'Lyra',
  synthesizedCourts: [
    {
      planetName: 'Venus',
      planetSubtitle: 'Heart',
      courtiers: [{ name: 'Poesia', cat: '946', orbLabel: '0.42°', tier: 'Core', epithet: 'Lyric', office: 'Voice' }],
    },
  ],
  eclipticLattice: [
    {
      family: 'Vow',
      title: '108° Vow',
      aspects: [{ pairTitle: 'Poesia × Eukrate', orbLabel: '0.03°', headline: 'Art meets governance.' }],
    },
  ],
}

const VALID_SYNTHESIS_JSON = JSON.stringify({
  richFinalSentence: 'A crystalline resonance.',
  alchemicalCrucible: 'Venus and the lattice hold one vessel.',
  starlineSeedVow: 'I am a carrier of clarity.',
  courts: [],
  lattice: [],
  tightConjunctions: [],
  workingConjunctions: [],
  dualMirrorBridge: 'Earth and Sun mirror one another.',
  followUpThreads: [],
})

test('preferredEngine openrouter attempts openrouter/free only once even when fallback chain is active', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-alchemist-test-'))
  try {
    const calledUrls = []
    const mockFetch = async url => {
      calledUrls.push(String(url))
      if (String(url).includes('openrouter.ai')) {
        return new Response('overloaded', { status: 503 })
      }
      if (String(url).includes('gemini-3-flash-preview')) {
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: VALID_SYNTHESIS_JSON }] } }],
          }),
          { status: 200 },
        )
      }
      return new Response('unexpected', { status: 500 })
    }

    const result = await runStage2Alchemist({
      packet: SAMPLE_PACKET,
      preferredEngine: 'openrouter',
      bypassCache: true,
      cacheDir: tempDir,
      fetchImpl: mockFetch,
      loadEnvFiles: false,
      env: {
        VERCEL: '1',
        OPENROUTER_API_KEY: 'test-or-key',
        GEMINI_API_KEY: 'test-gemini-key',
      },
    })

    assert.equal(result.ok, true)
    assert.equal(result.provider, 'gemini')
    assert.equal(calledUrls.filter(u => u.includes('openrouter.ai')).length, 1)
    assert.equal(calledUrls.length, 2)
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})

test('Vercel total budget is strictly below 60 seconds and stops queued providers once budget is exhausted', async () => {
  assert.ok(VERCEL_TOTAL_BUDGET_MS < 60_000, 'Vercel budget must stay strictly below 60s maxDuration')

  const tempDir = await mkdtemp(join(tmpdir(), 'codex-alchemist-budget-'))
  try {
    let clock = 1_000_000
    const calls = []
    const mockFetch = async url => {
      calls.push(String(url))
      // Simulate each provider hanging for 30s before failing
      clock += 30_000
      return new Response('timeout', { status: 504 })
    }

    await assert.rejects(
      () =>
        runStage2Alchemist({
          packet: SAMPLE_PACKET,
          preferredEngine: 'openrouter',
          bypassCache: true,
          cacheDir: tempDir,
          fetchImpl: mockFetch,
          loadEnvFiles: false,
          now: () => clock,
          env: {
            VERCEL: '1',
            OPENROUTER_API_KEY: 'test-or-key',
            GEMINI_API_KEY: 'test-gemini-key',
          },
        }),
      /exceeded the time budget/,
    )

    // With 52s Vercel budget and 30s per call, after 2 calls (60s elapsed) the 3rd provider must not be called
    assert.equal(calls.length, 2)
    assert.equal(calls.filter(u => u.includes('openrouter.ai')).length, 1)
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})

test('cache mkdir and writeFile failures are non-fatal and preserve valid AI synthesis output', async () => {
  let providerCalls = 0
  const mockFetch = async () => {
    providerCalls += 1
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: VALID_SYNTHESIS_JSON } }],
      }),
      { status: 200 },
    )
  }

  const result = await runStage2Alchemist({
    packet: SAMPLE_PACKET,
    preferredEngine: 'openrouter',
    bypassCache: false,
    cacheDir: '/nonexistent-readonly-path',
    fetchImpl: mockFetch,
    loadEnvFiles: false,
    env: {
      VERCEL: '1',
      OPENROUTER_API_KEY: 'test-or-key',
      GEMINI_API_KEY: 'test-gemini-key',
    },
    fsOps: {
      mkdir: async () => {
        const err = new Error('EROFS: read-only file system')
        err.code = 'EROFS'
        throw err
      },
      readFile: async () => {
        const err = new Error('ENOENT')
        err.code = 'ENOENT'
        throw err
      },
      writeFile: async () => {
        const err = new Error('EACCES: permission denied')
        err.code = 'EACCES'
        throw err
      },
    },
  })

  assert.equal(providerCalls, 1)
  assert.equal(result.ok, true)
  assert.equal(result.cached, false)
  assert.equal(result.provider, 'openrouter')
  assert.equal(result.synthesis.richFinalSentence, 'A crystalline resonance.')
})

test('runStage2Alchemist throws a 503 AI_NOT_CONFIGURED error when no providers exist on Vercel', async () => {
  await assert.rejects(
    () =>
      runStage2Alchemist({
        packet: SAMPLE_PACKET,
        preferredEngine: 'auto',
        bypassCache: true,
        loadEnvFiles: false,
        env: { VERCEL: '1' },
      }),
    err => err.status === 503 && err.code === 'AI_NOT_CONFIGURED',
  )
})

test('runStage2Alchemist caches valid responses in temp dir and honors bypassCache', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'codex-alchemist-cache-'))
  try {
    let fetchCount = 0
    const mockFetch = async () => {
      fetchCount += 1
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: VALID_SYNTHESIS_JSON } }],
        }),
        { status: 200 },
      )
    }

    const first = await runStage2Alchemist({
      packet: SAMPLE_PACKET,
      preferredEngine: 'openrouter',
      cacheDir: tempDir,
      fetchImpl: mockFetch,
      loadEnvFiles: false,
      env: { VERCEL: '1', OPENROUTER_API_KEY: 'test-or-key' },
    })
    assert.equal(first.ok, true)
    assert.equal(first.cached, false)
    assert.equal(fetchCount, 1)

    const second = await runStage2Alchemist({
      packet: SAMPLE_PACKET,
      preferredEngine: 'openrouter',
      cacheDir: tempDir,
      fetchImpl: mockFetch,
      loadEnvFiles: false,
      env: { VERCEL: '1', OPENROUTER_API_KEY: 'test-or-key' },
    })
    assert.equal(second.ok, true)
    assert.equal(second.cached, true)
    assert.equal(fetchCount, 1)

    const bypassed = await runStage2Alchemist({
      packet: SAMPLE_PACKET,
      preferredEngine: 'openrouter',
      bypassCache: true,
      cacheDir: tempDir,
      fetchImpl: mockFetch,
      loadEnvFiles: false,
      env: { VERCEL: '1', OPENROUTER_API_KEY: 'test-or-key' },
    })
    assert.equal(bypassed.ok, true)
    assert.equal(bypassed.cached, false)
    assert.equal(fetchCount, 2)
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})
