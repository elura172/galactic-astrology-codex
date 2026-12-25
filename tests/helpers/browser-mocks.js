// Lightweight dependency-free mocks for Web Audio, WebUSB, and WebSerial
// Isolated inside tests/helpers so production modules remain free of test-only branches.

class MockAudioParam {
  constructor(initialValue = 0) {
    this.value = initialValue
    this.events = []
  }

  setValueAtTime(value, time) {
    this.value = value
    this.events.push({ type: 'setValueAtTime', value, time })
    return this
  }

  linearRampToValueAtTime(value, time) {
    this.value = value
    this.events.push({ type: 'linearRampToValueAtTime', value, time })
    return this
  }

  exponentialRampToValueAtTime(value, time) {
    this.value = value
    this.events.push({ type: 'exponentialRampToValueAtTime', value, time })
    return this
  }

  cancelScheduledValues(time) {
    this.events.push({ type: 'cancelScheduledValues', time })
    return this
  }
}

class MockAudioNode {
  constructor(kind) {
    this.kind = kind
    this.connections = []
  }

  connect(target) {
    this.connections.push(target)
    return target
  }
}

class MockOscillatorNode extends MockAudioNode {
  constructor() {
    super('oscillator')
    this.type = 'sine'
    this.frequency = new MockAudioParam(440)
    this.startedAt = null
    this.stoppedAt = null
  }

  start(time = 0) {
    this.startedAt = time
  }

  stop(time = 0) {
    this.stoppedAt = time
  }
}

class MockGainNode extends MockAudioNode {
  constructor() {
    super('gain')
    this.gain = new MockAudioParam(1)
  }
}

class MockBiquadFilterNode extends MockAudioNode {
  constructor() {
    super('biquadFilter')
    this.type = 'lowpass'
    this.frequency = new MockAudioParam(350)
  }
}

class MockStereoPannerNode extends MockAudioNode {
  constructor() {
    super('stereoPanner')
    this.pan = new MockAudioParam(0)
  }
}

class MockAnalyserNode extends MockAudioNode {
  constructor() {
    super('analyser')
    this.fftSize = 2048
  }
}

export function createMockAudioContextClass({
  initialState = 'running',
  withStereoPanner = true,
  instances = [],
} = {}) {
  return class MockAudioContext {
    constructor() {
      this.state = initialState
      this.currentTime = 0
      this.destination = new MockAudioNode('destination')
      this.oscillators = []
      this.gains = []
      this.filters = []
      this.panners = []
      this.analysers = []
      this.resumeCalls = 0
      this.closeCalls = 0
      if (!withStereoPanner) {
        this.createStereoPanner = undefined
      }
      instances.push(this)
    }

    createOscillator() {
      const node = new MockOscillatorNode()
      this.oscillators.push(node)
      return node
    }

    createGain() {
      const node = new MockGainNode()
      this.gains.push(node)
      return node
    }

    createBiquadFilter() {
      const node = new MockBiquadFilterNode()
      this.filters.push(node)
      return node
    }

    createStereoPanner() {
      const node = new MockStereoPannerNode()
      this.panners.push(node)
      return node
    }

    createAnalyser() {
      const node = new MockAnalyserNode()
      this.analysers.push(node)
      return node
    }

    async resume() {
      this.resumeCalls += 1
      this.state = 'running'
    }

    async close() {
      this.closeCalls += 1
      this.state = 'closed'
    }
  }
}

export function createMockOfflineAudioContextClass({
  instances = [],
  sampleGenerator = null,
} = {}) {
  return class MockOfflineAudioContext {
    constructor(numberOfChannels, length, sampleRate) {
      this.numberOfChannels = numberOfChannels
      this.length = length
      this.sampleRate = sampleRate
      this.currentTime = 0
      this.destination = new MockAudioNode('destination')
      this.oscillators = []
      this.gains = []
      this.filters = []
      this.panners = []
      instances.push(this)
    }

    createOscillator() {
      const node = new MockOscillatorNode()
      this.oscillators.push(node)
      return node
    }

    createGain() {
      const node = new MockGainNode()
      this.gains.push(node)
      return node
    }

    createBiquadFilter() {
      const node = new MockBiquadFilterNode()
      this.filters.push(node)
      return node
    }

    createStereoPanner() {
      const node = new MockStereoPannerNode()
      this.panners.push(node)
      return node
    }

    async startRendering() {
      const channels = Array.from({ length: this.numberOfChannels }, (_, ch) => {
        const data = new Float32Array(this.length)
        for (let i = 0; i < this.length; i += 1) {
          if (sampleGenerator) {
            data[i] = sampleGenerator(ch, i, this.sampleRate)
          } else {
            // Deterministic stereo test wave (including positive/negative and boundary samples)
            data[i] = ch === 0
              ? Math.sin((2 * Math.PI * 220 * i) / this.sampleRate) * 0.5
              : Math.cos((2 * Math.PI * 226 * i) / this.sampleRate) * 0.5
          }
        }
        return data
      })

      return {
        numberOfChannels: this.numberOfChannels,
        length: this.length,
        sampleRate: this.sampleRate,
        getChannelData: (c) => channels[c],
      }
    }
  }
}

