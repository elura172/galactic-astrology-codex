import React from 'react'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const useCodexMock = vi.fn()

vi.mock('../../src/context/CodexContext', () => ({
  useCodex: () => useCodexMock(),
}))

import VendingKiosk from '../../src/components/vending/VendingKiosk.jsx'

function buildMockCodexState(overrides = {}) {
  return {
    readingData: {
      isHelio: false,
      populatedCourts: [],
      silentCourts: [],
      angles: [],
      populatedNodes: [],
      gatesOcc: [],
      silentGates: [],
      walk: [],
      braid: [],
      evidence: [],
      sentence: 'Test deterministic sentence.',
      deepSynthesis: {
        stage: 1,
        richFinalSentence: 'Test deterministic sentence.',
      },
    },
    majorPlacements: [],
    skyPlacements: new Map(),
    chartAngles: null,
    angleConfidence: 'exact',
    birthParams: {
      name: 'WANDERER #0172',
      moment: '1990-05-20T00:56',
      confidence: 'exact',
      city: 'Toronto, Ontario, Canada',
      latitude: 43.6479,
      longitude: -79.4001,
      timezone: 'America/Toronto',
    },
    setBirthParams: vi.fn(),
    skyTimestamp: '1990-05-20T04:56:00.000Z',
    skyMode: 'birth',
    setSkyMode: vi.fn(),
    perspective: 'geocentric',
    setPerspective: vi.fn(),
    ephemerisSource: 'NASA/JPL Horizons Ephemeris',
    isCalculating: false,
    calculateSky: vi.fn().mockResolvedValue(undefined),
    setSelectedSeat: vi.fn(),
    setActiveTab: vi.fn(),
    isSynthesizingAi: false,
    aiEnginePreference: 'auto',
    setAiEnginePreference: vi.fn(),
    aiSynthesisEnabled: true,
    aiSynthesisError: null,
    triggerStage2Alchemy: vi.fn(),
    ...overrides,
  }
}

describe('VendingKiosk', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useCodexMock.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not trigger receipt feed early at 650ms if AI synthesis becomes active before the timer fires', async () => {
    const state = buildMockCodexState({ isSynthesizingAi: false, aiSynthesisEnabled: true })
    useCodexMock.mockImplementation(() => state)

    const { rerender } = render(<VendingKiosk />)

    // Dispense while isSynthesizingAi is initially false (schedules the 650ms safety timer)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Dispense Natal Receipt/i }))
    })

    expect(screen.getByText(/Phase 1: Sounding 108 Seats & Alchemy/i)).toBeInTheDocument()

    // Stage-2 AI synthesis starts at 200ms (before the 650ms safety timer fires)
    await act(async () => {
      vi.advanceTimersByTime(200)
    })
    state.isSynthesizingAi = true
    rerender(<VendingKiosk />)

    // Advance past 650ms total: timer must read live ref (isSynthesizingAi === true) and NOT feed early
    await act(async () => {
      vi.advanceTimersByTime(500)
    })

    expect(screen.queryByText(/Phase 2: Feeding Thermal Paper/i)).not.toBeInTheDocument()
    expect(screen.getByText(/Phase 1: Sounding 108 Seats & Alchemy/i)).toBeInTheDocument()

    // Once AI synthesis finishes, the effect triggers Phase 2 receipt printing
    state.isSynthesizingAi = false
    rerender(<VendingKiosk />)

    expect(screen.getByText(/Phase 2: Feeding Thermal Paper/i)).toBeInTheDocument()
  })

  it('skips triggerStage2Alchemy on engine controls when aiSynthesisEnabled is false', () => {
    const triggerStage2Alchemy = vi.fn()
    const setAiEnginePreference = vi.fn()
    const state = buildMockCodexState({
      aiSynthesisEnabled: false,
      isSynthesizingAi: false,
      triggerStage2Alchemy,
      setAiEnginePreference,
    })
    useCodexMock.mockImplementation(() => state)

    render(<VendingKiosk />)

    // Changing the engine selector should update preference without calling triggerStage2Alchemy
    const engineSelect = screen.getByDisplayValue(/Auto · Gemini 3 Flash/i)
    fireEvent.change(engineSelect, { target: { value: 'openrouter' } })
    expect(setAiEnginePreference).toHaveBeenCalledWith('openrouter')
    expect(triggerStage2Alchemy).not.toHaveBeenCalled()

    // Clicking the disabled AI synthesis button should also skip triggerStage2Alchemy when disabled
    const reimproviseBtn = screen.getByRole('button', { name: /AI synthesis off/i })
    expect(reimproviseBtn).toBeDisabled()
    fireEvent.click(reimproviseBtn)
    expect(triggerStage2Alchemy).not.toHaveBeenCalled()
  })
})
