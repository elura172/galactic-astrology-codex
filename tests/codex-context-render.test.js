import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { createRoot } from 'react-dom/client'
import { createServer } from 'vite'

function createMiniDom() {
  const listenersMap = new WeakMap()

  class MiniEvent {
    constructor(type, init = {}) {
      this.type = type
      this.bubbles = init.bubbles ?? true
      this.cancelable = init.cancelable ?? true
      this.defaultPrevented = false
      this.target = null
      this.currentTarget = null
      this.clientX = init.clientX ?? 0
      this.clientY = init.clientY ?? 0
      this.button = init.button ?? 0
      this.ctrlKey = init.ctrlKey ?? false
      this.metaKey = init.metaKey ?? false
      this.deltaY = init.deltaY ?? 0
      this.pointerId = init.pointerId ?? 1
      this.pointerType = init.pointerType ?? 'mouse'
      this._stopped = false
    }
    preventDefault() { this.defaultPrevented = true }
    stopPropagation() { this._stopped = true }
    stopImmediatePropagation() { this._stopped = true }
  }

  class MiniNode {
    constructor(nodeType, nodeName) {
      this.nodeType = nodeType
      this.nodeName = nodeName
      this.childNodes = []
      this.parentNode = null
      this.ownerDocument = null
      listenersMap.set(this, new Map())
    }
    get firstChild() { return this.childNodes[0] || null }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null }
    get nextSibling() {
      if (!this.parentNode) return null
      const idx = this.parentNode.childNodes.indexOf(this)
      return idx >= 0 ? this.parentNode.childNodes[idx + 1] || null : null
    }
    get previousSibling() {
      if (!this.parentNode) return null
      const idx = this.parentNode.childNodes.indexOf(this)
      return idx > 0 ? this.parentNode.childNodes[idx - 1] || null : null
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child)
      child.parentNode = this
      child.ownerDocument = this.ownerDocument || (this.nodeType === 9 ? this : null)
      this.childNodes.push(child)
      return child
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child)
      if (child.parentNode) child.parentNode.removeChild(child)
      const idx = this.childNodes.indexOf(ref)
      child.parentNode = this
      child.ownerDocument = this.ownerDocument || (this.nodeType === 9 ? this : null)
      if (idx === -1) this.childNodes.push(child)
      else this.childNodes.splice(idx, 0, child)
      return child
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child)
      if (idx >= 0) {
        this.childNodes.splice(idx, 1)
        child.parentNode = null
      }
      return child
    }
    contains(other) {
      let cur = other
      while (cur) {
        if (cur === this) return true
        cur = cur.parentNode
      }
      return false
    }
    addEventListener(type, fn) {
      const map = listenersMap.get(this)
      if (!map.has(type)) map.set(type, new Set())
      map.get(type).add(fn)
    }
    removeEventListener(type, fn) {
      listenersMap.get(this)?.get(type)?.delete(fn)
    }
    dispatchEvent(event) {
      event.target = event.target || this
      let cur = this
      while (cur) {
        event.currentTarget = cur
        const set = listenersMap.get(cur)?.get(event.type)
        if (set) {
          for (const fn of [...set]) fn.call(cur, event)
        }
        if (event._stopped || !event.bubbles) break
        cur = cur.parentNode
      }
      return !event.defaultPrevented
    }
  }

  class MiniText extends MiniNode {
    constructor(data) {
      super(3, '#text')
      this.nodeValue = String(data)
    }
    get textContent() { return this.nodeValue }
    set textContent(v) { this.nodeValue = String(v) }
  }

  class MiniComment extends MiniNode {
    constructor(data) {
      super(8, '#comment')
      this.data = String(data)
    }
  }

  function matchesSelector(el, selector) {
    if (selector.startsWith('[')) {
      const m = selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/)
      if (!m) return false
      if (m[2] !== undefined) return el.getAttribute(m[1]) === m[2]
      return el.hasAttribute(m[1])
    }
    return el.tagName.toLowerCase() === selector.toLowerCase()
  }

  class MiniElement extends MiniNode {
    constructor(tagName, ns = 'http://www.w3.org/1999/xhtml') {
      super(1, ns === 'http://www.w3.org/1999/xhtml' ? tagName.toUpperCase() : tagName)
      this.tagName = this.nodeName
      this.namespaceURI = ns
      this.attributes = new Map()
      this.style = {}
      this.value = ''
      this.checked = false
      this.disabled = false
    }
    setAttribute(name, value) { this.attributes.set(name, String(value)) }
    setAttributeNS(_ns, name, value) { this.attributes.set(name, String(value)) }
    getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null }
    removeAttribute(name) { this.attributes.delete(name) }
    hasAttribute(name) { return this.attributes.has(name) }
    get className() { return this.getAttribute('class') || '' }
    set className(v) { this.setAttribute('class', v) }
    get textContent() { return this.childNodes.map(c => c.textContent || '').join('') }
    set textContent(v) {
      this.childNodes = []
      if (v !== '' && v != null) this.appendChild(new MiniText(v))
    }
    get children() { return this.childNodes.filter(c => c.nodeType === 1) }
    get options() { return this.querySelectorAll('option') }
    closest(selector) {
      let cur = this
      while (cur && cur.nodeType === 1) {
        if (matchesSelector(cur, selector)) return cur
        cur = cur.parentNode
      }
      return null
    }
    querySelectorAll(selector) {
      const out = []
      const walk = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType === 1) {
            if (matchesSelector(child, selector)) out.push(child)
            walk(child)
          }
        }
      }
      walk(this)
      return out
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null
    }
    focus() {}
    blur() {}
  }

  class MiniDocument extends MiniNode {
    constructor() {
      super(9, '#document')
      this.ownerDocument = this
      this.documentElement = new MiniElement('html')
      this.head = new MiniElement('head')
      this.body = new MiniElement('body')
      this.documentElement.ownerDocument = this
      this.head.ownerDocument = this
      this.body.ownerDocument = this
      this.documentElement.appendChild(this.head)
      this.documentElement.appendChild(this.body)
      this.appendChild(this.documentElement)
      this.activeElement = this.body
    }
    createElement(tag) {
      const el = new MiniElement(tag)
      el.ownerDocument = this
      return el
    }
    createElementNS(ns, tag) {
      const el = new MiniElement(tag, ns)
      el.ownerDocument = this
      return el
    }
    createTextNode(text) {
      const t = new MiniText(text)
      t.ownerDocument = this
      return t
    }
    createComment(text) {
      const c = new MiniComment(text)
      c.ownerDocument = this
      return c
    }
    getElementById(id) {
      return this.documentElement.querySelector(`[id="${id}"]`)
    }
  }

  const document = new MiniDocument()
  const window = {
    document,
    location: { search: '', href: 'http://localhost/' },
    navigator: { userAgent: 'node' },
    HTMLElement: MiniElement,
    HTMLIFrameElement: class HTMLIFrameElement extends MiniElement {},
    SVGElement: MiniElement,
    Element: MiniElement,
    Node: MiniNode,
    Event: MiniEvent,
    MouseEvent: MiniEvent,
    PointerEvent: MiniEvent,
    addEventListener: document.addEventListener.bind(document),
    removeEventListener: document.removeEventListener.bind(document),
    dispatchEvent: document.dispatchEvent.bind(document),
  }
  document.defaultView = window
  return { window, document, MiniEvent }
}

