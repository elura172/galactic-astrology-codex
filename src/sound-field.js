// Acoustic & Mechanical Sound Engine for the Galactic Astrology Vending Machine
// 1. Synthesizes tactile kiosk & 80mm thermal stepper-motor sounds
// 2. Derives a chart's custom Galactic Sound Field prescription from its Lineages, Gates & Chords
// 3. Plays live Web Audio headphone monitoring and renders downloadable stereo .WAV files

export const CHAMBER_MAP = {
  Vega: { chamber: "Thae'Mir", hz: 160.5, domain: 'Sky-Tongue & Vow Crown Memory', binaural: 6.4 },
  Lyra: { chamber: "Ky'Mir", hz: 214.0, domain: 'Harmonic Signal & Word Weaving', binaural: 7.83 },
  Arcturus: { chamber: "Syr'Mir", hz: 133.75, domain: 'Dream Circuit & Felt-Sense', binaural: 4.5 },
  Orion: { chamber: "Vor'Mir", hz: 187.25, domain: 'Flame Gate & Creative Ignition', binaural: 8.6 },
  Aldebaran: { chamber: "Thae'Mir", hz: 160.5, domain: 'Mirror-Bond & Beauty Making', binaural: 6.0 },
  Sirius: { chamber: "Ky'Mir", hz: 214.0, domain: 'Codex Mirror & Crystalline Pattern', binaural: 9.2 },
  Antares: { chamber: "Om'Mir", hz: 107.0, domain: 'Threshold Warden & Deep Pulse', binaural: 4.0 },
  Andromeda: { chamber: "Fael'Mir", hz: 147.12, domain: 'Bio-Architect & Future Form', binaural: 7.41 },
  'Alpha Centauri': { chamber: "Syr'Mir", hz: 133.75, domain: 'Heart Beacon & Relational Coherence', binaural: 5.5 },
  Pleiades: { chamber: "Om'Mir", hz: 107.0, domain: 'Earth Grid & Moss Cavern Ground', binaural: 7.83 },
  'Galactic Core': { chamber: "Om'Mir", hz: 107.0, domain: 'Nadir Root & Center Stillness', binaural: 3.6 },
  Polaris: { chamber: "Thae'Mir", hz: 321.0, domain: 'Zenith Axis & Crown Orientation', binaural: 10.7 },
}

export const CHORD_RATIOS = {
  Step: { ratio: 10 / 9, label: '10:9 · Minor Whole Tone (36°)', angle: 36 },
  Gift: { ratio: 5 / 4, label: '5:4 · Just Major Third (72°)', angle: 72 },
  Vow: { ratio: 4 / 3, label: '4:3 · Perfect Fourth (108°)', angle: 108 },
  Spiral: { ratio: 8 / 5, label: '8:5 · Golden Minor Sixth (144°)', angle: 144 },
  Mirror: { ratio: 3 / 2, label: '3:2 · Perfect Fifth Axis (180°)', angle: 180 },
}

