import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  PacketValidationError,
  computeStage2CacheKey,
  runStage2Alchemist,
  validateSynthesisPacket,
} from '../server/ai-alchemist.js'
import synthesizeHandler from '../api/synthesize.js'

const BASE_PACKET = {
  perspective: 'geocentric',
  skyMode: 'birth',
  braidLineageName: 'Sirius',
  echoLineageName: 'Lyra',
  speakingGatesSummary: 'Gate 1 (Vow Crown: Archive)',
  dualMirrorSummary: 'LEGITIMATE_SUMMARY_BASELINE',
  synthesizedCourts: [
    {
      planetName: 'Mars',
      planetSubtitle: 'The Sacred Warrior',
      courtiers: [
        {
          name: 'Hygiea',
          cat: 10,
          orbLabel: '0.42°',
          tier: 'Lattice/Exact',
          epithet: 'Somatic Health',
          office: 'Wholeness of the vessel',
        },
      ],
    },
  ],
  eclipticLattice: [
    {
      family: 'Vow',
      title: 'The Vows (108°)',
      aspects: [
        {
          pairTitle: 'Poësia × Eukrate',
          orbLabel: '0.03°',
          headline: 'Poetic Expression meets Good Governance.',
        },
      ],
    },
  ],
  tightConjunctions: [
    {
      title: 'Hygiea (10) conjunct Mars (0.42° Orb)',
      prose: 'Somatic clarity fuses with disciplined action.',
    },
  ],
  workingConjunctions: [],
}

test('computeStage2CacheKey produces distinct 64-char SHA-256 keys when any interpolated prompt field differs', () => {
  const baselineKey = computeStage2CacheKey({ packet: BASE_PACKET, preferredEngine: 'lmstudio' })
  assert.match(baselineKey, /^[0-9a-f]{64}$/)
  assert.equal(
    computeStage2CacheKey({ packet: { ...BASE_PACKET }, preferredEngine: 'lmstudio' }),
    baselineKey,
  )

  const variants = [
    { ...BASE_PACKET, dualMirrorSummary: 'CANARY_MARKER_POISON_TEST' },
    { ...BASE_PACKET, braidLineageName: 'Orion' },
    { ...BASE_PACKET, echoLineageName: 'Vega' },
    { ...BASE_PACKET, speakingGatesSummary: 'Gate 2 (Echo: Signal)' },
    { ...BASE_PACKET, skyMode: 'live' },
    {
      ...BASE_PACKET,
      tightConjunctions: [
        {
          title: 'Hygiea (10) conjunct Mars (0.42° Orb)',
          prose: 'Altered conjunction seed prose.',
        },
      ],
    },
    {
      ...BASE_PACKET,
      synthesizedCourts: [
        {
          ...BASE_PACKET.synthesizedCourts[0],
          hasCazimi: true,
        },
      ],
    },
    {
      ...BASE_PACKET,
      eclipticLattice: [
        {
          ...BASE_PACKET.eclipticLattice[0],
          aspects: [
            {
              ...BASE_PACKET.eclipticLattice[0].aspects[0],
              planetAnchored: true,
            },
          ],
        },
      ],
    },
    {
      ...BASE_PACKET,
      crossFrameInvariants: [
        {
          glyphName: 'Hygiea',
          planetName: 'Mars',
          primaryOrb: 0.42,
          companionOrb: 0.51,
          epithet: 'Somatic Health',
        },
      ],
    },
  ]

  for (const variant of variants) {
    const variantKey = computeStage2CacheKey({ packet: variant, preferredEngine: 'lmstudio' })
    assert.notEqual(variantKey, baselineKey)
  }

  assert.notEqual(
    computeStage2CacheKey({ packet: BASE_PACKET, preferredEngine: 'openrouter' }),
    baselineKey,
  )
  assert.notEqual(
    computeStage2CacheKey({ packet: BASE_PACKET, preferredEngine: 'lmstudio', paidMode: true }),
    baselineKey,
  )
})

