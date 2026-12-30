import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseCodex } from '../src/codex.js'
import { mergeStage2Synthesis } from '../src/deep-synthesis.js'
import { extractDialogueCitations } from '../src/utils/dialogue-citations.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const glyphs = parseCodex(readFileSync(join(ROOT, 'codex_of_celestial_glyphs.md'), 'utf8'))

test('extractDialogueCitations detects active glyph names, explicit Seat #NNN, and speaking gate names', () => {
  const sophia = glyphs.find(g => g.name === 'Sophia')
  const hypatia = glyphs.find(g => g.name === 'Hypatia')
  const vesta = glyphs.find(g => g.name === 'Vesta')
  assert.ok(sophia && hypatia && vesta, 'expected canonical glyphs in codex')

  const gatesOcc = [
    {
      gate: 4,
      name: 'Flame Gate',
      silent: false,
      contacts: [{ kind: 'glyph', glyph: vesta, orb: 0.4 }],
    },
  ]
  const readingData = {
    populatedCourts: [
      { contacts: [{ glyph: sophia }, { glyph: hypatia }] },
    ],
  }

  const reply = `Your Solar Soul Root holds Sophia (0.03° Cazimi) while Seat #${String(hypatia.number).padStart(3, '0')} anchors your Ascendant, and the Flame Gate ignites your craft.`
  const citations = extractDialogueCitations(reply, { glyphs, gatesOcc, readingData })

  const seatNums = citations.map(c => c.seatNumber)
  assert.ok(seatNums.includes(sophia.number), 'should cite Sophia')
  assert.ok(seatNums.includes(hypatia.number), 'should cite Hypatia via Seat #NNN')
  assert.ok(seatNums.includes(vesta.number), 'should cite Vesta via speaking Flame Gate')
  assert.equal(new Set(seatNums).size, seatNums.length, 'citations must be deduplicated by seatNumber')
})

test('extractDialogueCitations skips ambiguous planetary/short names when inactive and returns [] on plain prose', () => {
  const plain = 'Take a slow breath and notice how steady structure supports your creative craft this week.'
  assert.deepEqual(extractDialogueCitations(plain, { glyphs, gatesOcc: [], readingData: null }), [])

  const planetOnly = 'Mars and Venus create dynamic tension across the horizon while the Sun illuminates your path.'
  assert.deepEqual(
    extractDialogueCitations(planetOnly, { glyphs, gatesOcc: [], readingData: { populatedCourts: [] } }),
    [],
    'inactive ambiguous words should not trigger false seat chips'
  )
})

test('mergeStage2Synthesis flags matched items aiSynthesized=true and unmatched items aiSynthesized=false', () => {
  const stage1 = {
    stage: 1,
    richFinalSentence: 'Stage 1 sentence',
    starlineSeedVow: 'Stage 1 vow',
    dualMirrorBridge: 'Stage 1 bridge',
    synthesizedCourts: [
      { planetName: 'Sun', focusTitle: 'S1 Sun', narrative: 'Deterministic Sun', courtiers: [] },
      { planetName: 'Saturn', focusTitle: 'S1 Saturn', narrative: 'Deterministic Saturn', courtiers: [] },
    ],
    eclipticLattice: [
      {
        family: 'Vow',
        aspects: [
          { pairTitle: 'Sun × Sophia', headline: 'S1', bodyText: 'S1 body' },
          { pairTitle: 'Mars × Orcus', headline: 'S1', bodyText: 'S1 body' },
        ],
      },
    ],
    tightConjunctions: [
      { title: 'Sophia ☌ Sun (0.03°)', glyphName: 'Sophia', hostName: 'Sun', prose: 'S1 prose' },
      { title: 'Hypatia ☌ Mars (0.40°)', glyphName: 'Hypatia', hostName: 'Mars', prose: 'S1 prose' },
    ],
    workingConjunctions: [],
    followUpThreads: [],
  }

  const merged = mergeStage2Synthesis(stage1, {
    model: 'google/gemini-4-neon',
    provider: 'openrouter',
    synthesis: {
      richFinalSentence: 'Bespoke Neon thesis',
      alchemicalCrucible: 'Para 1\n\nPara 2\n\nPara 3',
      starlineSeedVow: 'I am a carrier of bespoke fire.',
      dualMirrorBridge: 'Bespoke dual mirror bridge.',
      courts: [{ planetName: 'Sun', focusTitle: 'Solar Hearth', narrative: 'Bespoke Sun council.' }],
      lattice: [{ family: 'Vow', pairTitle: 'Sun × Sophia', headline: 'Solar Sophia.', bodyText: 'Bespoke lattice.' }],
      tightConjunctions: [{ title: 'Sophia ☌ Sun (0.03°)', prose: 'Bespoke Sophia fusion.' }],
      workingConjunctions: [],
      followUpThreads: [{ id: 't1', label: 'Chapter 1', promptQuestion: 'Why?', transmission: 'Bespoke answer.' }],
    },
  })

  assert.equal(merged.stage, 2)
  assert.equal(merged.synthesizedCourts[0].aiSynthesized, true)
  assert.equal(merged.synthesizedCourts[0].narrative, 'Bespoke Sun council.')
  assert.equal(merged.synthesizedCourts[1].aiSynthesized, false)
  assert.equal(merged.eclipticLattice[0].aspects[0].aiSynthesized, true)
  assert.equal(merged.eclipticLattice[0].aspects[1].aiSynthesized, false)
  assert.equal(merged.tightConjunctions[0].aiSynthesized, true)
  assert.equal(merged.tightConjunctions[1].aiSynthesized, false)
})

test('Vault drawer, Chart Dialogue, and CheckoutBanner use archival CSS variables with zero hardcoded hex Tailwind classes', () => {
  const hexClassRegex = /\b(?:bg|text|border|ring)-\[#[0-9a-fA-F]{3,8}\]/
  const drawerSrc = readFileSync(join(ROOT, 'src/components/account/AccountDrawerModal.jsx'), 'utf8')
  const dialogueSrc = readFileSync(join(ROOT, 'src/components/oracle/ChartDialoguePanel.jsx'), 'utf8')
  const appSrc = readFileSync(join(ROOT, 'src/App.jsx'), 'utf8')
  const checkoutSection = appSrc.slice(appSrc.indexOf('function CheckoutBanner()'), appSrc.indexOf('export default function App()'))

  assert.equal(hexClassRegex.test(drawerSrc), false, 'AccountDrawerModal.jsx must not use hardcoded hex Tailwind classes')
  assert.equal(hexClassRegex.test(dialogueSrc), false, 'ChartDialoguePanel.jsx must not use hardcoded hex Tailwind classes')
  assert.equal(hexClassRegex.test(checkoutSection), false, 'CheckoutBanner in App.jsx must not use hardcoded hex Tailwind classes')
})
