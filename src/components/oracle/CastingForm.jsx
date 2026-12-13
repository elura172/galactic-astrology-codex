import React, { useState, useEffect, useRef } from 'react'
import { useCodex } from '../../context/CodexContext'
import { searchCities, searchOfflineCities, formatCityDisplay } from '../../cities'
import { Calendar, Clock, MapPin, Sparkles, Loader2, CheckCircle2 } from 'lucide-react'

export default function CastingForm() {
  const {
    skyMode,
    setSkyMode,
    birthParams,
    setBirthParams,
    isCalculating,
    calculateSky,
    perspective,
  } = useCodex()

  const [cityQuery, setCityQuery] = useState(birthParams.city || '')
  const [citySuggestions, setCitySuggestions] = useState([])
  const [isSearchingCities, setIsSearchingCities] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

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

  // City autocomplete debounced
  useEffect(() => {
    if (!cityQuery || cityQuery.length < 2) {
      setCitySuggestions([])
      setDropdownOpen(false)
      return
    }

    const timer = setTimeout(async () => {
      setIsSearchingCities(true)
      try {
        const results = await searchCities(cityQuery, { limit: 5 })
        setCitySuggestions(results || [])
        setDropdownOpen(results.length > 0)
      } catch {
        const fallback = searchOfflineCities(cityQuery, { limit: 5 })
        setCitySuggestions(fallback)
        setDropdownOpen(fallback.length > 0)
      } finally {
        setIsSearchingCities(false)
      }
    }, 250)

    return () => clearTimeout(timer)
  }, [cityQuery])

  // Handle outside click to close dropdown
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const handleSelectCity = (city) => {
    setCityQuery(city.displayName || city.name)
    setBirthParams(prev => ({
      ...prev,
      city: city.displayName || city.name,
      latitude: city.latitude,
      longitude: city.longitude,
      timezone: city.timezone,
      placeResolved: city,
    }))
    setDropdownOpen(false)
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
      // Unknown birth times use noon deterministically, regardless of stale UI time.
      const submittedTime = birthParams.confidence === 'unknown' ? '12:00' : (momentTime || '12:00')
      const dateTimeStr = `${momentDate}T${submittedTime}:00`
      setMomentTime(submittedTime)
      setBirthParams(prev => ({ ...prev, moment: `${momentDate}T${submittedTime}`, confidence: prev.confidence }))
      calculateSky({
        mode: 'birth',
        momentIso: dateTimeStr,
        ianaTimezone: birthParams.timezone || null,
        coords: birthParams.latitude ? { latitude: birthParams.latitude, longitude: birthParams.longitude } : null,
        confidence: birthParams.confidence,
        persp: perspective,
      })
    }
  }

  const setNow = () => {
    const now = new Date()
    setMomentDate(now.toISOString().slice(0, 10))
    setMomentTime(now.toTimeString().slice(0, 5))
  }

  return (
    <form
      onSubmit={handleCast}
      className="rounded-2xl border border-white/[0.1] bg-[#0c0f17]/85 backdrop-blur-xl p-5 shadow-[0_12px_40px_rgba(0,0,0,0.6)]"
    >
      {/* Mode Switcher */}
      <div className="flex items-center gap-2 p-1 rounded-xl border border-white/[0.08] bg-white/[0.02] mb-5">
        <button
          type="button"
          onClick={() => setSkyMode('live')}
          className={`flex-1 py-2 text-xs font-mono rounded-lg transition-all ${
            skyMode === 'live'
              ? 'bg-gold-vow text-[#060709] font-semibold shadow-[0_0_12px_rgba(212,175,55,0.3)]'
              : 'text-[#8f897d] hover:text-[#f1ede2]'
          }`}
        >
          Cast Live Sky
        </button>
        <button
          type="button"
          onClick={() => setSkyMode('birth')}
          className={`flex-1 py-2 text-xs font-mono rounded-lg transition-all ${
            skyMode === 'birth'
              ? 'bg-gold-vow text-[#060709] font-semibold shadow-[0_0_12px_rgba(212,175,55,0.3)]'
              : 'text-[#8f897d] hover:text-[#f1ede2]'
          }`}
        >
          Cast Natal Chart
        </button>
      </div>

      {skyMode === 'birth' && (
        <div className="space-y-4 mb-5 animate-in fade-in duration-200">
          {/* Birth Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono text-[#8f897d] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-gold-vow" />
                Birth Date
              </label>
              <input
                type="date"
                required
                value={momentDate}
                onChange={(e) => setMomentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-white/[0.1] bg-white/[0.04] text-xs font-mono text-[#f1ede2] focus:outline-none focus:border-gold-vow/60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-mono text-[#8f897d] uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-gold-vow" />
                  Local Time
                </label>
                <button
                  type="button"
                  onClick={setNow}
                  className="text-[10px] font-mono text-gold-vow hover:underline"
                >
                  Set Now
                </button>
              </div>
              <input
                type="time"
                value={momentTime}
                onChange={(e) => setMomentTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-white/[0.1] bg-white/[0.04] text-xs font-mono text-[#f1ede2] focus:outline-none focus:border-gold-vow/60"
              />
            </div>
          </div>

          {/* Time Confidence */}
          <div>
            <label className="block text-[11px] font-mono text-[#8f897d] uppercase tracking-wider mb-1.5">
              Time Confidence
            </label>
            <select
              value={birthParams.confidence}
              onChange={(e) => setBirthParams(prev => ({ ...prev, confidence: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-white/[0.1] bg-white/[0.04] text-xs font-mono text-[#f1ede2] focus:outline-none focus:border-gold-vow/60"
            >
              <option value="exact" className="bg-[#0c0f17]">Exact · House angles included</option>
              <option value="approximate" className="bg-[#0c0f17]">Approximate · Angles marked provisional</option>
              <option value="unknown" className="bg-[#0c0f17]">Unknown · Noon convention</option>
            </select>
          </div>

          {/* Birthplace City Autocomplete */}
          <div className="relative" ref={dropdownRef}>
            <label className="block text-[11px] font-mono text-[#8f897d] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-gold-vow" />
              Birthplace / City
            </label>
            <input
              type="text"
              placeholder="Search city (e.g. Kyoto, Toronto, Paris)"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-white/[0.1] bg-white/[0.04] text-xs font-mono text-[#f1ede2] placeholder:text-[#6b7280] focus:outline-none focus:border-gold-vow/60"
            />

            {isSearchingCities && (
              <Loader2 className="w-3.5 h-3.5 animate-spin absolute right-3 top-8 text-gold-vow" />
            )}

            {/* Dropdown Suggestions */}
            {dropdownOpen && citySuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border border-white/[0.12] bg-[#0c1018]/95 backdrop-blur-xl shadow-xl max-h-48 overflow-y-auto">
                {citySuggestions.map((city, idx) => (
                  <button
                    key={`${city.name}-${city.latitude}-${idx}`}
                    type="button"
                    onClick={() => handleSelectCity(city)}
                    className="w-full px-3 py-2 text-left hover:bg-gold-vow/10 border-b border-white/[0.04] last:border-0 flex items-center justify-between text-xs font-mono transition"
                  >
                    <span className="text-[#f1ede2] font-medium">{city.displayName || city.name}</span>
                    <span className="text-[10px] text-[#8f897d]">{city.timezone}</span>
                  </button>
                ))}
              </div>
            )}

            {birthParams.placeResolved && (
              <p className="mt-1.5 text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {birthParams.placeResolved.displayName || birthParams.placeResolved.name} ({birthParams.placeResolved.timezone})
              </p>
            )}
          </div>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isCalculating}
        className="w-full py-3 rounded-xl bg-gradient-to-r from-gold-vow via-gold-bright to-gold-vow text-[#060709] font-mono text-xs font-semibold tracking-wider uppercase transition-all duration-300 hover:shadow-[0_0_24px_rgba(212,175,55,0.4)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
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
    </form>
  )
}