test('validateSynthesisPacket accepts legitimate Stage-1 packets with extra fields and rejects invalid inputs', () => {
  const withExtraStage1Fields = {
    ...BASE_PACKET,
    stage: 1,
    engineLabel: 'Stage 1 · Deterministic Codex Seed',
    followUpThreads: [{ id: 'thread-1', label: 'Extra UI field' }],
    crossFrameInvariants: [
      {
        glyphName: 'Hygiea',
        planetName: 'Mars',
        primaryOrb: 0.42,
        companionOrb: 0.51,
        epithet: 'Somatic Health',
        mirror: 'Extra mirror field',
      },
    ],
  }
  const validated = validateSynthesisPacket(withExtraStage1Fields)
  assert.equal(validated.perspective, 'geocentric')
  assert.equal(validated.skyMode, 'birth')
  assert.equal(validated.synthesizedCourts[0].courtiers[0].cat, '10')
  assert.equal(validated.crossFrameInvariants.length, 1)
  assert.equal(validated.crossFrameInvariants[0].glyphName, 'Hygiea')
  assert.equal('followUpThreads' in validated, false)

  assert.throws(
    () => validateSynthesisPacket({
      ...BASE_PACKET,
      crossFrameInvariants: [{ glyphName: 'Hygiea', planetName: 'Mars', primaryOrb: Number.NaN, companionOrb: 0.5 }],
    }),
    err => err instanceof PacketValidationError && err.statusCode === 400,
  )
  assert.throws(
    () => validateSynthesisPacket({
      ...BASE_PACKET,
      synthesizedCourts: [{ ...BASE_PACKET.synthesizedCourts[0], hasCazimi: 'yes' }],
    }),
    err => err instanceof PacketValidationError && err.statusCode === 400,
  )

  assert.throws(
    () => validateSynthesisPacket({ ...BASE_PACKET, perspective: 'topocentric' }),
    err => err instanceof PacketValidationError && err.statusCode === 400,
  )
  assert.throws(
    () => validateSynthesisPacket({ ...BASE_PACKET, skyMode: 'transit' }),
    err => err instanceof PacketValidationError && err.statusCode === 400,
  )
  assert.throws(
    () => validateSynthesisPacket({ ...BASE_PACKET, dualMirrorSummary: 'x'.repeat(1501) }),
    err => err instanceof PacketValidationError && err.statusCode === 400,
  )
  assert.throws(
    () => validateSynthesisPacket({ ...BASE_PACKET, synthesizedCourts: 'not-an-array' }),
    err => err instanceof PacketValidationError && err.statusCode === 400,
  )
  assert.throws(
    () => computeStage2CacheKey({ packet: BASE_PACKET, preferredEngine: 'invalid-engine' }),
    err => err instanceof PacketValidationError && err.statusCode === 400,
  )
})