function trackComponent(id, Comp, counts) {
  if (Comp && Comp.$$typeof === Symbol.for('react.memo')) {
    const inner = Comp.type
    return React.memo(function TrackedMemo(props) {
      counts[id] = (counts[id] || 0) + 1
      return inner(props)
    })
  }
  return function TrackedComponent(props) {
    counts[id] = (counts[id] || 0) + 1
    return Comp(props)
  }
}

const EXPECTED_CODEX_KEYS = [
  'glyphs',
  'glyphByNumber',
  'lineages',
  'groups',
  'chords',
  'nodes',
  'activeTab',
  'setActiveTab',
  'perspective',
  'setPerspective',
  'switchPerspective',
  'selectedSeat',
  'setSelectedSeat',
  'selectedGlyph',
  'selectedLineage',
  'setSelectedLineage',
  'activeHighlight',
  'setActiveHighlight',
  'soundingEnabled',
  'setSoundingEnabled',
  'chamberNotes',
  'setChamberNotes',
  'skyMode',
  'setSkyMode',
  'skyTimestamp',
  'skyPlacements',
  'majorPlacements',
  'chartAngles',
  'angleConfidence',
  'houses',
  'isCalculating',
  'progressMsg',
  'ephemerisSource',
  'birthParams',
  'setBirthParams',
  'natalField',
  'readingData',
  'historicalResonances',
  'calculateSky',
  'historicalCohort',
  'activeHistoricalId',
  'activeHistoricalSubject',
  'activeTurningPointId',
  'setActiveTurningPointId',
  'activeCompareTarget',
  'setActiveCompareTarget',
  'loadHistoricalChart',
  'getShareUrl',
  'isSynthesizingAi',
  'aiEnginePreference',
  'setAiEnginePreference',
  'aiSynthesisEnabled',
  'aiSynthesisError',
  'triggerStage2Alchemy',
].sort()

