import React, { useState } from 'react'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const searchCitiesMock = vi.fn()
const searchOfflineCitiesMock = vi.fn()
const useCodexMock = vi.fn()

vi.mock('../../src/cities', () => ({
  searchCities: (...args) => searchCitiesMock(...args),
  searchOfflineCities: (...args) => searchOfflineCitiesMock(...args),
}))

vi.mock('../../src/context/CodexContext', () => ({
  useCodex: () => useCodexMock(),
}))

import CastingForm from '../../src/components/oracle/CastingForm.jsx'

function createDefaultBirthParams(overrides = {}) {
  return {
    name: 'WANDERER #0172',
    moment: '1990-05-20T00:56',
    confidence: 'exact',
    city: 'Toronto, Ontario, Canada',
    latitude: 43.6479,
    longitude: -79.4001,
    timezone: 'America/Toronto',
    placeResolved: {
      name: 'Toronto',
      displayName: 'Toronto, Ontario, Canada',
      latitude: 43.6479,
      longitude: -79.4001,
      timezone: 'America/Toronto',
    },
    ...overrides,
  }
}

function StatefulCastingForm({ initialBirthParams, calculateSky }) {
  const [skyMode, setSkyMode] = useState('birth')
  const [perspective, setPerspective] = useState('geocentric')
  const [birthParams, setBirthParams] = useState(() => createDefaultBirthParams(initialBirthParams))

  useCodexMock.mockReturnValue({
    skyMode,
    setSkyMode,
    birthParams,
    setBirthParams,
    isCalculating: false,
    progressMsg: '',
    calculateSky,
    perspective,
    setPerspective,
  })

  return <CastingForm />
}

describe('CastingForm', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    searchCitiesMock.mockReset()
    searchOfflineCitiesMock.mockReset()
    useCodexMock.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('debounces city search by 220ms and renders autocomplete suggestions', async () => {
    const calculateSky = vi.fn()
    searchCitiesMock.mockResolvedValue([
      {
        name: 'Kyoto',
        displayName: 'Kyoto, Kyoto, Japan',
        latitude: 35.0116,
        longitude: 135.7681,
        timezone: 'Asia/Tokyo',
      },
    ])

    render(<StatefulCastingForm calculateSky={calculateSky} />)

    const cityInput = screen.getByRole('combobox', { name: /Birthplace \/ City/i })
    fireEvent.change(cityInput, { target: { value: 'Ky' } })

    // Not called before debounce window
    expect(searchCitiesMock).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(220)
      await Promise.resolve()
    })

    expect(searchCitiesMock).toHaveBeenCalledWith('Ky', { limit: 6 })
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Kyoto, Kyoto, Japan/i })).toBeInTheDocument()
  })

  it('falls back to offline cities when online city search fails', async () => {
    const calculateSky = vi.fn()
    searchCitiesMock.mockRejectedValue(new Error('Network offline'))
    searchOfflineCitiesMock.mockReturnValue([
      {
        name: 'Montreal',
        displayName: 'Montreal, Quebec, Canada',
        latitude: 45.5017,
        longitude: -73.5673,
        timezone: 'America/Toronto',
      },
    ])

    render(<StatefulCastingForm calculateSky={calculateSky} />)

    const cityInput = screen.getByRole('combobox', { name: /Birthplace \/ City/i })
    fireEvent.change(cityInput, { target: { value: 'Mont' } })

    await act(async () => {
      vi.advanceTimersByTime(220)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(searchCitiesMock).toHaveBeenCalledWith('Mont', { limit: 6 })
    expect(searchOfflineCitiesMock).toHaveBeenCalledWith('Mont', { limit: 6 })
    expect(screen.getByRole('option', { name: /Montreal, Quebec, Canada/i })).toBeInTheDocument()
  })

  it('supports keyboard navigation and Enter selection in the city dropdown', async () => {
    const calculateSky = vi.fn()
    searchCitiesMock.mockResolvedValue([
      {
        name: 'Paris',
        displayName: 'Paris, France',
        latitude: 48.8566,
        longitude: 2.3522,
        timezone: 'Europe/Paris',
      },
      {
        name: 'Paramaribo',
        displayName: 'Paramaribo, Suriname',
        latitude: 5.852,
        longitude: -55.2038,
        timezone: 'America/Paramaribo',
      },
    ])

    render(<StatefulCastingForm calculateSky={calculateSky} />)

    const cityInput = screen.getByRole('combobox', { name: /Birthplace \/ City/i })
    fireEvent.change(cityInput, { target: { value: 'Par' } })

    await act(async () => {
      vi.advanceTimersByTime(220)
      await Promise.resolve()
    })

    // First option is active by default; ArrowDown moves to second option
    fireEvent.keyDown(cityInput, { key: 'ArrowDown' })
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options[1]).toHaveAttribute('aria-selected', 'true')

    // Enter selects Paramaribo and closes listbox
    fireEvent.keyDown(cityInput, { key: 'Enter' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(cityInput).toHaveValue('Paramaribo, Suriname')

    // Submit and verify resolved coordinates/timezone were applied
    fireEvent.click(screen.getByRole('button', { name: /Calculate Birth Chart/i }))
    expect(calculateSky).toHaveBeenCalledWith(
      expect.objectContaining({
        ianaTimezone: 'America/Paramaribo',
        coords: { latitude: 5.852, longitude: -55.2038 },
      })
    )
  })

  it('defaults local time to 12:00 and submits noon convention when birth time is unknown', () => {
    const calculateSky = vi.fn()
    render(<StatefulCastingForm calculateSky={calculateSky} />)

    const confidenceSelect = screen.getByLabelText(/Time Confidence/i)
    const timeInput = screen.getByLabelText(/Local Time/i)

    expect(timeInput).not.toBeDisabled()
    expect(timeInput).toHaveValue('00:56')

    fireEvent.change(confidenceSelect, { target: { value: 'unknown' } })

    expect(timeInput).toBeDisabled()
    expect(timeInput).toHaveValue('12:00')

    fireEvent.click(screen.getByRole('button', { name: /Calculate Birth Chart/i }))

    expect(calculateSky).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'birth',
        momentIso: '1990-05-20T12:00:00',
        confidence: 'unknown',
      })
    )
  })
})
