import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'

const AccountContext = createContext(null)

export function AccountProvider({ children }) {
  const [configured, setConfigured] = useState(false)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState(null)
  const [credits, setCredits] = useState(0)
  const [unlocks, setUnlocks] = useState([])
  const [savedCharts, setSavedCharts] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState('vault') // 'vault' | 'paywall' | 'signin'
  const [paywallChartKey, setPaywallChartKey] = useState(null)
  const [checkoutBanner, setCheckoutBanner] = useState(null)

  const refreshSavedCharts = useCallback(async () => {
    try {
      const res = await fetch('/api/charts', { credentials: 'same-origin' })
      if (!res.ok) return
      const data = await res.json()
      if (data?.ok) setSavedCharts(data.charts || [])
    } catch {
      // ignore
    }
  }, [])

  const refreshAccount = useCallback(async () => {
    try {
      const res = await fetch('/api/auth', { credentials: 'same-origin' })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) return null
      setConfigured(Boolean(data.configured))
      setUser(data.authenticated ? data.user : null)
      setCredits(data.credits || 0)
      setUnlocks(data.unlocks || [])
      if (data.authenticated) {
        refreshSavedCharts()
      } else {
        setSavedCharts([])
      }
      return data
    } catch {
      return null
    } finally {
      setLoading(false)
    }
  }, [refreshSavedCharts])

  // Boot: handle ?auth_token=... magic link or ?checkout=success&session_id=... return
  useEffect(() => {
    let active = true
    ;(async () => {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search)
        const authToken = params.get('auth_token')
        const checkoutStatus = params.get('checkout')
        const sessionId = params.get('session_id')

        if (authToken) {
          try {
            const res = await fetch('/api/auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ action: 'verify', token: authToken }),
            })
            const data = await res.json().catch(() => null)
            if (active && res.ok && data?.ok) {
              setConfigured(true)
              setUser(data.user)
              setCredits(data.credits || 0)
              setUnlocks(data.unlocks || [])
              setCheckoutBanner('Signed in to your Celestial Vault.')
              refreshSavedCharts()
            }
          } finally {
            params.delete('auth_token')
            const clean = params.toString()
            window.history.replaceState({}, '', clean ? `?${clean}` : window.location.pathname)
          }
          if (active) setLoading(false)
          return
        }

        if (checkoutStatus === 'success' && sessionId) {
          try {
            const res = await fetch(`/api/stripe/session?session_id=${encodeURIComponent(sessionId)}`, {
              credentials: 'same-origin',
            })
            const data = await res.json().catch(() => null)
            if (active && res.ok && data?.ok && data.paid) {
              setConfigured(true)
              setUser(data.user)
              setCredits(data.credits || 0)
              setUnlocks(data.unlocks || [])
              setCheckoutBanner('Payment confirmed — your Dual-Mirror Alchemy reading is unlocked.')
              refreshSavedCharts()
            }
          } finally {
            params.delete('checkout')
            params.delete('session_id')
            params.delete('chart')
            const clean = params.toString()
            window.history.replaceState({}, '', clean ? `?${clean}` : window.location.pathname)
          }
          if (active) setLoading(false)
          return
        }
      }

      if (active) await refreshAccount()
    })()

    return () => { active = false }
  }, [refreshAccount, refreshSavedCharts])

  const normalizeKey = useCallback((chartKey) => String(chartKey || '').split('|')[0].trim(), [])

  const getChartUnlock = useCallback(
    (chartKey) => {
      const normalized = normalizeKey(chartKey)
      return unlocks.find(u => normalizeKey(u.chartKey) === normalized) || null
    },
    [unlocks, normalizeKey]
  )

  const openVaultModal = useCallback(() => {
    setModalMode(user ? 'vault' : 'signin')
    setPaywallChartKey(null)
    setModalOpen(true)
  }, [user])

  const openPaywallModal = useCallback((chartKey = null) => {
    setPaywallChartKey(chartKey)
    setModalMode('paywall')
    setModalOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setModalOpen(false)
  }, [])

  const requestOtp = useCallback(async (email, turnstileToken = '') => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        action: 'request-otp',
        email,
        ...(turnstileToken ? { turnstileToken } : {}),
      }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Could not send sign-in code.')
    }
    return data
  }, [])

  const verifyOtp = useCallback(async (email, code) => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'verify', email, code }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Invalid or expired sign-in code.')
    }
    setUser(data.user)
    setCredits(data.credits || 0)
    setUnlocks(data.unlocks || [])
    refreshSavedCharts()
    return data
  }, [refreshSavedCharts])

  const logout = useCallback(async () => {
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'logout' }),
    })
    setUser(null)
    setCredits(0)
    setUnlocks([])
    setSavedCharts([])
  }, [])

  const startCheckout = useCallback(async ({ sku = 'single', chartKey = null, turnstileToken = '' } = {}) => {
    const res = await fetch('/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        sku,
        chartKey,
        ...(turnstileToken ? { turnstileToken } : {}),
      }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok || !data.url) {
      throw new Error(data?.error || 'Could not start Stripe Checkout.')
    }
    window.location.assign(data.url)
  }, [])

  const saveChartToVault = useCallback(async ({ chartKey, label, skyMode, birthParams }) => {
    const res = await fetch('/api/charts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ chartKey, label, skyMode, birthParams }),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Could not save chart to vault.')
    }
    await refreshSavedCharts()
    return data.chart
  }, [refreshSavedCharts])

  const deleteSavedChart = useCallback(async (chartId) => {
    const res = await fetch(`/api/charts?id=${encodeURIComponent(chartId)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    })
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'Could not delete chart.')
    }
    setSavedCharts(prev => prev.filter(c => c.id !== chartId))
  }, [])

  return (
    <AccountContext.Provider
      value={{
        configured,
        loading,
        user,
        credits,
        unlocks,
        savedCharts,
        modalOpen,
        modalMode,
        paywallChartKey,
        checkoutBanner,
        setCheckoutBanner,
        setModalMode,
        getChartUnlock,
        refreshAccount,
        refreshSavedCharts,
        openVaultModal,
        openPaywallModal,
        closeModal,
        requestOtp,
        verifyOtp,
        logout,
        startCheckout,
        saveChartToVault,
        deleteSavedChart,
      }}
    >
      {children}
    </AccountContext.Provider>
  )
}

export function useAccount() {
  return useContext(AccountContext)
}