let viteServer
let modules

test.before(async () => {
  const dom = createMiniDom()
  globalThis.window = dom.window
  globalThis.document = dom.document
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.SVGElement = dom.window.SVGElement
  globalThis.Element = dom.window.Element
  globalThis.Node = dom.window.Node
  globalThis.MiniEvent = dom.MiniEvent
  globalThis.IS_REACT_ACT_ENVIRONMENT = true

  viteServer = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  })

  const [
    accountCtx,
    codexCtx,
    topBarMod,
    dockMod,
    mandalaMod,
    inspectorMod,
    castingMod,
    folioMod,
  ] = await Promise.all([
    viteServer.ssrLoadModule('/src/context/AccountContext.jsx'),
    viteServer.ssrLoadModule('/src/context/CodexContext.jsx'),
    viteServer.ssrLoadModule('/src/components/navigation/TopBar.jsx'),
    viteServer.ssrLoadModule('/src/components/navigation/FloatingDock.jsx'),
    viteServer.ssrLoadModule('/src/components/mandala/RadialMandala.jsx'),
    viteServer.ssrLoadModule('/src/components/mandala/SeatInspector.jsx'),
    viteServer.ssrLoadModule('/src/components/oracle/CastingForm.jsx'),
    viteServer.ssrLoadModule('/src/components/oracle/ReadingFolio.jsx'),
  ])

  modules = {
    AccountProvider: accountCtx.AccountProvider,
    ...codexCtx,
    TopBar: topBarMod.default,
    FloatingDock: dockMod.default,
    RadialMandala: mandalaMod.default,
    MandalaSeatLayer: mandalaMod.MandalaSeatLayer,
    SeatInspector: inspectorMod.default,
    CastingForm: castingMod.default,
    ReadingFolio: folioMod.default,
  }
})

test.after(async () => {
  if (viteServer) {
    await viteServer.close()
  }
})

