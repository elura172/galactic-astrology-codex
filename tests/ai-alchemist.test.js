import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import {
  extractJsonObject,
  runStage2Alchemist,
  validateStage2Synthesis,
} from '../server/ai-alchemist.js'
import { mergeStage2Synthesis } from '../src/deep-synthesis.js'

function makePacket(overrides = {}) {
  return {
    perspective: 'geocentric',
    skyMode: 'birth',
    braidLineageName: 'Sirius',
    echoLineageName: 'Lyra',
    speakingGatesSummary: 'Gate 1 (Sirius)',
    dualMirrorSummary: 'Earth Vessel & Solar Soul Root',
    synthesizedCourts: [
      {
        planetName: 'Mars',
        planetSubtitle: 'Will',
        focusTitle: 'Stage-1 Mars Focus',
        narrative: 'Stage-1 Mars narrative.',
        courtiers: [
          {
            name: 'Hygiea',
            cat: '10',
            orbLabel: '0.42°',
            tier: 'Tight',
            epithet: 'Healer',
            office: 'Somatic clarity',
          },
        ],
      },
    ],
    eclipticLattice: [
      {
        family: 'Vow',
        title: '108° Vows',
        aspects: [
          {
            pairTitle: 'Poësia × Eukrate',
            orbLabel: '0.03°',
            headline: 'Stage-1 Headline.',
            bodyText: 'Stage-1 body text.',
          },
        ],
      },
    ],
    tightConjunctions: [
      {
        title: 'Okyrhoe (52872) conjunct Neptune (0.63° Orb)',
        glyphName: 'Okyrhoe',
        prose: 'Stage-1 tight prose.',
      },
    ],
    workingConjunctions: [
      {
        title: 'Vesta (4) conjunct Venus (1.50° Orb)',
        glyphName: 'Vesta',
        prose: 'Stage-1 working prose.',
      },
    ],
    followUpThreads: [
      {
        id: 'thread-1',
        label: 'Stage-1 Label',
        promptQuestion: 'Stage-1 question?',
        transmission: 'Stage-1 transmission.',
      },
    ],
    richFinalSentence: 'Stage-1 final sentence.',
    alchemicalCrucible: 'Stage-1 crucible.',
    starlineSeedVow: 'Stage-1 vow.',
    dualMirrorBridge: 'Stage-1 bridge.',
    stage: 1,
    ...overrides,
  }
}

function makeValidSynthesis(overrides = {}) {
  return {
    richFinalSentence: 'A luminous thesis of living alchemy.',
    alchemicalCrucible: 'Mars and the decagonal lattice forge a steady vessel.',
    starlineSeedVow: 'I am a carrier of lucid craft.',
    dualMirrorBridge: 'Earth Vessel and Solar Root mirror one another cleanly.',
    courts: [
      {
        planetName: 'Mars',
        focusTitle: 'The Sacred Artisan',
        narrative: 'Mars convenes Hygiea into disciplined somatic motion.',
      },
    ],
    lattice: [
      {
        family: 'Vow',
        pairTitle: 'Poësia × Eukrate',
        headline: 'Lyric Vision meets Sovereign Craft.',
        bodyText: 'These archetypes bind poetry to durable structure.',
      },
    ],
    tightConjunctions: [
      {
        title: 'Okyrhoe (52872) conjunct Neptune (0.63° Orb)',
        prose: 'Okyrhoe lends prophetic cadence to Neptune.',
      },
    ],
    followUpThreads: [
      {
        id: 'thread-1',
        label: 'Map Mars in Action',
        promptQuestion: 'How does Mars channel its court?',
        transmission: 'Mars acts through measured, rhythmic precision.',
      },
    ],
    ...overrides,
  }
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body
    },
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body)
    },
  }
}

function geminiOk(synthesis) {
  return jsonResponse({
    candidates: [
      {
        content: {
          parts: [{ text: JSON.stringify(synthesis) }],
        },
      },
    ],
  })
}

function openAiOk(synthesis) {
  return jsonResponse({
    choices: [
      {
        message: {
          content: JSON.stringify(synthesis),
        },
      },
    ],
  })
}

