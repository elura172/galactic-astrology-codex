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

export const SEAT_INTERVALS = [
  { ratio: 1, label: '1:1 · Unison' },
  { ratio: 9 / 8, label: '9:8 · Whole Step' },
  { ratio: 5 / 4, label: '5:4 · Just Third' },
  { ratio: 4 / 3, label: '4:3 · Vow Fourth' },
  { ratio: 3 / 2, label: '3:2 · Mirror Fifth' },
  { ratio: 8 / 5, label: '8:5 · Golden Sixth' },
  { ratio: 16 / 9, label: '16:9 · Seventh' },
  { ratio: 2, label: '2:1 · Octave' },
  { ratio: 9 / 4, label: '9:4 · Ninth' },
]

export function seatAcousticProfile(glyph, groups = []) {
  if (!glyph) {
    return {
      chamber: "Om'Mir",
      lineage: 'Pleiades',
      rootHz: 107.0,
      bellBaseHz: 214.0,
      seatHz: 214.0,
      ratioLabel: '1:1 · Unison',
      binauralHz: 7.83,
      domain: 'Earth Grid & Fundamental Pulse',
    }
  }
  const group = groups[glyph.groupIndex]
  const lineage = group?.lineage || 'Pleiades'
  const info = CHAMBER_MAP[lineage] || CHAMBER_MAP.Pleiades
  const within = ((glyph.number - 1) % 9 + 9) % 9
  const interval = SEAT_INTERVALS[within] || SEAT_INTERVALS[0]
  // Lift sub-165 Hz roots up one octave for clear acoustic bell resonance while retaining exact chamber root
  const bellBaseHz = info.hz < 165 ? info.hz * 2 : info.hz
  const seatHz = Number((bellBaseHz * interval.ratio).toFixed(2))

  return {
    chamber: info.chamber,
    lineage,
    rootHz: info.hz,
    bellBaseHz: Number(bellBaseHz.toFixed(2)),
    seatHz,
    ratioLabel: interval.label,
    binauralHz: info.binaural,
    domain: info.domain,
  }
}

export function collectNineSeams(glyphs = []) {
  const byName = new Map()
  const pairs = []
  for (const glyph of glyphs) {
    if (!glyph?.seam) continue
    const existing = byName.get(glyph.name)
    if (existing) {
      pairs.push({
        id: `${existing.number}-${glyph.number}`,
        name: glyph.name,
        first: existing,
        second: glyph,
      })
    } else {
      byName.set(glyph.name, glyph)
    }
  }
  return pairs
}

let sharedAudioCtx = null
let sharedMasterGain = null
let masterMuted = false
let masterVolume = 0.85

const activeVoices = new Set()
const voiceListeners = new Set()

function notifyVoiceListeners() {
  const count = activeVoices.size
  for (const listener of voiceListeners) {
    try {
      listener(count)
    } catch {}
  }
}

function registerActiveVoice(stopFn, autoExpireMs = null) {
  let released = false
  let expireTimer = null

  const entry = {
    stop: (immediate = false) => {
      if (released) return
      released = true
      if (expireTimer !== null) {
        clearTimeout(expireTimer)
        expireTimer = null
      }
      activeVoices.delete(entry)
      notifyVoiceListeners()
      try {
        stopFn(immediate)
      } catch {}
    },
    release: () => {
      if (released) return
      released = true
      if (expireTimer !== null) {
        clearTimeout(expireTimer)
        expireTimer = null
      }
      activeVoices.delete(entry)
      notifyVoiceListeners()
    },
  }

  activeVoices.add(entry)
  notifyVoiceListeners()

  if (typeof autoExpireMs === 'number' && autoExpireMs > 0) {
    expireTimer = setTimeout(() => {
      entry.release()
    }, autoExpireMs)
  }

  return entry
}