function installControlledEphemerisFetch() {
  let batchCount = 0
  let batchGateResolve = null
  const batchResolvers = []
  const waitForNextBatch = () => new Promise((resolve) => { batchGateResolve = resolve })

  const prevFetch = globalThis.fetch
  globalThis.fetch = (url, options) => {
    if (String(url).includes('/api/ephemeris')) {
      return new Promise((resolve) => {
        batchResolvers.push(() => {
          batchCount++
          const body = JSON.parse(options.body)
          resolve({
            ok: true,
            json: async () => ({
              placements: body.bodies.map((b, i) => ({
                ...b,
                longitude: (i * 17 + batchCount * 3) % 360,
                latitude: 0,
              })),
            }),
          })
        })
        if (batchGateResolve) {
          const fn = batchGateResolve
          batchGateResolve = null
          fn()
        }
      })
    }
    return Promise.resolve({ ok: false, status: 404, json: async () => ({ ok: false, error: 'stub' }) })
  }

  return {
    getBatchCount: () => batchCount,
    async resolveNextBatch() {
      if (!batchResolvers.length) await waitForNextBatch()
      await React.act(async () => {
        batchResolvers.shift()()
        await Promise.resolve()
        await Promise.resolve()
      })
    },
    async resolveFinalBatch() {
      if (!batchResolvers.length) await waitForNextBatch()
      await React.act(async () => {
        batchResolvers.shift()()
        await new Promise(r => setTimeout(r, 20))
      })
    },
    restore() {
      globalThis.fetch = prevFetch
    },
  }
}

test('geocentric Horizons progress batches trigger 0 re-renders in TopBar, MainContent, FloatingDock, RadialMandala, and SeatInspector', async () => {
  const {
    AccountProvider,
    CodexProvider,
    useCodexActions,
    useCodexNavigation,
    TopBar,
    FloatingDock,
    RadialMandala,
    SeatInspector,
    CastingForm,
  } = modules

  const counts = {
    TopBar: 0,
    MainContent: 0,
    FloatingDock: 0,
    RadialMandala: 0,
    SeatInspector: 0,
    CastingForm: 0,
  }

  let calculateSkyFn
  function ActionsCapture() {
    const { calculateSky } = useCodexActions()
    calculateSkyFn = calculateSky
    return null
  }

  const WTopBar = trackComponent('TopBar', TopBar, counts)
  const WFloatingDock = trackComponent('FloatingDock', FloatingDock, counts)
  const WRadialMandala = trackComponent('RadialMandala', RadialMandala, counts)
  const WSeatInspector = trackComponent('SeatInspector', SeatInspector, counts)
  const WCastingForm = trackComponent('CastingForm', CastingForm, counts)

  const MainContentHarness = React.memo(function MainContentHarness() {
    counts.MainContent++
    const { activeTab } = useCodexNavigation()
    return React.createElement(
      'main',
      null,
      activeTab === 'mandala'
        ? React.createElement(
            React.Fragment,
            null,
            React.createElement(WRadialMandala, { showChords: false }),
            React.createElement(WSeatInspector)
          )
        : null
    )
  })

  const ephemeris = installControlledEphemerisFetch()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  try {
    await React.act(async () => {
      root.render(
        React.createElement(
          AccountProvider,
          null,
          React.createElement(
            CodexProvider,
            null,
            React.createElement(ActionsCapture),
            React.createElement(WTopBar),
            React.createElement(MainContentHarness),
            React.createElement(WFloatingDock),
            React.createElement(WCastingForm)
          )
        )
      )
    })

    // Dispatch an off-anchor geocentric Horizons calculation so background Horizons refinement runs
    let calcPromise
    await React.act(async () => {
      calcPromise = calculateSkyFn({
        mode: 'birth',
        momentIso: '2000-06-15T12:00',
        ianaTimezone: 'UTC',
        coords: { latitude: 51.4769, longitude: -0.0005 },
        confidence: 'exact',
        persp: 'geocentric',
        engine: 'horizons',
      })
      await Promise.resolve()
    })

    const beforeProgress = { ...counts }
    for (let i = 0; i < 13; i++) {
      await ephemeris.resolveNextBatch()
    }
    const afterProgress = { ...counts }

    // 13 mid-flight progressMsg batches must trigger 0 re-renders in non-progress consumers
    assert.equal(afterProgress.TopBar - beforeProgress.TopBar, 0, 'TopBar should have 0 progress-driven renders')
    assert.equal(afterProgress.MainContent - beforeProgress.MainContent, 0, 'MainContent should have 0 progress-driven renders')
    assert.equal(afterProgress.FloatingDock - beforeProgress.FloatingDock, 0, 'FloatingDock should have 0 progress-driven renders')
    assert.equal(afterProgress.RadialMandala - beforeProgress.RadialMandala, 0, 'RadialMandala should have 0 progress-driven renders')
    assert.equal(afterProgress.SeatInspector - beforeProgress.SeatInspector, 0, 'SeatInspector should have 0 progress-driven renders')
    assert.equal(afterProgress.CastingForm - beforeProgress.CastingForm, 13, 'CastingForm should receive all 13 progress updates')

    await ephemeris.resolveFinalBatch()
    await calcPromise
    assert.equal(ephemeris.getBatchCount(), 14, 'All 14 geocentric Horizons batches should execute')

    const afterSettle = { ...counts }
    assert.equal(afterSettle.MainContent - beforeProgress.MainContent, 0, 'MainContent stays idle on settle')
    assert.equal(afterSettle.FloatingDock - beforeProgress.FloatingDock, 0, 'FloatingDock stays idle on settle')
    assert.equal(afterSettle.SeatInspector - beforeProgress.SeatInspector, 0, 'SeatInspector stays idle on settle')
    // Final settle updates CodexSkyContext once for placements (plus Stage-2 AI start/finish in dev mode)
    assert.ok(
      afterSettle.TopBar - afterProgress.TopBar >= 1 && afterSettle.TopBar - afterProgress.TopBar <= 3,
      `TopBar should only update on final settle (got ${afterSettle.TopBar - afterProgress.TopBar})`
    )
    assert.ok(
      afterSettle.RadialMandala - afterProgress.RadialMandala >= 1 && afterSettle.RadialMandala - afterProgress.RadialMandala <= 3,
      `RadialMandala should only update on final settle (got ${afterSettle.RadialMandala - afterProgress.RadialMandala})`
    )
  } finally {
    await React.act(async () => { root.unmount() })
    container.parentNode?.removeChild(container)
    ephemeris.restore()
  }
})