async function withEnv(vars, fn) {
  const previous = {}
  for (const [key, value] of Object.entries(vars)) {
    previous[key] = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  const cacheDir = await mkdtemp(join(tmpdir(), 'codex-alchemist-test-'))
  try {
    return await fn(cacheDir)
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await rm(cacheDir, { recursive: true, force: true })
  }
}

function computeCacheFilePath(cacheDir, packet, preferredEngine = 'auto', paidMode = false) {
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
  return join(cacheDir, `stage2_${hash}.json`)
}

test('extractJsonObject accepts plain JSON objects and rejects arrays or primitives', () => {
  assert.deepEqual(
    extractJsonObject('```json\n{"richFinalSentence":"Hello"}\n```'),
    { richFinalSentence: 'Hello' }
  )
  assert.deepEqual(
    extractJsonObject('Preamble {"richFinalSentence":"Wrapped"} trailing'),
    { richFinalSentence: 'Wrapped' }
  )

  for (const invalid of ['[]', '[{"richFinalSentence":"ArrayItem"}]', '"text"', '42', 'null', 'true']) {
    assert.throws(() => extractJsonObject(invalid), /valid JSON object/i)
  }
})

test('validateStage2Synthesis accepts partial valid payloads and rejects malformed shapes', () => {
  // Partial valid payload omitting optional workingConjunctions
  const partial = makeValidSynthesis()
  delete partial.workingConjunctions
  assert.equal(validateStage2Synthesis(partial).valid, true)

  // Minimal valid payload with a single non-empty narrative field
  assert.equal(validateStage2Synthesis({ richFinalSentence: 'Single valid thesis.' }).valid, true)

  // Rejects empty object and whitespace-only narrative
  assert.equal(validateStage2Synthesis({}).valid, false)
  assert.equal(validateStage2Synthesis({ richFinalSentence: '   ', courts: [] }).valid, false)

  // Rejects non-plain-object values
  assert.equal(validateStage2Synthesis(null).valid, false)
  assert.equal(validateStage2Synthesis([]).valid, false)
  assert.equal(validateStage2Synthesis('string').valid, false)

  // Rejects wrong string field type
  assert.equal(validateStage2Synthesis({ richFinalSentence: 123 }).valid, false)

  // Rejects non-array collection fields and non-object items
  assert.equal(
    validateStage2Synthesis({ richFinalSentence: 'Ok', courts: 'not-an-array' }).valid,
    false
  )
  assert.equal(
    validateStage2Synthesis({ richFinalSentence: 'Ok', lattice: ['bad-item'] }).valid,
    false
  )
  assert.equal(
    validateStage2Synthesis({ richFinalSentence: 'Ok', followUpThreads: [{ label: 42 }] }).valid,
    false
  )
})

test('retries Gemini HTTP 503 on Vercel up to 2 attempts and succeeds on retry', async () => {
  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: 'test-gemini', OPENROUTER_API_KEY: '' },
    async cacheDir => {
      const calls = []
      const sleeps = []
      const result = await runStage2Alchemist({
        packet: makePacket(),
        cacheDir,
        retryDelayMs: 50,
        sleep: async ms => { sleeps.push(ms) },
        fetchImpl: async url => {
          calls.push(url)
          if (calls.length === 1) return jsonResponse('overloaded', 503)
          return geminiOk(makeValidSynthesis())
        },
      })

      assert.equal(result.ok, true)
      assert.equal(result.provider, 'gemini')
      assert.equal(result.model, 'gemini-3-flash-preview')
      assert.equal(calls.length, 2)
      assert.deepEqual(sleeps, [50])
    }
  )
})

test('retries OpenRouter HTTP 429 and caught network errors on Vercel', async () => {
  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: '', OPENROUTER_API_KEY: 'test-or' },
    async cacheDir => {
      let attempt = 0
      const result = await runStage2Alchemist({
        packet: makePacket(),
        preferredEngine: 'openrouter',
        cacheDir,
        retryDelayMs: 10,
        sleep: async () => {},
        fetchImpl: async () => {
          attempt += 1
          if (attempt === 1) {
            throw new TypeError('fetch failed: ECONNRESET')
          }
          return openAiOk(makeValidSynthesis())
        },
      })

      assert.equal(result.ok, true)
      assert.equal(result.provider, 'openrouter')
      assert.equal(attempt, 2)
    }
  )

  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: '', OPENROUTER_API_KEY: 'test-or' },
    async cacheDir => {
      let attempt = 0
      const result = await runStage2Alchemist({
        packet: makePacket(),
        preferredEngine: 'openrouter',
        cacheDir,
        retryDelayMs: 10,
        sleep: async () => {},
        fetchImpl: async () => {
          attempt += 1
          if (attempt === 1) return jsonResponse('rate limited', 429)
          return openAiOk(makeValidSynthesis())
        },
      })

      assert.equal(result.ok, true)
      assert.equal(result.provider, 'openrouter')
      assert.equal(attempt, 2)
    }
  )
})