function applyMasterGain(immediate = false) {
  if (!sharedAudioCtx || !sharedMasterGain || sharedAudioCtx.state === 'closed') return
  const now = sharedAudioCtx.currentTime
  const target = masterMuted ? 0 : masterVolume
  try {
    if (typeof sharedMasterGain.gain.cancelScheduledValues === 'function') {
      sharedMasterGain.gain.cancelScheduledValues(now)
    }
    if (!immediate && typeof sharedMasterGain.gain.setTargetAtTime === 'function') {
      sharedMasterGain.gain.setTargetAtTime(target, now, 0.015)
    } else if (typeof sharedMasterGain.gain.setValueAtTime === 'function') {
      sharedMasterGain.gain.setValueAtTime(target, now)
    } else {
      sharedMasterGain.gain.value = target
    }
  } catch {}
}

function getSharedAudioBus() {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx()
    sharedMasterGain = sharedAudioCtx.createGain()
    const initialGain = masterMuted ? 0 : masterVolume
    if (typeof sharedMasterGain.gain.setValueAtTime === 'function') {
      sharedMasterGain.gain.setValueAtTime(initialGain, sharedAudioCtx.currentTime)
    } else {
      sharedMasterGain.gain.value = initialGain
    }
    sharedMasterGain.connect(sharedAudioCtx.destination)
  }
  if (sharedAudioCtx.state === 'suspended' && typeof sharedAudioCtx.resume === 'function') {
    sharedAudioCtx.resume().catch(() => {})
  }
  return { ctx: sharedAudioCtx, masterGain: sharedMasterGain }
}

export function isMasterMuted() {
  return masterMuted
}

export function getMasterVolume() {
  return masterVolume
}

export function getActiveAudioCount() {
  return activeVoices.size
}

export function getMasterAudioState() {
  return {
    muted: masterMuted,
    volume: masterVolume,
    activeCount: activeVoices.size,
  }
}

export function subscribeActiveAudio(listener) {
  if (typeof listener !== 'function') return () => {}
  voiceListeners.add(listener)
  try {
    listener(activeVoices.size)
  } catch {}
  return () => {
    voiceListeners.delete(listener)
  }
}

export function stopAllAudio() {
  const snapshot = [...activeVoices]
  for (const voice of snapshot) {
    voice.stop(true)
  }
  if (activeVoices.size > 0) {
    activeVoices.clear()
    notifyVoiceListeners()
  }
}

export function setMasterMuted(muted) {
  const nextMuted = Boolean(muted)
  masterMuted = nextMuted
  applyMasterGain(false)
  if (nextMuted) {
    stopAllAudio()
  }
  return masterMuted
}

export function setMasterVolume(volume) {
  const numeric = Number(volume)
  const clamped = Number.isFinite(numeric) ? Math.max(0, Math.min(1, numeric)) : masterVolume
  masterVolume = clamped
  applyMasterGain(false)
  return masterVolume
}

export function _resetAudioBusForTesting() {
  stopAllAudio()
  if (sharedAudioCtx && sharedAudioCtx.state !== 'closed' && typeof sharedAudioCtx.close === 'function') {
    try {
      sharedAudioCtx.close().catch?.(() => {})
    } catch {}
  }
  sharedAudioCtx = null
  sharedMasterGain = null
  masterMuted = false
  masterVolume = 0.85
  voiceListeners.clear()
}