export async function withMockWebAudio(fn, {
  initialState = 'running',
  withStereoPanner = true,
  useWebkitPrefix = false,
  sampleGenerator = null,
  omitWindow = false,
} = {}) {
  const prevWindowDesc = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const prevOfflineDesc = Object.getOwnPropertyDescriptor(globalThis, 'OfflineAudioContext')

  const audioInstances = []
  const offlineInstances = []
  const MockAudioCtx = createMockAudioContextClass({
    initialState,
    withStereoPanner,
    instances: audioInstances,
  })
  const MockOfflineCtx = createMockOfflineAudioContextClass({
    instances: offlineInstances,
    sampleGenerator,
  })

  if (omitWindow) {
    Object.defineProperty(globalThis, 'window', {
      value: undefined,
      configurable: true,
      writable: true,
    })
  } else {
    const win = useWebkitPrefix
      ? { webkitAudioContext: MockAudioCtx }
      : { AudioContext: MockAudioCtx }
    Object.defineProperty(globalThis, 'window', {
      value: win,
      configurable: true,
      writable: true,
    })
  }

  Object.defineProperty(globalThis, 'OfflineAudioContext', {
    value: MockOfflineCtx,
    configurable: true,
    writable: true,
  })

  try {
    return await fn({ audioInstances, offlineInstances, MockAudioCtx, MockOfflineCtx })
  } finally {
    // Close any created AudioContexts so module-level singletons reset cleanly
    for (const ctx of audioInstances) {
      ctx.state = 'closed'
    }
    if (prevWindowDesc) {
      Object.defineProperty(globalThis, 'window', prevWindowDesc)
    } else {
      delete globalThis.window
    }
    if (prevOfflineDesc) {
      Object.defineProperty(globalThis, 'OfflineAudioContext', prevOfflineDesc)
    } else {
      delete globalThis.OfflineAudioContext
    }
  }
}

export function createMockUsbDevice({
  productName = 'Epson TM-T88VI',
  configuration = null,
  hasOutEndpoint = true,
  endpointNumber = 2,
  interfaceNumber = 0,
  interfaceClass = 7,
} = {}) {
  const calls = []
  const endpoints = hasOutEndpoint
    ? [{ direction: 'in', endpointNumber: 1 }, { direction: 'out', endpointNumber }]
    : [{ direction: 'in', endpointNumber: 1 }]

  const defaultConfig = {
    interfaces: [
      {
        interfaceNumber,
        alternates: [{ interfaceClass, endpoints }],
      },
    ],
  }

  const device = {
    productName,
    configuration,
    calls,
    transferredData: null,
    async open() {
      calls.push(['open'])
    },
    async selectConfiguration(num) {
      calls.push(['selectConfiguration', num])
      this.configuration = defaultConfig
    },
    async claimInterface(num) {
      calls.push(['claimInterface', num])
    },
    async transferOut(ep, data) {
      calls.push(['transferOut', ep, data.length])
      this.transferredData = data
    },
    async close() {
      calls.push(['close'])
    },
  }

  return device
}

export function createMockSerialPort() {
  const calls = []
  let written = null

  const port = {
    calls,
    get writtenData() {
      return written
    },
    async open(options) {
      calls.push(['open', options])
    },
    writable: {
      getWriter() {
        calls.push(['getWriter'])
        return {
          async write(data) {
            calls.push(['write', data.length])
            written = data
          },
          releaseLock() {
            calls.push(['releaseLock'])
          },
        }
      },
    },
    async close() {
      calls.push(['close'])
    },
  }

  return port
}

export async function withMockNavigator(mockNav, fn) {
  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    value: mockNav,
    configurable: true,
    writable: true,
  })
  try {
    return await fn()
  } finally {
    if (prevDesc) {
      Object.defineProperty(globalThis, 'navigator', prevDesc)
    } else {
      delete globalThis.navigator
    }
  }
}