test('bypassCache: true returns fresh synthesis without overwriting or creating shared disk cache entries', async () => {
  let callCount = 0
  const mockServer = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    const userMessage = body.messages.find(m => m.role === 'user')?.content || ''
    const match = userMessage.match(/DUAL-MIRROR COMPANION FRAME:\s*(.*)/)
    const dualMirrorLine = match ? match[1] : 'unknown'
    callCount += 1

    const synthesis = {
      richFinalSentence: `Alchemical synthesis response #${callCount}`,
      alchemicalCrucible: 'Crucible synthesis paragraph text.',
      starlineSeedVow: 'I am a carrier of lucid starline vows.',
      courts: [],
      lattice: [],
      tightConjunctions: [],
      workingConjunctions: [],
      dualMirrorBridge: `Call ${callCount}: ${dualMirrorLine}`,
      followUpThreads: [],
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(synthesis) } }],
    }))
  })

  await new Promise(resolve => mockServer.listen(0, '127.0.0.1', resolve))
  const { port } = mockServer.address()
  const tempCacheDir = await mkdtemp(join(tmpdir(), 'codex-stage2-test-'))
  const prevLmStudioUrl = process.env.LM_STUDIO_URL
  const prevVercel = process.env.VERCEL
  process.env.LM_STUDIO_URL = `http://127.0.0.1:${port}/v1`
  delete process.env.VERCEL

  try {
    const baselinePacket = {
      perspective: 'geocentric',
      synthesizedCourts: [],
      eclipticLattice: [],
      dualMirrorSummary: 'LEGITIMATE_SUMMARY_BASELINE',
    }
    const poisonPacket = {
      perspective: 'geocentric',
      synthesizedCourts: [],
      eclipticLattice: [],
      dualMirrorSummary: 'CANARY_MARKER_POISON_TEST',
    }

    // 1. Baseline request populates the cache
    const first = await runStage2Alchemist({
      packet: baselinePacket,
      preferredEngine: 'lmstudio',
      bypassCache: false,
      cacheDir: tempCacheDir,
    })
    assert.equal(first.cached, false)
    assert.match(first.synthesis.dualMirrorBridge, /LEGITIMATE_SUMMARY_BASELINE/)
    assert.equal((await readdir(tempCacheDir)).length, 1)

    // 2. bypassCache: true with different dualMirrorSummary does not write to cache
    const poisonAttempt = await runStage2Alchemist({
      packet: poisonPacket,
      preferredEngine: 'lmstudio',
      bypassCache: true,
      cacheDir: tempCacheDir,
    })
    assert.equal(poisonAttempt.cached, false)
    assert.match(poisonAttempt.synthesis.dualMirrorBridge, /CANARY_MARKER_POISON_TEST/)
    assert.equal((await readdir(tempCacheDir)).length, 1)

    // 3. bypassCache: true with the exact same baseline packet returns fresh response without overwriting disk cache
    const bypassSame = await runStage2Alchemist({
      packet: baselinePacket,
      preferredEngine: 'lmstudio',
      bypassCache: true,
      cacheDir: tempCacheDir,
    })
    assert.equal(bypassSame.cached, false)
    assert.equal(bypassSame.synthesis.richFinalSentence, 'Alchemical synthesis response #3')

    // 4. Subsequent bypassCache: false caller still receives the original cached baseline response
    const subsequent = await runStage2Alchemist({
      packet: baselinePacket,
      preferredEngine: 'lmstudio',
      bypassCache: false,
      cacheDir: tempCacheDir,
    })
    assert.equal(subsequent.cached, true)
    assert.equal(subsequent.synthesis.richFinalSentence, 'Alchemical synthesis response #1')
    assert.match(subsequent.synthesis.dualMirrorBridge, /LEGITIMATE_SUMMARY_BASELINE/)
    assert.doesNotMatch(subsequent.synthesis.dualMirrorBridge, /CANARY_MARKER_POISON_TEST/)
    assert.equal(callCount, 3)
  } finally {
    if (prevLmStudioUrl === undefined) delete process.env.LM_STUDIO_URL
    else process.env.LM_STUDIO_URL = prevLmStudioUrl
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel
    await new Promise(resolve => mockServer.close(resolve))
    await rm(tempCacheDir, { recursive: true, force: true })
  }
})

test('api/synthesize handler returns 400 when packet validation fails', async () => {
  const responseState = { status: null, body: null, headers: {} }
  const mockRes = {
    setHeader(k, v) { responseState.headers[k] = v },
    status(code) {
      responseState.status = code
      return this
    },
    json(payload) {
      responseState.body = payload
      return this
    },
  }

  await synthesizeHandler(
    {
      method: 'POST',
      headers: { host: 'example.com' },
      body: {
        packet: {
          perspective: 'invalid-frame',
          synthesizedCourts: [],
          eclipticLattice: [],
        },
      },
    },
    mockRes,
  )

  assert.equal(responseState.status, 400)
  assert.equal(responseState.body.ok, false)
  assert.match(responseState.body.error, /perspective/)
})