function strikeHarmonicBell(bus, freqHz, { startOffset = 0, duration = 2.4, volume = 0.14, pan = 0 } = {}) {
  const { ctx, masterGain } = bus
  const now = ctx.currentTime + startOffset
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(3200, freqHz * 4.5), now)
  filter.frequency.exponentialRampToValueAtTime(Math.max(420, freqHz * 1.4), now + duration)

  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, now)
  env.gain.linearRampToValueAtTime(volume, now + 0.022)
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  const osc1 = ctx.createOscillator()
  osc1.type = 'sine'
  osc1.frequency.setValueAtTime(freqHz, now)

  const osc2 = ctx.createOscillator()
  const osc2Gain = ctx.createGain()
  osc2.type = 'triangle'
  osc2.frequency.setValueAtTime(freqHz * 2, now)
  osc2Gain.gain.setValueAtTime(0.16, now)

  const osc3 = ctx.createOscillator()
  const osc3Gain = ctx.createGain()
  osc3.type = 'sine'
  osc3.frequency.setValueAtTime(freqHz * 3, now)
  osc3Gain.gain.setValueAtTime(0.045, now)

  osc1.connect(filter)
  osc2.connect(osc2Gain).connect(filter)
  osc3.connect(osc3Gain).connect(filter)

  let outputNode = env
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner()
    panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now)
    filter.connect(env).connect(panner).connect(masterGain)
    outputNode = panner
  } else {
    filter.connect(env).connect(masterGain)
  }

  osc1.start(now)
  osc2.start(now)
  osc3.start(now)
  osc1.stop(now + duration + 0.08)
  osc2.stop(now + duration + 0.08)
  osc3.stop(now + duration + 0.08)

  const oscillators = [osc1, osc2, osc3]
  const autoExpireMs = Math.ceil((startOffset + duration + 0.12) * 1000)

  const voice = registerActiveVoice((immediate) => {
    try {
      const t = ctx.currentTime
      const fadeSec = immediate ? 0.03 : 0.12
      if (typeof env.gain.cancelScheduledValues === 'function') {
        env.gain.cancelScheduledValues(t)
      }
      env.gain.setValueAtTime(Math.max(0.0001, env.gain.value || volume), t)
      env.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec)
      const stopNodes = () => {
        oscillators.forEach(o => {
          try { o.stop() } catch {}
        })
        try { outputNode.disconnect() } catch {}
      }
      if (immediate) {
        setTimeout(stopNodes, 40)
      } else {
        setTimeout(stopNodes, 150)
      }
    } catch {}
  }, autoExpireMs)

  return voice
}

export function playSeatBell(profile, { isSeam = false, counterpartHz = null } = {}) {
  if (masterMuted || !profile) return
  const bus = getSharedAudioBus()
  if (!bus) return
  strikeHarmonicBell(bus, profile.seatHz, { duration: 2.3, volume: 0.13, pan: isSeam ? -0.25 : 0 })
  // Subtle warm chamber root underneath
  if (profile.rootHz && Math.abs(profile.rootHz - profile.seatHz) > 20) {
    strikeHarmonicBell(bus, profile.rootHz, { duration: 2.6, volume: 0.055, pan: 0 })
  }
  // Nine-Seam echo: answer across the dodecahedron 170ms later
  if (isSeam && counterpartHz) {
    strikeHarmonicBell(bus, counterpartHz, { startOffset: 0.17, duration: 2.5, volume: 0.085, pan: 0.28 })
  }
}

export function playChordInterval(baseHz, chordName) {
  if (masterMuted) return
  const bus = getSharedAudioBus()
  if (!bus) return
  const spec = CHORD_RATIOS[chordName] || CHORD_RATIOS.Vow
  const root = baseHz < 165 ? baseHz * 2 : baseHz
  strikeHarmonicBell(bus, root, { startOffset: 0, duration: 2.6, volume: 0.11, pan: -0.22 })
  strikeHarmonicBell(bus, root * spec.ratio, { startOffset: 0.12, duration: 2.8, volume: 0.12, pan: 0.22 })
}