export function deriveSoundFieldPrescription(readingData, majorPlacements = []) {
  if (!readingData) {
    return {
      chamber: "Om'Mir",
      lineage: 'Pleiades',
      rootHz: 107.0,
      binauralHz: 7.83,
      domain: 'Earth Grid & Fundamental Pulse',
      overtones: [
        { name: 'Root Drone', hz: 107.0, ratioLabel: '1:1 · Fundamental' },
        { name: 'Vow Fourth', hz: 142.67, ratioLabel: '4:3 · Vow (108°)' },
        { name: 'Mirror Fifth', hz: 160.5, ratioLabel: '3:2 · Mirror (180°)' },
        { name: 'Crown Octave', hz: 214.0, ratioLabel: '2:1 · Octave' },
      ],
      planetaryBells: [
        { body: 'Sun', hz: 321.0 },
        { body: 'Moon', hz: 428.0 },
      ],
      signatureCode: 'OM-107-783',
    }
  }

  // Find dominant lineage from officeBraid or populatedNodes or populatedCourts
  let dominantLineage = 'Pleiades'
  if (readingData.braid && readingData.braid.length > 0) {
    dominantLineage = readingData.braid[0].lineage || 'Pleiades'
  } else if (readingData.populatedNodes && readingData.populatedNodes.length > 0) {
    dominantLineage = readingData.populatedNodes[0].node.lineage || 'Vega'
  } else if (readingData.populatedCourts && readingData.populatedCourts.length > 0) {
    const firstSeat = readingData.populatedCourts[0].contacts[0]?.glyph
    const lineages = ['Vega', 'Lyra', 'Arcturus', 'Orion', 'Aldebaran', 'Sirius', 'Antares', 'Andromeda', 'Alpha Centauri', 'Pleiades', 'Galactic Core', 'Polaris']
    if (firstSeat) dominantLineage = lineages[firstSeat.groupIndex] || 'Pleiades'
  }

  const chamberInfo = CHAMBER_MAP[dominantLineage] || CHAMBER_MAP.Pleiades
  const rootHz = chamberInfo.hz

  // Collect active chord families
  const chordFamilies = ['Step', 'Gift', 'Vow', 'Spiral', 'Mirror']
  const activeChords = chordFamilies.filter(f => (readingData.chordFamilies?.get(f)?.length || 0) > 0)
  const selectedChords = activeChords.length >= 2 ? activeChords.slice(0, 3) : ['Gift', 'Vow', 'Mirror']

  const overtones = [
    { name: `${chamberInfo.chamber} Root`, hz: Number(rootHz.toFixed(2)), ratioLabel: '1:1 · Carrier Root' },
    ...selectedChords.map(chordName => {
      const spec = CHORD_RATIOS[chordName] || CHORD_RATIOS.Vow
      return {
        name: `${chordName} Partial`,
        hz: Number((rootHz * spec.ratio).toFixed(2)),
        ratioLabel: spec.label,
      }
    }),
  ]

  // Derive shimmer bell frequencies from Sun/Earth, Moon, Venus, Jupiter longitudes
  const planetaryBells = majorPlacements.slice(0, 4).map((p, idx) => {
    const harmonicMultiplier = [2, 2.5, 3, 4][idx % 4]
    const microDetune = ((p.longitude % 30) / 30) * 4 - 2
    return {
      body: p.name,
      symbol: p.symbol || '✦',
      hz: Number((rootHz * harmonicMultiplier + microDetune).toFixed(2)),
    }
  })

  const signatureCode = `${chamberInfo.chamber.slice(0, 2).toUpperCase()}-${Math.round(rootHz)}-${Math.round(chamberInfo.binaural * 100)}`

  return {
    chamber: chamberInfo.chamber,
    lineage: dominantLineage,
    rootHz,
    binauralHz: chamberInfo.binaural,
    domain: chamberInfo.domain,
    overtones,
    planetaryBells,
    signatureCode,
  }
}

// Phase 1: Celestial Ephemeris Calibration Ticks + Rising Overtone Shimmer during Stage-2 AI synthesis
export function playCalibrationAttunementTicks({ rootHz = 214, durationMs = 6000, muted = false } = {}) {
  if (muted || typeof window === 'undefined') return () => {}
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return () => {}

  const ctx = new AudioCtx()
  const now = ctx.currentTime
  const totalSec = durationMs / 1000

  // Rising golden-ratio overtone swell
  const swellOsc = ctx.createOscillator()
  const swellGain = ctx.createGain()
  swellOsc.type = 'sine'
  swellOsc.frequency.setValueAtTime(rootHz * 0.5, now)
  swellOsc.frequency.exponentialRampToValueAtTime(rootHz, now + totalSec)
  swellGain.gain.setValueAtTime(0.001, now)
  swellGain.gain.linearRampToValueAtTime(0.045, now + totalSec * 0.8)
  swellGain.gain.exponentialRampToValueAtTime(0.0001, now + totalSec)
  swellOsc.connect(swellGain).connect(ctx.destination)
  swellOsc.start(now)
  swellOsc.stop(now + totalSec + 0.05)

  // Precision astrolabe / relay calibration clicks (108-seat scan)
  const ratios = [1, 10 / 9, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 2]
  let idx = 0
  for (let t = 0.05; t < totalSec - 0.1; t += 0.22) {
    const tickOsc = ctx.createOscillator()
    const tickGain = ctx.createGain()
    tickOsc.type = 'sine'
    const freq = rootHz * 2 * ratios[idx % ratios.length]
    idx += 1
    tickOsc.frequency.setValueAtTime(freq, now + t)
    tickGain.gain.setValueAtTime(0.022, now + t)
    tickGain.gain.exponentialRampToValueAtTime(0.0005, now + t + 0.11)
    tickOsc.connect(tickGain).connect(ctx.destination)
    tickOsc.start(now + t)
    tickOsc.stop(now + t + 0.12)
  }

  const cleanupTimer = setTimeout(() => {
    ctx.close().catch(() => {})
  }, durationMs + 300)

  return () => {
    clearTimeout(cleanupTimer)
    ctx.close().catch(() => {})
  }
}

