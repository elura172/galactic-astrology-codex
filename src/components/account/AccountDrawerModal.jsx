import React, { useState } from 'react'
import { KeyRound, Lock, LogOut, Sparkles, Trash2, X, CheckCircle2, CreditCard, Bookmark } from 'lucide-react'
import { useAccount } from '../../context/AccountContext'
import { useCodex } from '../../context/CodexContext'

export default function AccountDrawerModal() {
  const {
    user,
    credits,
    savedCharts,
    modalOpen,
    modalMode,
    paywallChartKey,
    setModalMode,
    closeModal,
    requestOtp,
    verifyOtp,
    logout,
    startCheckout,
    deleteSavedChart,
  } = useAccount()
  const { calculateSky, setBirthParams, setActiveTab } = useCodex()

  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [devCodeHint, setDevCodeHint] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  if (!modalOpen) return null

  const handleRequestOtp = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await requestOtp(email)
      setOtpSent(true)
      setDevCodeHint(res.devCode || null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await verifyOtp(email, code)
      setOtpSent(false)
      setCode('')
      setDevCodeHint(null)
      setModalMode(paywallChartKey ? 'paywall' : 'vault')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleCheckout = async (sku) => {
    setBusy(true)
    setError(null)
    try {
      await startCheckout({ sku, chartKey: paywallChartKey })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const handleLoadSavedChart = async (chart) => {
    if (chart.birthParams) {
      setBirthParams(prev => ({ ...prev, ...chart.birthParams }))
      if (chart.birthParams.momentIso) {
        await calculateSky({
          mode: chart.skyMode || 'birth',
          momentIso: chart.birthParams.momentIso,
          coords: chart.birthParams.coords,
          ianaTimezone: chart.birthParams.timezone,
        })
      }
    }
    setActiveTab('reading')
    closeModal()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Celestial Vault and Readings"
    >
      <div className="w-full max-w-lg rounded-lg border border-[var(--rule)] bg-[var(--paper-card)] text-[var(--ink)] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--rule-soft)] bg-white">
          <div className="flex items-center gap-2">
            {modalMode === 'paywall' ? (
              <Sparkles className="w-4 h-4 text-[var(--gold-ink)]" />
            ) : (
              <KeyRound className="w-4 h-4 text-[var(--gold-ink)]" />
            )}
            <h2 className="font-serif text-lg font-medium">
              {modalMode === 'paywall'
                ? 'Unlock Deep Alchemy Reading'
                : user
                  ? 'Celestial Vault'
                  : 'Sign In to Your Vault'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1.5 rounded text-[var(--quiet)] hover:text-[var(--ink)] hover:bg-[var(--paper)] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs font-mono text-red-800">
              {error}
            </div>
          )}

          {/* PAYWALL / STRIPE CHECKOUT VIEW */}
          {modalMode === 'paywall' && (
            <div className="space-y-4">
              <p className="text-sm text-[var(--ink-soft)] leading-relaxed">
                Stage-1 ephemeris, courts, and lattice geometry are always free. Unlocking a chart reveals bespoke
                <strong> Dual-Mirror Stage-2 Alchemy</strong> across both Earth (Geocentric) and Solar (Heliocentric) frames.
              </p>

              <ul className="space-y-1.5 text-xs font-mono text-[var(--ink-soft)] bg-white border border-[var(--rule-soft)] rounded-md p-3.5">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" /> Full Earth + Solar Stage-2 synthesis saved permanently</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" /> 10 interactive Follow-Up Dialogue turns grounded in your chart</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" /> 1 free Re-Improvise pass included per unlocked chart</li>
              </ul>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleCheckout('single')}
                  className="flex flex-col items-start gap-1 p-4 rounded-md border border-[var(--gold-ink)] bg-[var(--gold-ink)] text-white hover:bg-[var(--blue-hover)] transition-colors cursor-pointer disabled:opacity-60 text-left"
                >
                  <span className="text-[11px] font-mono uppercase tracking-wider opacity-90">Single Reading</span>
                  <span className="font-serif text-2xl font-semibold">$12</span>
                  <span className="text-[11px] font-mono opacity-95">1 Dual-Mirror credit</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleCheckout('bundle3')}
                  className="flex flex-col items-start gap-1 p-4 rounded-md border border-[var(--gold-border)] bg-white hover:border-[var(--gold-ink)] transition-colors cursor-pointer disabled:opacity-60 text-left"
                >
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold">Best Value · Save 25%</span>
                  <span className="font-serif text-2xl font-semibold text-[var(--ink)]">$27</span>
                  <span className="text-[11px] font-mono text-[var(--quiet)]">3 Dual-Mirror credits ($9 ea)</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--rule-soft)] text-xs font-mono text-[var(--quiet)]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Guest checkout via Stripe
                </span>
                {!user && (
                  <button
                    type="button"
                    onClick={() => setModalMode('signin')}
                    className="text-[var(--gold-ink)] hover:underline cursor-pointer"
                  >
                    Already have credits? Sign in
                  </button>
                )}
              </div>
            </div>
          )}

          {/* SIGN-IN (PASSWORDLESS OTP) VIEW */}
          {modalMode === 'signin' && !user && (
            <div className="space-y-4">
              <p className="text-xs font-mono text-[var(--quiet)] leading-relaxed">
                Anonymous chart casting stays 100% transient. Sign in with a 6-digit email code to save charts to your personal vault, access purchased readings, and continue chart dialogues.
              </p>

              {!otpSent ? (
                <form onSubmit={handleRequestOtp} className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)]">Email Address</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full rounded border border-[var(--rule)] bg-white px-3 py-2 text-sm font-mono focus:border-[var(--gold-ink)]"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[40px] rounded bg-[var(--gold-ink)] text-white text-xs font-mono font-medium hover:bg-[var(--blue-hover)] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {busy ? 'Sending code…' : 'Send 6-Digit Sign-In Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3">
                  <div className="text-xs font-mono text-[#166534] bg-[#eef7f1] border border-[#b9dfc7] rounded px-3 py-2">
                    We sent a 6-digit code and magic link to <strong>{email}</strong>.
                    {devCodeHint && <span className="block mt-1">Local dev code: <strong>{devCodeHint}</strong></span>}
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)]">6-Digit Code</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full rounded border border-[var(--rule)] bg-white px-3 py-2 text-center text-lg tracking-[0.35em] font-mono focus:border-[var(--gold-ink)]"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={busy || code.length !== 6}
                      className="flex-1 min-h-[40px] rounded bg-[var(--gold-ink)] text-white text-xs font-mono font-medium hover:bg-[var(--blue-hover)] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {busy ? 'Verifying…' : 'Verify & Enter Vault'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setOtpSent(false); setCode('') }}
                      className="px-3 rounded border border-[var(--rule)] bg-white text-xs font-mono text-[var(--quiet)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      Back
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* SIGNED-IN VAULT VIEW */}
          {modalMode === 'vault' && user && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-md border border-[var(--rule-soft)] bg-white p-3.5">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)]">Signed In</div>
                  <div className="text-xs font-mono font-medium text-[var(--ink)]">{user.email}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)]">Credits</div>
                    <div className="text-sm font-mono font-semibold text-[var(--gold-ink)]">{credits}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalMode('paywall')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[11px] font-mono text-[var(--gold-ink)] hover:bg-[var(--paper-mid)] cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" /> Buy
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] inline-flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5" /> Saved Charts ({savedCharts.length})
                  </span>
                </div>

                {savedCharts.length === 0 ? (
                  <div className="rounded border border-dashed border-[var(--rule)] p-4 text-center text-xs font-mono text-[var(--quiet)]">
                    No charts saved yet. Cast a sky and click <strong>Save to Vault</strong> on the Reading Folio.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {savedCharts.map(chart => (
                      <div
                        key={chart.id}
                        className="flex items-center justify-between gap-2 rounded border border-[var(--rule-soft)] bg-white px-3 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadSavedChart(chart)}
                          className="text-left min-w-0 flex-1 cursor-pointer group"
                        >
                          <div className="font-serif text-sm font-medium text-[var(--ink)] group-hover:text-[var(--gold-ink)] truncate">
                            {chart.label}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--quiet)]">
                            {chart.unlocked ? `Unlocked · ${chart.followupsRemaining} dialogue turns left` : 'Stage-1 Saved'}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSavedChart(chart.id)}
                          title="Permanently delete chart from vault"
                          className="p-1.5 rounded text-[var(--quiet)] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[var(--rule-soft)] flex justify-end">
                <button
                  type="button"
                  onClick={async () => { await logout(); closeModal() }}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--quiet)] hover:text-red-700 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