export function playFiveChordArpeggio(baseHz, { onStep, onComplete, stepDelayMs = 460 } = {}) {
  if (masterMuted) return () => {}
  const bus = getSharedAudioBus()
  const root = baseHz < 165 ? baseHz * 2 : baseHz
  const order = ['Step', 'Gift', 'Vow', 'Spiral', 'Mirror']
  const pans = [-0.45, -0.22, 0, 0.22, 0.45]
  const timers = []
  let cancelled = false

  const voice = registerActiveVoice(() => {
    cancelled = true
    timers.forEach(clearTimeout)
  })

  if (bus) {
    strikeHarmonicBell(bus, root, { startOffset: 0, duration: 3.6, volume: 0.11, pan: 0 })
  }
  if (onStep) onStep('Root', -1)

  order.forEach((chordName, idx) => {
    const t = setTimeout(() => {
      if (cancelled || masterMuted) return
      const spec = CHORD_RATIOS[chordName]
      if (bus && spec) {
        strikeHarmonicBell(bus, root * spec.ratio, {
          startOffset: 0,
          duration: 3.2 - idx * 0.18,
          volume: chordName === 'Vow' ? 0.13 : 0.095,
          pan: pans[idx],
        })
      }
      if (onStep) onStep(chordName, idx)
    }, (idx + 1) * stepDelayMs)
    timers.push(t)
  })

  const doneTimer = setTimeout(() => {
    voice.release()
    if (!cancelled && onComplete) onComplete()
  }, (order.length + 2) * stepDelayMs)
  timers.push(doneTimer)

  return () => {
    voice.stop(true)
  }
}

export function playGateWalkTone(gateStep) {
  if (masterMuted || !gateStep) return
  const bus = getSharedAudioBus()
  if (!bus) return
  if (gateStep.silent) {
    // Xy'Mir measured stillness — soft low breath whisper at 107Hz (-32dB)
    strikeHarmonicBell(bus, 107.0, { duration: 1.1, volume: 0.018, pan: 0 })
    return
  }
  const info = CHAMBER_MAP[gateStep.lineage] || CHAMBER_MAP.Pleiades
  const base = info.hz < 165 ? info.hz * 2 : info.hz
  const isUpper = gateStep.course === 'upper'
  const freq = isUpper ? base * 1.25 : base
  strikeHarmonicBell(bus, freq, {
    duration: 2.2,
    volume: 0.115,
    pan: isUpper ? 0.18 : -0.18,
  })
  if (gateStep.contacts?.length > 1) {
    strikeHarmonicBell(bus, freq * (4 / 3), {
      startOffset: 0.14,
      duration: 2.0,
      volume: 0.065,
      pan: isUpper ? -0.15 : 0.15,
    })
  }
}

