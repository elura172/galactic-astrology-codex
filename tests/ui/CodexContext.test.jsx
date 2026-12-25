import React from 'react'
import { render, screen, act, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

const fetchEphemerisMock = vi.fn()

vi.mock('../../src/sky.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchEphemerisInBatches: (...args) => fetchEphemerisMock(...args),
  }
})

import { CodexProvider, useCodex } from '../../src/context/CodexContext.jsx'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function ContextHarness({ onContext }) {
  const ctx = useCodex()
  onContext(ctx)
  return (
    <div>
      <span data-testid="glyph-count">{ctx.glyphs.length}</span>
      <span data-testid="lineage-count">{ctx.lineages.length}</span>
      <span data-testid="calculating">{String(ctx.isCalculating)}</span>
      <span data-testid="progress">{ctx.progressMsg}</span>
      <span data-testid="source">{ctx.ephemerisSource}</span>
    </div>
  )
}

describe('CodexContext', () => {
  beforeEach(() => {
    fetchEphemerisMock.mockReset()
  })

  it('parses 108 glyphs and star lineages from ?raw markdown imports', async () => {
    fetchEphemerisMock.mockResolvedValue({ placements: [] })
    let latestCtx = null

    render(
      <CodexProvider>
        <ContextHarness onContext={(ctx) => { latestCtx = ctx }} />
      </CodexProvider>
    )

    expect(screen.getByTestId('glyph-count')).toHaveTextContent('108')
    expect(Number(screen.getByTestId('lineage-count').textContent)).toBeGreaterThan(0)
    await waitFor(() => {
      expect(screen.getByTestId('calculating')).toHaveTextContent('false')
    })
    expect(latestCtx.glyphByNumber.get(1)?.name).toBeTruthy()
  })

  it('keeps isCalculating true when an older calculateSky request aborts while a newer request is pending', async () => {
    const req1 = deferred()
    const req2 = deferred()
    let callIndex = 0

    fetchEphemerisMock.mockImplementation(({ signal }) => {
      const idx = callIndex++
      const target = idx === 0 ? req1 : req2
      if (signal) {
        signal.addEventListener('abort', () => {
          target.reject(new DOMException('The ephemeris calculation was cancelled.', 'AbortError'))
        })
      }
      return target.promise
    })

    let latestCtx = null
    render(
      <CodexProvider>
        <ContextHarness onContext={(ctx) => { latestCtx = ctx }} />
      </CodexProvider>
    )

    // Initial mount uses instant-first J2000 anchor; fire an off-anchor horizons request (req1)
    let firstCallPromise
    await act(async () => {
      firstCallPromise = latestCtx.calculateSky({
        mode: 'birth',
        momentIso: '1990-05-20T00:56',
        ianaTimezone: 'America/Toronto',
        coords: { latitude: 43.6479, longitude: -79.4001 },
        confidence: 'exact',
        persp: 'geocentric',
        engine: 'horizons',
      })
      await Promise.resolve()
    })

    // First Horizons request (req1) is in flight
    expect(fetchEphemerisMock).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('calculating')).toHaveTextContent('true')

    // Fire a newer calculateSky request (req2) which aborts req1
    let secondCallPromise
    await act(async () => {
      secondCallPromise = latestCtx.calculateSky({
        mode: 'birth',
        momentIso: '1994-09-12T20:34',
        ianaTimezone: 'America/Toronto',
        coords: { latitude: 45.5017, longitude: -73.5673 },
        confidence: 'exact',
        persp: 'geocentric',
        engine: 'horizons',
      })
      // Allow req1's AbortError rejection and catch handler to flush
      await firstCallPromise
      await Promise.resolve()
    })

    expect(fetchEphemerisMock).toHaveBeenCalledTimes(2)
    // Regression check: aborted req1 must NOT clear isCalculating while req2 is still pending
    expect(screen.getByTestId('calculating')).toHaveTextContent('true')

    // Resolve req2 and verify loading finishes cleanly
    await act(async () => {
      req2.resolve({ placements: [] })
      await secondCallPromise
    })

    expect(screen.getByTestId('calculating')).toHaveTextContent('false')
  })
})