test('retries caught TimeoutError on Gemini and attaches AbortSignal to requests', async () => {
  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: 'test-gemini', OPENROUTER_API_KEY: '' },
    async cacheDir => {
      let attempts = 0
      const signals = []
      const result = await runStage2Alchemist({
        packet: makePacket(),
        cacheDir,
        retryDelayMs: 5,
        sleep: async () => {},
        fetchImpl: async (_url, init) => {
          attempts += 1
          signals.push(init?.signal)
          if (attempts === 1) {
            throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
          }
          return geminiOk(makeValidSynthesis())
        },
      })

      assert.equal(result.ok, true)
      assert.equal(attempts, 2)
      assert.equal(signals.every(s => s instanceof AbortSignal), true)
    }
  )
})

test('does not retry non-retryable HTTP 400 and fails over to next provider', async () => {
  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: 'test-gemini', OPENROUTER_API_KEY: 'test-or' },
    async cacheDir => {
      const seenUrls = []
      const result = await runStage2Alchemist({
        packet: makePacket(),
        preferredEngine: 'openrouter',
        cacheDir,
        retryDelayMs: 10,
        sleep: async () => {},
        fetchImpl: async url => {
          seenUrls.push(url)
          if (url.includes('openrouter.ai')) return jsonResponse('bad request', 400)
          return geminiOk(makeValidSynthesis())
        },
      })

      assert.equal(result.provider, 'gemini')
      assert.equal(seenUrls.filter(u => u.includes('openrouter.ai')).length, 1)
      assert.equal(seenUrls.filter(u => u.includes('gemini-3-flash-preview')).length, 1)
    }
  )
})

test('deduplicates OpenRouter when preferredEngine is openrouter', async () => {
  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: 'test-gemini', OPENROUTER_API_KEY: 'test-or' },
    async cacheDir => {
      const seenProviders = []
      await assert.rejects(
        () =>
          runStage2Alchemist({
            packet: makePacket(),
            preferredEngine: 'openrouter',
            cacheDir,
            retryDelayMs: 0,
            sleep: async () => {},
            fetchImpl: async (url, init) => {
              if (url.includes('openrouter.ai')) {
                const body = JSON.parse(init?.body || '{}')
                seenProviders.push(`openrouter:${body.model}`)
              } else if (url.includes('gemini-3-flash-preview')) seenProviders.push('gemini-3-flash-preview')
              else if (url.includes('gemini-flash-lite-latest')) seenProviders.push('gemini-flash-lite-latest')
              return jsonResponse('bad request', 400)
            },
          }),
        /All Stage-2 AI engines failed/
      )

      // Primary OpenRouter model runs first and exactly once (deduplicated), followed by Gemini models and distinct fallback
      assert.deepEqual(seenProviders, [
        'openrouter:google/gemini-4-argon',
        'gemini-3-flash-preview',
        'gemini-flash-lite-latest',
        'openrouter:google/gemini-3.8-flash',
      ])
    }
  )
})

test('stops retrying and skips remaining providers when deadline budget has less than 3s remaining', async () => {
  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: 'test-gemini', OPENROUTER_API_KEY: 'test-or' },
    async cacheDir => {
      let currentTime = 1_000_000
      const calls = []

      await assert.rejects(
        () =>
          runStage2Alchemist({
            packet: makePacket(),
            preferredEngine: 'auto',
            cacheDir,
            retryDelayMs: 500,
            now: () => currentTime,
            sleep: async ms => { currentTime += ms },
            fetchImpl: async url => {
              calls.push(url)
              // Consume 50s of the 52s Vercel deadline on the first call, leaving only 2s (< 3s cutoff)
              currentTime += 50_000
              return jsonResponse('gateway timeout', 504)
            },
          }),
        /Deadline budget exhausted/
      )

      // Only the single call should have run; retry and fallback providers must be skipped
      assert.equal(calls.length, 1)
    }
  )
})