export function createChamberDrone(profile, { onStop } = {}) {
  if (masterMuted || !profile) return { stop: () => {}, muted: masterMuted }
  const bus = getSharedAudioBus()
  if (!bus) return { stop: () => {}, muted: masterMuted }

  const { ctx, masterGain } = bus
  const now = ctx.currentTime
  const localGain = ctx.createGain()
  localGain.gain.setValueAtTime(0.0001, now)
  localGain.gain.linearRampToValueAtTime(0.11, now + 1.2)
  localGain.connect(masterGain)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(680, now)
  filter.connect(localGain)

  const left = ctx.createOscillator()
  const right = ctx.createOscillator()
  const fifth = ctx.createOscillator()
  const fifthGain = ctx.createGain()

  left.type = 'sine'
  right.type = 'sine'
  fifth.type = 'triangle'
  left.frequency.setValueAtTime(profile.rootHz, now)
  right.frequency.setValueAtTime(profile.rootHz + (profile.binauralHz || 4.5), now)
  fifth.frequency.setValueAtTime(profile.rootHz * 1.5, now)
  fifthGain.gain.setValueAtTime(0.14, now)

  if (typeof ctx.createStereoPanner === 'function') {
    const lp = ctx.createStereoPanner()
    const rp = ctx.createStereoPanner()
    lp.pan.setValueAtTime(-0.55, now)
    rp.pan.setValueAtTime(0.55, now)
    left.connect(lp).connect(filter)
    right.connect(rp).connect(filter)
  } else {
    left.connect(filter)
    right.connect(filter)
  }
  fifth.connect(fifthGain).connect(filter)

  left.start(now)
  right.start(now)
  fifth.start(now)

  const voice = registerActiveVoice((immediate) => {
    try {
      const t = ctx.currentTime
      const fadeSec = immediate ? 0.04 : 0.55
      const cleanupMs = immediate ? 60 : 620
      localGain.gain.cancelScheduledValues(t)
      localGain.gain.setValueAtTime(Math.max(0.0001, localGain.gain.value || 0.11), t)
      localGain.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec)
      setTimeout(() => {
        ;[left, right, fifth].forEach(o => {
          try { o.stop() } catch {}
        })
        try { localGain.disconnect() } catch {}
      }, cleanupMs)
    } catch {}
    if (typeof onStop === 'function') {
      try { onStop() } catch {}
    }
  })

  return {
    stop: () => voice.stop(false),
  }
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
  if (muted || masterMuted || typeof window === 'undefined') return () => {}
  const bus = getSharedAudioBus()
  if (!bus) return () => {}

  const { ctx, masterGain } = bus
  const now = ctx.currentTime
  const totalSec = durationMs / 1000

  const voiceGain = ctx.createGain()
  voiceGain.gain.setValueAtTime(1, now)
  voiceGain.connect(masterGain)

  const oscillators = []

  // Rising golden-ratio overtone swell
  const swellOsc = ctx.createOscillator()
  const swellGain = ctx.createGain()
  swellOsc.type = 'sine'
  swellOsc.frequency.setValueAtTime(rootHz * 0.5, now)
  swellOsc.frequency.exponentialRampToValueAtTime(rootHz, now + totalSec)
  swellGain.gain.setValueAtTime(0.001, now)
  swellGain.gain.linearRampToValueAtTime(0.045, now + totalSec * 0.8)
  swellGain.gain.exponentialRampToValueAtTime(0.0001, now + totalSec)
  swellOsc.connect(swellGain).connect(voiceGain)
  swellOsc.start(now)
  swellOsc.stop(now + totalSec + 0.05)
  oscillators.push(swellOsc)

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
    tickOsc.connect(tickGain).connect(voiceGain)
    tickOsc.start(now + t)
    tickOsc.stop(now + t + 0.12)
    oscillators.push(tickOsc)
  }

  const voice = registerActiveVoice(() => {
    try {
      const t = ctx.currentTime
      if (typeof voiceGain.gain.cancelScheduledValues === 'function') {
        voiceGain.gain.cancelScheduledValues(t)
      }
      voiceGain.gain.setValueAtTime(Math.max(0.0001, voiceGain.gain.value || 1), t)
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
      setTimeout(() => {
        oscillators.forEach(o => {
          try { o.stop() } catch {}
        })
        try { voiceGain.disconnect() } catch {}
      }, 40)
    } catch {}
  }, durationMs + 150)

  return () => {
    voice.stop(true)
  }
}