test('10 sequential setActiveHighlight updates trigger 0 re-renders in TopBar, FloatingDock, and CastingForm', async () => {
  const {
    AccountProvider,
    CodexProvider,
    useCodexActions,
    TopBar,
    FloatingDock,
    CastingForm,
    ReadingFolio,
  } = modules

  const counts = { TopBar: 0, FloatingDock: 0, CastingForm: 0, ReadingFolio: 0 }
  const WTopBar = trackComponent('TopBar', TopBar, counts)
  const WFloatingDock = trackComponent('FloatingDock', FloatingDock, counts)
  const WCastingForm = trackComponent('CastingForm', CastingForm, counts)
  const WReadingFolio = trackComponent('ReadingFolio', ReadingFolio, counts)

  let setHighlightFn
  function HighlightController() {
    const { setActiveHighlight } = useCodexActions()
    setHighlightFn = setActiveHighlight
    return null
  }

  const ephemeris = installControlledEphemerisFetch()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  try {
    await React.act(async () => {
      root.render(
        React.createElement(
          AccountProvider,
          null,
          React.createElement(
            CodexProvider,
            null,
            React.createElement(HighlightController),
            React.createElement(WTopBar),
            React.createElement(WFloatingDock),
            React.createElement(WCastingForm),
            React.createElement(WReadingFolio)
          )
        )
      )
    })

    const before = { ...counts }
    for (let i = 1; i <= 10; i++) {
      await React.act(async () => {
        setHighlightFn({ type: 'seat', id: i })
      })
    }
    const after = { ...counts }

    assert.equal(after.TopBar - before.TopBar, 0, 'TopBar must not re-render on activeHighlight updates')
    assert.equal(after.FloatingDock - before.FloatingDock, 0, 'FloatingDock must not re-render on activeHighlight updates')
    assert.equal(after.CastingForm - before.CastingForm, 0, 'CastingForm must not re-render on activeHighlight updates')
    assert.equal(after.ReadingFolio - before.ReadingFolio, 10, 'ReadingFolio should receive all 10 highlight updates')
  } finally {
    await React.act(async () => { root.unmount() })
    container.parentNode?.removeChild(container)
    ephemeris.restore()
  }
})