// Synthesizes the tactile mechanical sound of the vending machine coin-latch + 80mm thermal printer stepper motor
export function playThermalPrinterSound({ durationMs = 2100, muted = false } = {}) {
  if (muted || typeof window === 'undefined') return () => {}
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return () => {}

  const ctx = new AudioCtx()
  const now = ctx.currentTime

  // 1. Initial brass relay / button clunk
  const clunkOsc = ctx.createOscillator()
  const clunkGain = ctx.createGain()
  clunkOsc.type = 'triangle'
  clunkOsc.frequency.setValueAtTime(145, now)
  clunkOsc.frequency.exponentialRampToValueAtTime(42, now + 0.08)
  clunkGain.gain.setValueAtTime(0.22, now)
  clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
  clunkOsc.connect(clunkGain).connect(ctx.destination)
  clunkOsc.start(now)
  clunkOsc.stop(now + 0.095)

  // 2. Stepper motor pulse train (thermal line-by-line feed)
  const totalSec = durationMs / 1000
  const stepInterval = 0.045
  for (let t = 0.12; t < totalSec - 0.15; t += stepInterval) {
    const stepOsc = ctx.createOscillator()
    const stepGain = ctx.createGain()
    stepOsc.type = 'sawtooth'
    // Slight pitch variation as lines print
    const baseFreq = 520 + ((Math.round(t * 20) % 5) * 35)
    stepOsc.frequency.setValueAtTime(baseFreq, now + t)
    stepGain.gain.setValueAtTime(0.025, now + t)
    stepGain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.028)
    stepOsc.connect(stepGain).connect(ctx.destination)
    stepOsc.start(now + t)
    stepOsc.stop(now + t + 0.03)
  }

  // 3. Final auto-cutter snick + crystal chime
  const cutTime = now + totalSec - 0.1
  const chimeOsc = ctx.createOscillator()
  const chimeGain = ctx.createGain()
  chimeOsc.type = 'sine'
  chimeOsc.frequency.setValueAtTime(642, cutTime)
  chimeOsc.frequency.exponentialRampToValueAtTime(963, cutTime + 0.35)
  chimeGain.gain.setValueAtTime(0.08, cutTime)
  chimeGain.gain.exponentialRampToValueAtTime(0.0001, cutTime + 0.55)
  chimeOsc.connect(chimeGain).connect(ctx.destination)
  chimeOsc.start(cutTime)
  chimeOsc.stop(cutTime + 0.6)

  setTimeout(() => {
    ctx.close().catch(() => {})
  }, durationMs + 700)

  return () => {
    ctx.close().catch(() => {})
  }
}

// Live interactive Web Audio player for the Kiosk Headphone / Handset Station
export function createSoundFieldPlayer(prescription) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  const ctx = new AudioCtx()
  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(0.001, ctx.currentTime)
  masterGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 1.2)

  const analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  masterGain.connect(analyser)
  analyser.connect(ctx.destination)

  const nodes = []
  const now = ctx.currentTime

  // Left & Right binaural root carrier
  const leftOsc = ctx.createOscillator()
  const rightOsc = ctx.createOscillator()
  const leftPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
  const rightPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
  const rootGain = ctx.createGain()
  rootGain.gain.value = 0.28

  leftOsc.type = 'sine'
  rightOsc.type = 'sine'
  leftOsc.frequency.setValueAtTime(prescription.rootHz, now)
  rightOsc.frequency.setValueAtTime(prescription.rootHz + prescription.binauralHz, now)

  if (leftPan && rightPan) {
    leftPan.pan.value = -0.65
    rightPan.pan.value = 0.65
    leftOsc.connect(leftPan).connect(rootGain)
    rightOsc.connect(rightPan).connect(rootGain)
  } else {
    leftOsc.connect(rootGain)
    rightOsc.connect(rootGain)
  }
  rootGain.connect(masterGain)
  leftOsc.start(now)
  rightOsc.start(now)
  nodes.push(leftOsc, rightOsc)

  // Harmonic chord overtones with slow LFO breathing
  prescription.overtones.slice(1).forEach((partial, idx) => {
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()

    osc.type = idx % 2 === 0 ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(partial.hz, now)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(partial.hz * 2.4, now)

    gain.gain.value = 0.11 / (idx + 1)
    lfo.frequency.value = 0.11 + idx * 0.04
    lfoGain.gain.value = 0.04 / (idx + 1)

    lfo.connect(lfoGain).connect(gain.gain)
    osc.connect(filter).connect(gain).connect(masterGain)

    osc.start(now)
    lfo.start(now)
    nodes.push(osc, lfo)
  })

  // Periodic crystalline planetary bell pings
  let bellTimer = null
  const triggerBell = () => {
    if (ctx.state === 'closed') return
    const bells = prescription.planetaryBells || []
    if (!bells.length) return
    const bell = bells[Math.floor(Math.random() * bells.length)]
    const t = ctx.currentTime
    const bellOsc = ctx.createOscillator()
    const bellGain = ctx.createGain()
    bellOsc.type = 'sine'
    bellOsc.frequency.setValueAtTime(bell.hz, t)
    bellGain.gain.setValueAtTime(0.001, t)
    bellGain.gain.linearRampToValueAtTime(0.075, t + 0.08)
    bellGain.gain.exponentialRampToValueAtTime(0.0001, t + 3.6)
    bellOsc.connect(bellGain).connect(masterGain)
    bellOsc.start(t)
    bellOsc.stop(t + 3.7)
  }

  triggerBell()
  bellTimer = setInterval(triggerBell, 4200)

  return {
    analyser,
    stop: () => {
      clearInterval(bellTimer)
      try {
        const stopAt = ctx.currentTime + 0.35
        masterGain.gain.setValueAtTime(masterGain.gain.value, ctx.currentTime)
        masterGain.gain.exponentialRampToValueAtTime(0.0001, stopAt)
        setTimeout(() => {
          nodes.forEach(n => {
            try { n.stop() } catch {}
          })
          ctx.close().catch(() => {})
        }, 400)
      } catch {
        ctx.close().catch(() => {})
      }
    },
  }
}