// Synthesizes the tactile mechanical sound of the vending machine coin-latch + 80mm thermal printer stepper motor
export function playThermalPrinterSound({ durationMs = 2100, muted = false } = {}) {
  if (muted || masterMuted || typeof window === 'undefined') return () => {}
  const bus = getSharedAudioBus()
  if (!bus) return () => {}

  const { ctx, masterGain } = bus
  const now = ctx.currentTime

  const voiceGain = ctx.createGain()
  voiceGain.gain.setValueAtTime(1, now)
  voiceGain.connect(masterGain)

  const oscillators = []

  // 1. Initial brass relay / button clunk
  const clunkOsc = ctx.createOscillator()
  const clunkGain = ctx.createGain()
  clunkOsc.type = 'triangle'
  clunkOsc.frequency.setValueAtTime(145, now)
  clunkOsc.frequency.exponentialRampToValueAtTime(42, now + 0.08)
  clunkGain.gain.setValueAtTime(0.22, now)
  clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
  clunkOsc.connect(clunkGain).connect(voiceGain)
  clunkOsc.start(now)
  clunkOsc.stop(now + 0.095)
  oscillators.push(clunkOsc)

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
    stepOsc.connect(stepGain).connect(voiceGain)
    stepOsc.start(now + t)
    stepOsc.stop(now + t + 0.03)
    oscillators.push(stepOsc)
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
  chimeOsc.connect(chimeGain).connect(voiceGain)
  chimeOsc.start(cutTime)
  chimeOsc.stop(cutTime + 0.6)
  oscillators.push(chimeOsc)

  const voice = registerActiveVoice(() => {
    try {
      const t = ctx.currentTime
      if (typeof voiceGain.gain.cancelScheduledValues === 'function') {
        voiceGain.gain.cancelScheduledValues(t)
      }
      voiceGain.gain.setValueAtTime(Math.max(0.0001, voiceGain.gain.value || 1), t)
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
      setTimeout(() => {
        oscillators.forEach(o => {
          try { o.stop() } catch {}
        })
        try { voiceGain.disconnect() } catch {}
      }, 40)
    } catch {}
  }, durationMs + 650)

  return () => {
    voice.stop(true)
  }
}

// Live interactive Web Audio player for the Kiosk Headphone / Handset Station
export function createSoundFieldPlayer(prescription, { onStop } = {}) {
  if (masterMuted || !prescription) {
    return { analyser: null, stop: () => {}, muted: masterMuted }
  }
  const bus = getSharedAudioBus()
  if (!bus) {
    return { analyser: null, stop: () => {}, muted: masterMuted }
  }

  const { ctx, masterGain } = bus
  const localGain = ctx.createGain()
  localGain.gain.setValueAtTime(0.001, ctx.currentTime)
  localGain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + 1.2)

  const analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  localGain.connect(analyser)
  analyser.connect(masterGain)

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
  rootGain.connect(localGain)
  leftOsc.start(now)
  rightOsc.start(now)
  nodes.push(leftOsc, rightOsc)

  // Harmonic chord overtones with slow LFO breathing
  ;(prescription.overtones || []).slice(1).forEach((partial, idx) => {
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
    osc.connect(filter).connect(gain).connect(localGain)

    osc.start(now)
    lfo.start(now)
    nodes.push(osc, lfo)
  })

  // Periodic crystalline planetary bell pings
  let bellTimer = null
  let isStopped = false
  const triggerBell = () => {
    if (isStopped || masterMuted || ctx.state === 'closed') return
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
    bellOsc.connect(bellGain).connect(localGain)
    bellOsc.start(t)
    bellOsc.stop(t + 3.7)
  }

  triggerBell()
  bellTimer = setInterval(triggerBell, 4200)

  const voice = registerActiveVoice((immediate) => {
    isStopped = true
    clearInterval(bellTimer)
    try {
      const t = ctx.currentTime
      const fadeSec = immediate ? 0.04 : 0.35
      const cleanupMs = immediate ? 55 : 400
      if (typeof localGain.gain.cancelScheduledValues === 'function') {
        localGain.gain.cancelScheduledValues(t)
      }
      localGain.gain.setValueAtTime(Math.max(0.0001, localGain.gain.value || 0.32), t)
      localGain.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec)
      setTimeout(() => {
        nodes.forEach(n => {
          try { n.stop() } catch {}
        })
        try { localGain.disconnect() } catch {}
        try { analyser.disconnect() } catch {}
      }, cleanupMs)
    } catch {
      nodes.forEach(n => {
        try { n.stop() } catch {}
      })
      try { localGain.disconnect() } catch {}
      try { analyser.disconnect() } catch {}
    }
    if (typeof onStop === 'function') {
      try { onStop() } catch {}
    }
  })

  return {
    analyser,
    stop: () => voice.stop(false),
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