test('20 pointer move events and seat hover transitions in RadialMandala trigger 0 re-renders in MandalaSeatLayer', async () => {
  const { CodexProvider, RadialMandala, MandalaSeatLayer } = modules

  let seatLayerRenders = 0
  const origSeatLayerType = MandalaSeatLayer.type
  MandalaSeatLayer.type = function SpySeatLayer(props) {
    seatLayerRenders++
    return origSeatLayerType(props)
  }

  const ephemeris = installControlledEphemerisFetch()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  try {
    await React.act(async () => {
      root.render(
        React.createElement(
          CodexProvider,
          null,
          React.createElement(RadialMandala, { showChords: false })
        )
      )
    })

    const wrapperDiv = container.firstChild
    const svg = container.querySelector('[role="img"]')
    assert.ok(wrapperDiv && svg, 'RadialMandala should render wrapper and SVG')

    const seatLayerBeforePan = seatLayerRenders

    await React.act(async () => {
      wrapperDiv.dispatchEvent(new globalThis.MiniEvent('pointerdown', { clientX: 100, clientY: 100, button: 0 }))
    })

    for (let i = 1; i <= 20; i++) {
      await React.act(async () => {
        wrapperDiv.dispatchEvent(new globalThis.MiniEvent('pointermove', { clientX: 100 + i * 5, clientY: 100 + i * 3 }))
      })
    }

    await React.act(async () => {
      wrapperDiv.dispatchEvent(new globalThis.MiniEvent('pointerup', { clientX: 200, clientY: 160 }))
    })

    assert.equal(svg.style.transform, 'translate(100px, 60px) scale(1)', 'Pan transform should update smoothly')
    assert.equal(seatLayerRenders - seatLayerBeforePan, 0, 'MandalaSeatLayer must record 0 re-renders during 20 pointer moves')

    // Also verify seat hover does not re-render MandalaSeatLayer
    const seatGroup = container.querySelector('[data-seat="2"]')
    assert.ok(seatGroup, 'Seat 2 group should exist in SVG')
    await React.act(async () => {
      seatGroup.dispatchEvent(new globalThis.MiniEvent('mouseover', { bubbles: true }))
    })
    assert.equal(seatLayerRenders - seatLayerBeforePan, 0, 'MandalaSeatLayer must record 0 re-renders on seat hover')
  } finally {
    MandalaSeatLayer.type = origSeatLayerType
    await React.act(async () => { root.unmount() })
    container.parentNode?.removeChild(container)
    ephemeris.restore()
  }
})

