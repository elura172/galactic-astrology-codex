import React, { useState } from 'react'
import { KeyRound, Lock, LogOut, Sparkles, Trash2, X, CheckCircle2, CreditCard, Bookmark } from 'lucide-react'
import { useAccount } from '../../context/AccountContext'
import { useCodex } from '../../context/CodexContext'
import { REALM_PLATES } from '../../assets/plates'
import TurnstileWidget from './TurnstileWidget'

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
  const [otpTurnstileToken, setOtpTurnstileToken] = useState('')
  const [otpResetKey, setOtpResetKey] = useState(0)
  const [checkoutTurnstileToken, setCheckoutTurnstileToken] = useState('')
  const [checkoutResetKey, setCheckoutResetKey] = useState(0)
  const turnstileEnabled = Boolean(import.meta.env.VITE_TURNSTILE_SITEKEY)

  if (!modalOpen) return null

  const handleRequestOtp = async (e) => {
    e.preventDefault()
    if (turnstileEnabled && !otpTurnstileToken) {
      setError('Please complete the verification check below.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await requestOtp(email, otpTurnstileToken)
      setOtpSent(true)
      setDevCodeHint(res.devCode || null)
    } catch (err) {
      setError(err.message)
    } finally {
      setOtpResetKey(k => k + 1)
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
    if (turnstileEnabled && !checkoutTurnstileToken) {
      setError('Please complete the verification check before checkout.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await startCheckout({ sku, chartKey: paywallChartKey, turnstileToken: checkoutTurnstileToken })
    } catch (err) {
      setError(err.message)
      setCheckoutResetKey(k => k + 1)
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
      <div className="w-full max-w-lg rounded-lg border border-[#c9c6be] bg-[#faf8f4] text-[#141413] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#dfdcd4] bg-white">
          <div className="flex items-center gap-2">
            {modalMode === 'paywall' ? (
              <Sparkles className="w-4 h-4 text-[#0037b0]" />
            ) : (
              <KeyRound className="w-4 h-4 text-[#0037b0]" />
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
            className="p-1.5 rounded text-[#5e606e] hover:text-[#141413] hover:bg-[#faf8f4] cursor-pointer"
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
              <figure className="rounded-md border border-[#dfdcd4] bg-[#f7f6f1] overflow-hidden">
                <img
                  src={REALM_PLATES.dualMirror.src}
                  alt={REALM_PLATES.dualMirror.alt}
                  width={REALM_PLATES.dualMirror.width}
                  height={REALM_PLATES.dualMirror.height}
                  decoding="async"
                  className="w-full h-36 sm:h-40 object-contain block bg-[#f7f6f1] py-1"
                />
                <figcaption className="px-3 py-1.5 border-t border-[#dfdcd4] bg-[#faf8f4] text-[10px] font-mono uppercase tracking-wider text-[#5e606e] flex items-center justify-between">
                  <span>{REALM_PLATES.dualMirror.caption}</span>
                  <span>Dual-Mirror Monograph</span>
                </figcaption>
              </figure>

              <p className="text-sm text-[#3d3f4a] leading-relaxed">
                Stage-1 ephemeris, courts, and lattice geometry are always free. Unlocking a chart reveals bespoke
                <strong> Dual-Mirror Stage-2 Alchemy</strong> across both Earth (Geocentric) and Solar (Heliocentric) frames.
              </p>

              <ul className="space-y-1.5 text-xs font-mono text-[#3d3f4a] bg-white border border-[#dfdcd4] rounded-md p-3.5">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" /> Full Earth + Solar Stage-2 synthesis saved permanently</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" /> 10 interactive Follow-Up Dialogue turns grounded in your chart</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" /> 1 free Re-Improvise pass included per unlocked chart</li>
              </ul>

              <TurnstileWidget
                action="checkout_start"
                onToken={setCheckoutTurnstileToken}
                resetKey={checkoutResetKey}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busy || (turnstileEnabled && !checkoutTurnstileToken)}
                  onClick={() => handleCheckout('single')}
                  className="flex flex-col items-start gap-1 p-4 rounded-md border border-[#0037b0] bg-[#0037b0] text-white hover:bg-[#002a8a] transition-colors cursor-pointer disabled:opacity-60 text-left"
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider opacity-85">Single Reading</span>
                  <span className="font-serif text-2xl font-semibold">$12</span>
                  <span className="text-[11px] font-mono opacity-90">1 Dual-Mirror credit</span>
                </button>

                <button
                  type="button"
                  disabled={busy || (turnstileEnabled && !checkoutTurnstileToken)}
                  onClick={() => handleCheckout('bundle3')}
                  className="flex flex-col items-start gap-1 p-4 rounded-md border border-[#b8c8ef] bg-white hover:border-[#0037b0] transition-colors cursor-pointer disabled:opacity-60 text-left"
                >
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold">Best Value · Save 25%</span>
                  <span className="font-serif text-2xl font-semibold text-[#141413]">$27</span>
                  <span className="text-[11px] font-mono text-[#5e606e]">3 Dual-Mirror credits ($9 ea)</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#dfdcd4] text-xs font-mono text-[#5e606e]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Guest checkout via Stripe
                </span>
                {!user && (
                  <button
                    type="button"
                    onClick={() => setModalMode('signin')}
                    className="text-[#0037b0] hover:underline cursor-pointer"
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
              <p className="text-xs font-mono text-[#5e606e] leading-relaxed">
                Anonymous chart casting stays 100% transient. Sign in with a 6-digit email code to save charts to your personal vault, access purchased readings, and continue chart dialogues.
              </p>

              {!otpSent ? (
                <form onSubmit={handleRequestOtp} className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#5e606e]">Email Address</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full rounded border border-[#c9c6be] bg-white px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#0037b0]"
                    />
                  </label>
                  <TurnstileWidget
                    action="login_otp"
                    onToken={setOtpTurnstileToken}
                    resetKey={otpResetKey}
                  />
                  <button
                    type="submit"
                    disabled={busy || (turnstileEnabled && !otpTurnstileToken)}
                    className="w-full min-h-[40px] rounded bg-[#0037b0] text-white text-xs font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer disabled:opacity-60"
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
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#5e606e]">6-Digit Code</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={code}
                      onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full rounded border border-[#c9c6be] bg-white px-3 py-2 text-center text-lg tracking-[0.35em] font-mono focus:outline-none focus:border-[#0037b0]"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={busy || code.length !== 6}
                      className="flex-1 min-h-[40px] rounded bg-[#0037b0] text-white text-xs font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {busy ? 'Verifying…' : 'Verify & Enter Vault'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setOtpSent(false); setCode('') }}
                      className="px-3 rounded border border-[#c9c6be] bg-white text-xs font-mono text-[#5e606e] hover:text-[#141413] cursor-pointer"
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
              <div className="flex items-center justify-between rounded-md border border-[#dfdcd4] bg-white p-3.5">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e]">Signed In</div>
                  <div className="text-xs font-mono font-medium text-[#141413]">{user.email}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e]">Credits</div>
                    <div className="text-sm font-mono font-semibold text-[#0037b0]">{credits}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalMode('paywall')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[11px] font-mono text-[#0037b0] hover:bg-[#dce5f9] cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" /> Buy
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#5e606e] inline-flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5" /> Saved Charts ({savedCharts.length})
                  </span>
                </div>

                {savedCharts.length === 0 ? (
                  <div className="rounded border border-dashed border-[#c9c6be] p-4 text-center text-xs font-mono text-[#5e606e]">
                    No charts saved yet. Cast a sky and click <strong>Save to Vault</strong> on the Reading Folio.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {savedCharts.map(chart => (
                      <div
                        key={chart.id}
                        className="flex items-center justify-between gap-2 rounded border border-[#dfdcd4] bg-white px-3 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadSavedChart(chart)}
                          className="text-left min-w-0 flex-1 cursor-pointer group"
                        >
                          <div className="font-serif text-sm font-medium text-[#141413] group-hover:text-[#0037b0] truncate">
                            {chart.label}
                          </div>
                          <div className="text-[11px] font-mono text-[#5e606e]">
                            {chart.unlocked ? `Unlocked · ${chart.followupsRemaining} dialogue turns left` : 'Stage-1 Saved'}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSavedChart(chart.id)}
                          title="Permanently delete chart from vault"
                          className="p-1.5 rounded text-[#5e606e] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#dfdcd4] flex justify-end">
                <button
                  type="button"
                  onClick={async () => { await logout(); closeModal() }}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-[#5e606e] hover:text-red-700 cursor-pointer"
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
