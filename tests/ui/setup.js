import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

function createMockGradient() {
  return {
    addColorStop: vi.fn(),
  }
}

export function createMockCanvasContext() {
  return {
    canvas: null,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    translate: vi.fn(),
    transform: vi.fn(),
    setTransform: vi.fn(),
    resetTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    setLineDash: vi.fn(),
    getLineDash: vi.fn(() => []),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    measureText: vi.fn((text = '') => ({ width: String(text).length * 6 })),
    createLinearGradient: vi.fn(() => createMockGradient()),
    createRadialGradient: vi.fn(() => createMockGradient()),
    drawImage: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    putImageData: vi.fn(),
  }
}

function createAudioParam(initialValue = 0) {
  return {
    value: initialValue,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  }
}

function createAudioNode(extra = {}) {
  return {
    connect: vi.fn(function connect(dest) {
      return dest
    }),
    disconnect: vi.fn(),
    ...extra,
  }
}

export class MockAudioContext {
  constructor() {
    this.currentTime = 0
    this.sampleRate = 44100
    this.state = 'running'
    this.destination = createAudioNode()
  }

  createGain() {
    return createAudioNode({ gain: createAudioParam(1) })
  }

  createOscillator() {
    return createAudioNode({
      type: 'sine',
      frequency: createAudioParam(440),
      detune: createAudioParam(0),
      start: vi.fn(),
      stop: vi.fn(),
    })
  }

  createBiquadFilter() {
    return createAudioNode({
      type: 'lowpass',
      frequency: createAudioParam(350),
      Q: createAudioParam(1),
      gain: createAudioParam(0),
    })
  }

  createStereoPanner() {
    return createAudioNode({ pan: createAudioParam(0) })
  }

  createAnalyser() {
    return createAudioNode({
      fftSize: 64,
      frequencyBinCount: 32,
      smoothingTimeConstant: 0.8,
      getByteTimeDomainData: vi.fn((arr) => {
        if (arr && typeof arr.fill === 'function') arr.fill(128)
      }),
      getByteFrequencyData: vi.fn((arr) => {
        if (arr && typeof arr.fill === 'function') arr.fill(0)
      }),
    })
  }

  createBuffer(channels = 2, length = 1024, sampleRate = 44100) {
    const channelData = Array.from({ length: channels }, () => new Float32Array(length))
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: vi.fn((idx) => channelData[idx] || new Float32Array(length)),
    }
  }

  createBufferSource() {
    return createAudioNode({
      buffer: null,
      loop: false,
      start: vi.fn(),
      stop: vi.fn(),
    })
  }

  resume() {
    this.state = 'running'
    return Promise.resolve()
  }

  close() {
    this.state = 'closed'
    return Promise.resolve()
  }
}

export class MockOfflineAudioContext extends MockAudioContext {
  constructor(channels = 2, length = 1024, sampleRate = 44100) {
    super()
    this._channels = channels
    this._length = length
    this.sampleRate = sampleRate
  }

  startRendering() {
    return Promise.resolve(this.createBuffer(this._channels, this._length, this.sampleRate))
  }
}

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Install deterministic CanvasRenderingContext2D mock
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  configurable: true,
  writable: true,
  value: vi.fn(function getContext(type) {
    if (type !== '2d') return null
    if (!this._mockCtx2d) {
      const ctx = createMockCanvasContext()
      ctx.canvas = this
      this._mockCtx2d = ctx
    }
    return this._mockCtx2d
  }),
})

// Install deterministic Web Audio mocks
Object.defineProperty(globalThis, 'AudioContext', {
  configurable: true,
  writable: true,
  value: MockAudioContext,
})
Object.defineProperty(globalThis, 'webkitAudioContext', {
  configurable: true,
  writable: true,
  value: MockAudioContext,
})
Object.defineProperty(globalThis, 'OfflineAudioContext', {
  configurable: true,
  writable: true,
  value: MockOfflineAudioContext,
})

// Install ResizeObserver and matchMedia mocks for jsdom
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = MockResizeObserver
}
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = vi.fn((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

// Deterministic requestAnimationFrame / cancelAnimationFrame mocks
let nextRafId = 1
const pendingRafCallbacks = new Map()

function installRafMocks() {
  globalThis.requestAnimationFrame = vi.fn((cb) => {
    const id = nextRafId++
    const handle = setTimeout(() => {
      pendingRafCallbacks.delete(id)
      cb(performance.now())
    }, 16)
    pendingRafCallbacks.set(id, handle)
    return id
  })
  globalThis.cancelAnimationFrame = vi.fn((id) => {
    const handle = pendingRafCallbacks.get(id)
    if (handle !== undefined) {
      clearTimeout(handle)
      pendingRafCallbacks.delete(id)
    }
  })
}

// Safe default fetch mock that prevents any accidental live network requests
function createDefaultFetchMock() {
  return vi.fn(async (url) => {
    const target = typeof url === 'string' ? url : url?.url || ''
    if (target.includes('/api/ephemeris')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ placements: [] }),
      }
    }
    if (target.includes('/api/geocode')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ results: [] }),
      }
    }
    if (target.includes('/api/synthesize')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, stage: 2, aiModel: 'mock-test-model' }),
      }
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({}),
    }
  })
}

installRafMocks()
globalThis.fetch = createDefaultFetchMock()

beforeEach(() => {
  installRafMocks()
  globalThis.fetch = createDefaultFetchMock()
})

afterEach(() => {
  cleanup()
  for (const handle of pendingRafCallbacks.values()) {
    clearTimeout(handle)
  }
  pendingRafCallbacks.clear()
  vi.clearAllMocks()
})