test('SeatInspector memoizes seamCounterpart and chordDestinations when selectedGlyph is unchanged', async () => {
  const { CodexProvider, useCodexActions, SeatInspector } = modules

  let actionsRef
  function ActionsCapture() {
    actionsRef = useCodexActions()
    return null
  }

  const counts = { SeatInspector: 0 }
  const WSeatInspector = trackComponent('SeatInspector', SeatInspector, counts)

  const ephemeris = installControlledEphemerisFetch()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  try {
    await React.act(async () => {
      root.render(
        React.createElement(
          CodexProvider,
          null,
          React.createElement(ActionsCapture),
          React.createElement(WSeatInspector)
        )
      )
    })

    // Spy on glyphs.find (used by seamCounterpart) and glyphs.map (used by chordDestinations)
    const glyphs = actionsRef.glyphs
    let findCalls = 0
    let mapCalls = 0
    const origFind = Array.prototype.find
    const origMap = Array.prototype.map
    glyphs.find = function (...args) {
      findCalls++
      return origFind.apply(this, args)
    }
    glyphs.map = function (...args) {
      mapCalls++
      return origMap.apply(this, args)
    }

    try {
      // Unrelated context updates (progress + highlight) must not re-render SeatInspector at all
      const rendersBefore = counts.SeatInspector
      await React.act(async () => {
        actionsRef.calculateSky({
          mode: 'birth',
          momentIso: '2000-06-15T12:00',
          ianaTimezone: 'UTC',
          coords: { latitude: 51.4769, longitude: -0.0005 },
          confidence: 'exact',
          persp: 'geocentric',
          engine: 'horizons',
        })
        await Promise.resolve()
      })
      await ephemeris.resolveNextBatch()
      await React.act(async () => {
        actionsRef.setActiveHighlight({ type: 'seat', id: 5 })
      })
      assert.equal(counts.SeatInspector - rendersBefore, 0, 'SeatInspector should not re-render on progress or highlight updates')
      assert.equal(findCalls, 0)
      assert.equal(mapCalls, 0)

      // Even when SeatInspector DOES re-render (soundingEnabled toggles) while selectedGlyph stays unchanged,
      // seamCounterpart and chordDestinations must not re-execute.
      await React.act(async () => {
        actionsRef.setSoundingEnabled(true)
      })
      await React.act(async () => {
        actionsRef.setSoundingEnabled(false)
      })
      assert.equal(counts.SeatInspector - rendersBefore, 2, 'SeatInspector should re-render when soundingEnabled changes')
      assert.equal(findCalls, 0, 'seamCounterpart must not re-execute when selectedGlyph is unchanged')
      assert.equal(mapCalls, 0, 'chordDestinations must not re-execute when selectedGlyph is unchanged')
    } finally {
      delete glyphs.find
      delete glyphs.map
    }
  } finally {
    await React.act(async () => { root.unmount() })
    container.parentNode?.removeChild(container)
    ephemeris.restore()
  }
})

test('useCodex() returns all 54 expected properties and calculateSky/loadHistoricalChart/switchPerspective keep stable references across calls', async () => {
  const { CodexProvider, useCodex } = modules

  const snapshots = []
  function CodexInspector() {
    const ctx = useCodex()
    snapshots.push(ctx)
    return null
  }

  const ephemeris = installControlledEphemerisFetch()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  try {
    await React.act(async () => {
      root.render(
        React.createElement(
          CodexProvider,
          null,
          React.createElement(CodexInspector)
        )
      )
    })

    const initial = snapshots[snapshots.length - 1]
    assert.deepEqual(Object.keys(initial).sort(), EXPECTED_CODEX_KEYS)
    assert.equal(Object.keys(initial).length, 54)

    const initialCalcSky = initial.calculateSky
    const initialLoadHistorical = initial.loadHistoricalChart
    const initialSwitchPerspective = initial.switchPerspective

    // Trigger another calculateSky call (which aborts previous AbortController via useRef) and toggle perspective
    await React.act(async () => {
      initial.setPerspective('heliocentric')
      initial.calculateSky({ mode: 'birth', engine: 'instant', persp: 'heliocentric' })
    })

    const after = snapshots[snapshots.length - 1]
    assert.equal(after.calculateSky, initialCalcSky, 'calculateSky must keep a stable function reference across calls')
    assert.equal(after.loadHistoricalChart, initialLoadHistorical, 'loadHistoricalChart must keep a stable function reference across perspective changes')
    assert.equal(after.switchPerspective, initialSwitchPerspective, 'switchPerspective must keep a stable function reference across perspective changes')
  } finally {
    await React.act(async () => { root.unmount() })
    container.parentNode?.removeChild(container)
    ephemeris.restore()
  }
})