test('ignores poisoned cache files, fails over on invalid provider JSON, and overwrites cache with valid response', async () => {
  await withEnv(
    { VERCEL: '1', GEMINI_API_KEY: 'test-gemini', OPENROUTER_API_KEY: 'test-or' },
    async cacheDir => {
      const packet = makePacket()
      const cachePath = computeCacheFilePath(cacheDir, packet, 'openrouter')

      // Seed a poisoned cache file with an array synthesis payload
      await writeFile(
        cachePath,
        JSON.stringify({ ok: true, stage: 2, synthesis: ['poisoned'] }),
        'utf8'
      )

      const calls = []
      const fresh = await runStage2Alchemist({
        packet,
        preferredEngine: 'openrouter',
        cacheDir,
        retryDelayMs: 0,
        sleep: async () => {},
        fetchImpl: async url => {
          calls.push(url)
          // OpenRouter returns invalid schema (courts is not an array) -> must fail over to Gemini
          if (url.includes('openrouter.ai')) {
            return openAiOk({ richFinalSentence: 'Bad courts', courts: 'not-an-array' })
          }
          return geminiOk(makeValidSynthesis())
        },
      })

      assert.equal(fresh.cached, false)
      assert.equal(fresh.provider, 'gemini')
      assert.equal(calls.length, 2)

      // Poisoned cache file should now be overwritten with valid synthesis
      const diskPayload = JSON.parse(await readFile(cachePath, 'utf8'))
      assert.equal(validateStage2Synthesis(diskPayload.synthesis).valid, true)

      // Subsequent call hits the validated disk cache without calling fetch
      let fetchCalledOnCacheHit = false
      const cached = await runStage2Alchemist({
        packet,
        preferredEngine: 'openrouter',
        cacheDir,
        fetchImpl: async () => {
          fetchCalledOnCacheHit = true
          throw new Error('should not fetch on valid cache hit')
        },
      })

      assert.equal(cached.cached, true)
      assert.equal(fetchCalledOnCacheHit, false)
      assert.equal(cached.synthesis.richFinalSentence, 'A luminous thesis of living alchemy.')
    }
  )
})

test('mergeStage2Synthesis returns stage1 unchanged for non-plain-object or empty payloads', () => {
  const stage1 = makePacket()

  for (const badSynthesis of [null, undefined, [], ['array'], 'text', 42, true, {}]) {
    const merged = mergeStage2Synthesis(stage1, {
      ok: true,
      stage: 2,
      model: 'test-model',
      synthesis: badSynthesis,
    })
    assert.strictEqual(merged, stage1)
    assert.equal(merged.stage, 1)
  }
})

test('mergeStage2Synthesis guards non-array fields and non-object items without throwing', () => {
  const stage1 = makePacket()
  const merged = mergeStage2Synthesis(stage1, {
    ok: true,
    stage: 2,
    provider: 'gemini',
    model: 'gemini-3-flash-preview',
    synthesis: {
      richFinalSentence: 'Stage-2 guarded thesis.',
      courts: 'not-an-array',
      lattice: [null, 'bad', 123],
      tightConjunctions: { broken: true },
      workingConjunctions: ['bad-item'],
      followUpThreads: [null, { label: 'Valid Thread', transmission: 'Deep transmission.' }],
    },
  })

  assert.equal(merged.stage, 2)
  assert.equal(merged.richFinalSentence, 'Stage-2 guarded thesis.')
  assert.equal(merged.synthesizedCourts[0].focusTitle, 'Stage-1 Mars Focus')
  assert.equal(merged.eclipticLattice[0].aspects[0].headline, 'Stage-1 Headline.')
  assert.equal(merged.tightConjunctions[0].prose, 'Stage-1 tight prose.')
  assert.equal(merged.workingConjunctions[0].prose, 'Stage-1 working prose.')
  assert.equal(merged.followUpThreads.length, 1)
  assert.equal(merged.followUpThreads[0].label, 'Valid Thread')
  assert.equal(merged.followUpThreads[0].transmission, 'Deep transmission.')
})
