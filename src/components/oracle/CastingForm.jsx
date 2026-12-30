import React, { useState, useEffect, useRef } from 'react'
import { useCodex } from '../../context/CodexContext'
import { searchCities, searchOfflineCities } from '../../cities'
import { Calendar, Clock, MapPin, Sparkles, Loader2, CheckCircle2, Orbit, X } from 'lucide-react'

export default function CastingForm({ embedded = false }) {
  const {
    skyMode,
    setSkyMode,
    birthParams,
    setBirthParams,
    isCalculating,
    progressMsg,
    inputError,
    calculateSky,
    perspective,
    switchPerspective,
  } = useCodex()

  const [cityQuery, setCityQuery] = useState(birthParams.city || '')
  const [citySuggestions, setCitySuggestions] = useState([])
  const [isSearchingCities, setIsSearchingCities] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const dropdownRef = useRef(null)
  const isUserEditingCityRef = useRef(false)

  // Local moment state
  const [momentDate, setMomentDate] = useState(() => {
    return (birthParams.moment || new Date().toISOString()).slice(0, 10)
  })
  const [momentTime, setMomentTime] = useState(() => {
    return (birthParams.moment || new Date().toISOString()).slice(11, 16) || '12:00'
  })

  useEffect(() => {
    if (!birthParams.moment) return
    setMomentDate(birthParams.moment.slice(0, 10))
    setMomentTime(birthParams.moment.slice(11, 16) || '12:00')
  }, [birthParams.moment])

  useEffect(() => {
    if (!isUserEditingCityRef.current && birthParams.city && birthParams.city !== cityQuery) {
      setCityQuery(birthParams.city)
    }
  }, [birthParams.city])

  // City autocomplete debounced — only opens when user is actively typing
  useEffect(() => {
    if (!isUserEditingCityRef.current) {
      return
    }
    const trimmed = cityQuery.trim()
    if (trimmed.length < 2) {
      setCitySuggestions([])
      setDropdownOpen(false)
      setActiveIndex(-1)
      return
    }

    let cancelled = false
    const timer = setTimeout(async () => {
      setIsSearchingCities(true)
      try {
        const results = await searchCities(trimmed, { limit: 6 })
        if (cancelled) return
        const list = results || []
        setCitySuggestions(list)
        setDropdownOpen(true)
        setActiveIndex(list.length > 0 ? 0 : -1)
      } catch {
        if (cancelled) return
        const fallback = searchOfflineCities(trimmed, { limit: 6 })
        setCitySuggestions(fallback)
        setDropdownOpen(true)
        setActiveIndex(fallback.length > 0 ? 0 : -1)
      } finally {
        if (!cancelled) setIsSearchingCities(false)
      }
    }, 220)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [cityQuery])

  // Handle outside click to close dropdown
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
        isUserEditingCityRef.current = false
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const handleSelectCity = (city) => {
    isUserEditingCityRef.current = false
    const label = city.displayName || city.name
    setCityQuery(label)
    setBirthParams(prev => ({
      ...prev,
      city: label,
      latitude: city.latitude,
      longitude: city.longitude,
      timezone: city.timezone,
      placeResolved: city,
    }))
    setCitySuggestions([])
    setDropdownOpen(false)
    setActiveIndex(-1)
  }

  const handleCityKeyDown = (e) => {
    if (!dropdownOpen) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(prev => (citySuggestions.length ? (prev + 1) % citySuggestions.length : -1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(prev => (citySuggestions.length ? (prev - 1 + citySuggestions.length) % citySuggestions.length : -1))
    } else if (e.key === 'Enter' && activeIndex >= 0 && citySuggestions[activeIndex]) {
      e.preventDefault()
      handleSelectCity(citySuggestions[activeIndex])
    } else if (e.key === 'Escape') {
      setDropdownOpen(false)
      isUserEditingCityRef.current = false
    }
  }

  const handleCast = (e) => {
    e.preventDefault()

    if (skyMode === 'live') {
      calculateSky({
        mode: 'live',
        momentIso: new Date().toISOString(),
        persp: perspective,
      })
    } else {
      const submittedTime = birthParams.confidence === 'unknown' ? '12:00' : (momentTime || '12:00')
      const dateTimeStr = `${momentDate}T${submittedTime}:00`
      setMomentTime(submittedTime)
      setBirthParams(prev => ({ ...prev, moment: `${momentDate}T${submittedTime}`, confidence: prev.confidence }))
      calculateSky({
        mode: 'birth',
        momentIso: dateTimeStr,
        ianaTimezone: birthParams.timezone || null,
        coords:
          birthParams.latitude !== '' && birthParams.longitude !== ''
            ? { latitude: Number(birthParams.latitude), longitude: Number(birthParams.longitude) }
            : null,
        confidence: birthParams.confidence,
        persp: perspective,
      })
    }
  }

  const setNow = () => {
    const now = new Date()
    const yyyy = now.getFullYear()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    setMomentDate(`${yyyy}-${mm}-${dd}`)
    setMomentTime(now.toTimeString().slice(0, 5))
  }

  const isUnknownTime = birthParams.confidence === 'unknown'
  const activeOptionId =
    dropdownOpen && activeIndex >= 0 && activeIndex < citySuggestions.length
      ? `casting-city-option-${activeIndex}`
      : undefined

  return (
    <form
      id={embedded ? undefined : 'casting-form-panel'}
      onSubmit={handleCast}
      className={
        embedded
          ? 'space-y-5'
          : 'rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] space-y-5'
      }
    >
      {/* Mode & Perspective Controls */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-md border border-[#c9c6be] bg-[#f3f0ea]">
          <button
            type="button"
            aria-pressed={skyMode === 'live'}
            onClick={() => setSkyMode('live')}
            className={`min-h-[38px] px-3 py-2 text-xs font-mono rounded transition-colors cursor-pointer ${
              skyMode === 'live'
                ? 'bg-[#0037b0] text-white font-medium shadow-xs'
                : 'text-[#5e606e] hover:text-[#141413] hover:bg-white/70'
            }`}
          >
            Cast Live Sky
          </button>
          <button
            type="button"
            aria-pressed={skyMode === 'birth'}
            onClick={() => setSkyMode('birth')}
            className={`min-h-[38px] px-3 py-2 text-xs font-mono rounded transition-colors cursor-pointer ${
              skyMode === 'birth'
                ? 'bg-[#0037b0] text-white font-medium shadow-xs'
                : 'text-[#5e606e] hover:text-[#141413] hover:bg-white/70'
            }`}
          >
            Cast Natal Chart
          </button>
        </div>

        {/* Celestial Frame Selector */}
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-md border border-[#dfdcd4] bg-[#faf8f4]">
          <span className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider flex items-center gap-1.5">
            <Orbit className="w-3.5 h-3.5 text-[#5800c0]" />
            Reference Frame
          </span>
          <div className="inline-flex items-center gap-1 p-0.5 rounded border border-[#c9c6be] bg-white">
            <button
              type="button"
              aria-pressed={perspective === 'geocentric'}
              onClick={() => switchPerspective('geocentric')}
              className={`px-2.5 py-1 rounded-xs text-[11px] font-mono transition-colors cursor-pointer ${
                perspective === 'geocentric'
                  ? 'bg-[#e9eefb] text-[#0037b0] font-semibold'
                  : 'text-[#5e606e] hover:text-[#141413]'
              }`}
            >
              ⊕ Earth
            </button>
            <button
              type="button"
              aria-pressed={perspective === 'heliocentric'}
              onClick={() => switchPerspective('heliocentric')}
              className={`px-2.5 py-1 rounded-xs text-[11px] font-mono transition-colors cursor-pointer ${
                perspective === 'heliocentric'
                  ? 'bg-[#f3ecfc] text-[#5800c0] font-semibold'
                  : 'text-[#5e606e] hover:text-[#141413]'
              }`}
            >
              ☉ Solar
            </button>
          </div>
        </div>
      </div>

      {skyMode === 'birth' && (
        <div className="space-y-4">
          {/* Birth Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="casting-birth-date"
                className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-[#0037b0]" />
                Birth Date
              </label>
              <input
                id="casting-birth-date"
                type="date"
                required
                value={momentDate}
                onChange={(e) => setMomentDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] hover:border-[#8f92a3] focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="casting-local-time"
                  className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-[#0037b0]" />
                  Local Time
                </label>
                <button
                  type="button"
                  onClick={setNow}
                  className="text-[11px] font-mono text-[#0037b0] hover:underline cursor-pointer"
                >
                  Set Now
                </button>
              </div>
              <input
                id="casting-local-time"
                type="time"
                disabled={isUnknownTime}
                value={isUnknownTime ? '12:00' : momentTime}
                onChange={(e) => setMomentTime(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] hover:border-[#8f92a3] focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 disabled:bg-[#f3f0ea] disabled:text-[#5e606e] disabled:cursor-not-allowed transition-colors"
              />
            </div>
          </div>

          {/* Time Confidence */}
          <div>
            <label
              htmlFor="casting-time-confidence"
              className="block text-[11px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5"
            >
              Time Confidence
            </label>
            <select
              id="casting-time-confidence"
              value={birthParams.confidence}
              onChange={(e) => setBirthParams(prev => ({ ...prev, confidence: e.target.value }))}
              className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] hover:border-[#8f92a3] focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 transition-colors cursor-pointer"
            >
              <option value="exact">Exact · House angles included</option>
              <option value="approximate">Approximate · Angles marked provisional</option>
              <option value="unknown">Unknown · Noon convention (angles silent)</option>
            </select>
          </div>

          {/* Birthplace City Autocomplete */}
          <div className="relative" ref={dropdownRef}>
            <label
              htmlFor="casting-birthplace-city"
              className="text-[11px] font-mono text-[#5e606e] uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0037b0]" />
              Birthplace / City
            </label>
            <div className="relative">
              <input
                id="casting-birthplace-city"
                type="text"
                autoComplete="off"
                role="combobox"
                aria-expanded={dropdownOpen}
                aria-autocomplete="list"
                aria-controls="casting-city-listbox"
                aria-activedescendant={activeOptionId}
                placeholder="Search city (e.g. Kyoto, Toronto, Sedona)"
                value={cityQuery}
                onChange={(e) => {
                  isUserEditingCityRef.current = true
                  setCityQuery(e.target.value)
                }}
                onKeyDown={handleCityKeyDown}
                className="w-full min-h-[42px] pl-3 pr-9 py-2 rounded-md border border-[#c9c6be] bg-white text-xs font-mono text-[#141413] placeholder:text-[#8b8d99] hover:border-[#8f92a3] focus:outline-none focus:border-[#0037b0] focus:ring-2 focus:ring-[#0037b0]/15 transition-colors"
              />

              {isSearchingCities ? (
                <Loader2 className="w-4 h-4 animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-[#0037b0] pointer-events-none" />
              ) : cityQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    isUserEditingCityRef.current = true
                    setCityQuery('')
                    setCitySuggestions([])
                    setDropdownOpen(false)
                    setActiveIndex(-1)
                  }}
                  aria-label="Clear city search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#5e606e] hover:text-[#141413] hover:bg-[#f3f0ea] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}

              {/* Archival Light Dropdown Suggestions */}
              {dropdownOpen && (
                <div
                  id="casting-city-listbox"
                  role="listbox"
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-md border border-[#c9c6be] bg-white shadow-[0_12px_32px_rgba(20,20,19,0.12)] max-h-56 overflow-y-auto divide-y divide-[#ece8e0]"
                >
                  {citySuggestions.length > 0 ? (
                    citySuggestions.map((city, idx) => {
                      const isActive = idx === activeIndex
                      return (
                        <button
                          key={`${city.name}-${city.latitude}-${idx}`}
                          id={`casting-city-option-${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelectCity(city)}
                          className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 text-xs font-mono transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#e9eefb] text-[#0037b0]'
                              : 'bg-white text-[#141413] hover:bg-[#faf8f4]'
                          }`}
                        >
                          <span className="font-medium truncate">
                            {city.displayName || city.name}
                          </span>
                          <span className={`text-[10.5px] shrink-0 ${isActive ? 'text-[#0037b0]' : 'text-[#5e606e]'}`}>
                            {city.timezone}
                          </span>
                        </button>
                      )
                    })
                  ) : (
                    <div className="px-3.5 py-3 text-xs font-mono text-[#5e606e]">
                      {isSearchingCities ? 'Searching observatories…' : 'No matching city found.'}
                    </div>
                  )}
                </div>
              )}
            </div>

            {birthParams.placeResolved && (
              <p className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#eef7f1] border border-[#b9dfc7] text-[11px] font-mono text-[#166534]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {birthParams.placeResolved.displayName || birthParams.placeResolved.name} ({birthParams.placeResolved.timezone})
                </span>
              </p>
            )}
          </div>
        </div>
      )}

      {inputError && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-[#b51d04]/40 bg-[#fdf2f0] px-3 py-2 text-xs font-mono text-[#961703]"
        >
          {inputError}
        </div>
      )}

      {/* Submit Button */}
      <div className="space-y-2">
        <button
          type="submit"
          disabled={isCalculating}
          className="w-full min-h-[44px] py-3 px-4 rounded-md bg-[#0037b0] hover:bg-[#002b8a] active:bg-[#002270] text-white font-mono text-xs font-medium tracking-wider uppercase transition-colors disabled:opacity-60 disabled:cursor-wait flex items-center justify-center gap-2 cursor-pointer"
        >
          {isCalculating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Calculating Ephemeris…</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{skyMode === 'live' ? 'Attune to Live Sky' : 'Calculate Birth Chart'}</span>
            </>
          )}
        </button>

        {progressMsg && (
          <p className="text-[11px] font-mono text-[#5e606e] text-center" role="status" aria-live="polite">
            {progressMsg}
          </p>
        )}
      </div>
    </form>
  )
}