// Offline renders a downloadable 16-bit Stereo .WAV keepsake of the chart's Galactic Sound Field
export async function renderSoundFieldWav(prescription, durationSeconds = 18) {
  const sampleRate = 44100
  const length = sampleRate * durationSeconds
  const offline = new OfflineAudioContext(2, length, sampleRate)

  const master = offline.createGain()
  master.gain.setValueAtTime(0.001, 0)
  master.gain.linearRampToValueAtTime(0.38, 1.8)
  master.gain.setValueAtTime(0.38, durationSeconds - 2.5)
  master.gain.linearRampToValueAtTime(0.0001, durationSeconds - 0.1)
  master.connect(offline.destination)

  // Stereo Binaural Carrier
  const leftOsc = offline.createOscillator()
  const rightOsc = offline.createOscillator()
  const leftPan = offline.createStereoPanner()
  const rightPan = offline.createStereoPanner()
  const carrierGain = offline.createGain()
  carrierGain.gain.value = 0.32

  leftOsc.type = 'sine'
  rightOsc.type = 'sine'
  leftOsc.frequency.value = prescription.rootHz
  rightOsc.frequency.value = prescription.rootHz + prescription.binauralHz
  leftPan.pan.value = -0.7
  rightPan.pan.value = 0.7

  leftOsc.connect(leftPan).connect(carrierGain)
  rightOsc.connect(rightPan).connect(carrierGain)
  carrierGain.connect(master)
  leftOsc.start(0)
  rightOsc.start(0)
  leftOsc.stop(durationSeconds)
  rightOsc.stop(durationSeconds)

  // Harmonic Chords
  prescription.overtones.slice(1).forEach((partial, idx) => {
    const osc = offline.createOscillator()
    const gain = offline.createGain()
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine'
    osc.frequency.value = partial.hz
    gain.gain.value = 0.12 / (idx + 1)
    osc.connect(gain).connect(master)
    osc.start(0)
    osc.stop(durationSeconds)
  })

  // Planetary Bell Arpeggio across the sound field
  const bells = prescription.planetaryBells || []
  bells.forEach((bell, i) => {
    for (let hit = 1.5 + i * 2.2; hit < durationSeconds - 3; hit += 6.5) {
      const bOsc = offline.createOscillator()
      const bGain = offline.createGain()
      bOsc.type = 'sine'
      bOsc.frequency.setValueAtTime(bell.hz, hit)
      bGain.gain.setValueAtTime(0.001, hit)
      bGain.gain.linearRampToValueAtTime(0.09, hit + 0.06)
      bGain.gain.exponentialRampToValueAtTime(0.0001, hit + 3.4)
      bOsc.connect(bGain).connect(master)
      bOsc.start(hit)
      bOsc.stop(hit + 3.5)
    }
  })

  const renderedBuffer = await offline.startRendering()
  return audioBufferToWavBlob(renderedBuffer)
}

function audioBufferToWavBlob(buffer) {
  const numChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const format = 1 // PCM
  const bitDepth = 16
  const bytesPerSample = bitDepth / 8
  const blockAlign = numChannels * bytesPerSample
  const numSamples = buffer.length
  const dataSize = numSamples * blockAlign
  const arrayBuffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(arrayBuffer)

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, format, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitDepth, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const channels = []
  for (let c = 0; c < numChannels; c += 1) {
    channels.push(buffer.getChannelData(c))
  }

  let offset = 44
  for (let i = 0; i < numSamples; i += 1) {
    for (let c = 0; c < numChannels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true)
      offset += 2
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}
