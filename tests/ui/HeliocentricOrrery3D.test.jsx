import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import codexMarkdown from '../../codex_of_celestial_glyphs.md?raw'
import { parseCodex } from '../../src/codex.js'
import { computeInstantSky } from '../../src/instant-ephemeris.js'
import {
  buildHeliocentricSceneData,
  CAMERA_PRESETS,
  project3D,
} from '../../src/heliocentric-3d.js'

const useCodexMock = vi.fn()

vi.mock('../../src/context/CodexContext', () => ({
  useCodex: () => useCodexMock(),
}))

import HeliocentricOrrery3D from '../../src/components/orrery/HeliocentricOrrery3D.jsx'

const parsedGlyphs = parseCodex(codexMarkdown)
const INITIAL_ISO = '1994-09-13T00:34:00.000Z'

function findUnoccludedCanonicalGateScreenPos() {
  const sky = computeInstantSky({
    glyphs: parsedGlyphs,
    instant: INITIAL_ISO,
    perspective: 'heliocentric',
  })
  const sceneData = buildHeliocentricSceneData({
    glyphs: parsedGlyphs,
    glyphPlacements: sky.glyphPlacements,
    majorPlacements: sky.majorPlacements,
    instantIso: INITIAL_ISO,
  })
  const camera = {
    yaw: CAMERA_PRESETS.isometric.yaw,
    pitch: CAMERA_PRESETS.isometric.pitch,
    zoom: 1.04,
    fov: 50,
    distance: 520,
    width: 900,
    height: 650,
  }

  // Pick a visible canonical gate that is well separated from Sun & planets
  const sunPos = project3D(sceneData.sun, camera)
  const planetPositions = sceneData.planets.map((p) => project3D(p, camera)).filter((p) => p.visible)

  for (const gate of sceneData.canonicalGates) {
    const gp = project3D(gate, camera)
    if (!gp.visible) continue
    const nearSun = Math.hypot(gp.sx - sunPos.sx, gp.sy - sunPos.sy) < 40
    const nearPlanet = planetPositions.some((pp) => Math.hypot(gp.sx - pp.sx, gp.sy - pp.sy) < 35)
    if (!nearSun && !nearPlanet) {
      return { gate, sx: gp.sx, sy: gp.sy }
    }
  }
  const fallback = sceneData.canonicalGates[0]
  const fp = project3D(fallback, camera)
  return { gate: fallback, sx: fp.sx, sy: fp.sy }
}

describe('HeliocentricOrrery3D', () => {
  beforeEach(() => {
    useCodexMock.mockReset()
    useCodexMock.mockReturnValue({
      glyphs: parsedGlyphs,
      skyTimestamp: INITIAL_ISO,
      skyPlacements: new Map(),
      majorPlacements: [],
      perspective: 'heliocentric',
      setPerspective: vi.fn(),
      setSelectedSeat: vi.fn(),
      setActiveTab: vi.fn(),
      calculateSky: vi.fn(),
      birthParams: {
        name: 'Montreal Horizon · 1994',
        moment: '1994-09-12T20:34',
        city: 'Montreal, Quebec, Canada',
        latitude: 45.5017,
        longitude: -73.5673,
        timezone: 'America/Toronto',
      },
      setBirthParams: vi.fn(),
      isCalculating: false,
      ephemerisSource: 'Codex Instant Keplerian + JPL Epoch Anchors',
    })
  })

  function mountAndSwitchToDualWheel() {
    const view = render(<HeliocentricOrrery3D />)
    const canvas = view.container.querySelector('canvas')
    expect(canvas).toBeTruthy()
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 900,
      height: 650,
      right: 900,
      bottom: 650,
      x: 0,
      y: 0,
      toJSON: () => {},
    })

    // Cycle wheelAnchorMode: 'decagonal' -> 'canonical' -> 'both' (Dual Wheel)
    const wheelBtn = screen.getByRole('button', { name: /Wheel:/i })
    fireEvent.click(wheelBtn)
    fireEvent.click(wheelBtn)
    expect(wheelBtn).toHaveTextContent(/Dual Wheel/i)

    const viewport = canvas.parentElement
    return { canvas, viewport }
  }

  it('picks a canonical gate on touch tap (changedTouches) when wheelAnchorMode is both', () => {
    const { viewport } = mountAndSwitchToDualWheel()
    const { gate, sx, sy } = findUnoccludedCanonicalGateScreenPos()

    fireEvent.touchStart(viewport, {
      touches: [{ clientX: sx, clientY: sy }],
    })
    fireEvent.touchEnd(viewport, {
      changedTouches: [{ clientX: sx, clientY: sy }],
    })

    // Inspector should display the picked canonical gate
    expect(screen.getAllByText(new RegExp(gate.gate, 'i')).length).toBeGreaterThan(0)
    expect(screen.getByText(/Canonical Gate/i)).toBeInTheDocument()
  })

  it('picks a canonical gate on mouse pointer-up when wheelAnchorMode is both', () => {
    const { viewport } = mountAndSwitchToDualWheel()
    const { gate, sx, sy } = findUnoccludedCanonicalGateScreenPos()

    fireEvent.mouseDown(viewport, { clientX: sx, clientY: sy })
    fireEvent.mouseUp(viewport, { clientX: sx, clientY: sy })

    expect(screen.getAllByText(new RegExp(gate.gate, 'i')).length).toBeGreaterThan(0)
    expect(screen.getByText(/Canonical Gate/i)).toBeInTheDocument()
  })
})
