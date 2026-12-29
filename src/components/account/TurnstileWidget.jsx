import React, { useEffect, useRef, useState } from 'react'

const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let scriptPromise = null

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.resolve(null)
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src^="${TURNSTILE_SCRIPT_SRC.split('?')[0]}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile), { once: true })
      existing.addEventListener('error', reject, { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve(window.turnstile)
    script.onerror = () => reject(new Error('Failed to load Cloudflare Turnstile'))
    document.head.appendChild(script)
  })

  return scriptPromise
}

export default function TurnstileWidget({ action, onToken, resetKey = 0 }) {
  const sitekey = import.meta.env.VITE_TURNSTILE_SITEKEY || ''
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!sitekey) return
    let active = true

    loadTurnstileScript()
      .then((turnstile) => {
        if (!active || !turnstile || !containerRef.current) return
        if (widgetIdRef.current != null) {
          try { turnstile.remove(widgetIdRef.current) } catch { /* ignore */ }
          widgetIdRef.current = null
        }
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey,
          action,
          theme: 'light',
          callback: (token) => onTokenRef.current?.(token || ''),
          'expired-callback': () => onTokenRef.current?.(''),
          'error-callback': () => onTokenRef.current?.(''),
        })
      })
      .catch(() => {
        if (active) setLoadError(true)
      })

    return () => {
      active = false
      if (widgetIdRef.current != null && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current) } catch { /* ignore */ }
        widgetIdRef.current = null
      }
    }
  }, [sitekey, action])

  useEffect(() => {
    if (!resetKey || widgetIdRef.current == null || !window.turnstile) return
    try {
      onTokenRef.current?.('')
      window.turnstile.reset(widgetIdRef.current)
    } catch {
      // ignore
    }
  }, [resetKey])

  if (!sitekey) return null

  return (
    <div className="pt-1">
      <div ref={containerRef} />
      {loadError && (
        <p className="text-[11px] font-mono text-red-700 mt-1">
          Verification widget failed to load. Please disable script blockers for challenges.cloudflare.com and refresh.
        </p>
      )}
    </div>
  )
}
