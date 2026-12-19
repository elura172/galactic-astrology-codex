import React, { StrictMode } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import codexMarkdown from '../../codex_of_celestial_glyphs.md?raw'
import { GROUPS, parseCodex } from '../../src/codex.js'
import { DECAGONAL_NODES } from '../../src/chart.js'

const useCodexMock = vi.fn()

vi.mock('../../src/context/CodexContext', () => ({
  useCodex: () => useCodexMock(),
}))

import RadialMandala from '../../src/components/mandala/RadialMandala.jsx'

const parsedGlyphs = parseCodex(codexMarkdown)

describe('RadialMandala', () => {
  beforeEach(() => {
    useCodexMock.mockReset()
    useCodexMock.mockReturnValue({
      glyphs: parsedGlyphs,
      selectedSeat: 1,
      setSelectedSeat: vi.fn(),
      selectedGlyph: parsedGlyphs[0],
      groups: GROUPS,
      nodes: DECAGONAL_NODES,
      perspective: 'geocentric',
      majorPlacements: [],
      chartAngles: null,
      houses: null,
      activeHighlight: null,
      soundingEnabled: false,
      setSoundingEnabled: vi.fn(),
    })
  })

  it('updates zoom and clamps pan cleanly as sibling updates under React.StrictMode', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <StrictMode>
        <RadialMandala />
      </StrictMode>
    )

    const svg = screen.getByRole('img', { name: /108-seat Galactic Astrology Mandala/i })
    const viewport = svg.parentElement

    // Zoom in twice (1 -> 1.25 -> 1.5), max pan limit = 220 * 1.5 = 330
    const zoomInBtn = screen.getByRole('button', { name: /Zoom in/i })
    const zoomOutBtn = screen.getByRole('button', { name: /Zoom out/i })

    fireEvent.click(zoomInBtn)
    fireEvent.click(zoomInBtn)
    expect(screen.getByText('150%')).toBeInTheDocument()

    // Drag pan beyond the 100% limit (220px) up to the 150% limit (330px)
    fireEvent.pointerDown(viewport, { button: 0, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(viewport, { clientX: 500, clientY: -500 })
    fireEvent.pointerUp(viewport)

    expect(svg.style.transform).toBe('translate(330px, -330px) scale(1.5)')

    // Zoom out twice back to 100%: pan must clamp to +/-220px
    fireEvent.click(zoomOutBtn)
    fireEvent.click(zoomOutBtn)
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(svg.style.transform).toBe('translate(220px, -220px) scale(1)')

    // Ctrl+Wheel zoom in and back out
    fireEvent.wheel(viewport, { ctrlKey: true, deltaY: -120 })
    expect(screen.getByText('114%')).toBeInTheDocument()

    fireEvent.wheel(viewport, { ctrlKey: true, deltaY: 120 })
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(svg.style.transform).toBe('translate(220px, -220px) scale(1)')

    // Ensure React StrictMode emitted zero warnings/errors about impure state updaters
    expect(errorSpy).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })
})
