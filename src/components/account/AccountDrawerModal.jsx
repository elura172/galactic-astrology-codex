import React, { useRef, useState } from 'react'
import {
  Bookmark,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  LogOut,
  Sparkles,
  X,
} from 'lucide-react'
import { useAccount } from '../../context/AccountContext'
import { useCodex } from '../../context/CodexContext'
import useFocusTrap from '../../hooks/useFocusTrap'
import { REALM_PLATES } from '../../assets/plates'
import TurnstileWidget from './TurnstileWidget'

function formatChartMetadata(chart) {
  const bp = chart?.birthParams
  if (!bp || typeof bp !== 'object') {
    return chart?.skyMode === 'live' ? 'Live celestial instant' : 'Stored astronomical coordinates'
  }
  const parts = []
  if (bp.city) parts.push(bp.city)
  if (bp.date) {
    parts.push(bp.time ? `${bp.date} · ${bp.time}` : bp.date)
  } else if (bp.momentIso) {
    parts.push(String(bp.momentIso).slice(0, 16).replace('T', ' '))
  }
  if (bp.timezone) parts.push(bp.timezone)
  return parts.length > 0 ? parts.join(' · ') : 'Stored astronomical coordinates'
}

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

  const drawerRef = useRef(null)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [devCodeHint, setDevCodeHint] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pendingDeleteId, setPendingDeleteId] = useState(null)
  const [otpTurnstileToken, setOtpTurnstileToken] = useState('')
  const [otpResetKey, setOtpResetKey] = useState(0)
  const [checkoutTurnstileToken, setCheckoutTurnstileToken] = useState('')
  const [checkoutResetKey, setCheckoutResetKey] = useState(0)
  const turnstileEnabled = Boolean(import.meta.env.VITE_TURNSTILE_SITEKEY)

  useFocusTrap(drawerRef, {
    isOpen: modalOpen,
    onClose: closeModal,
  })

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

  const handleConfirmDelete = async (chartId) => {
    setPendingDeleteId(null)
    await deleteSavedChart(chartId)
  }

  const kickerLabel = modalMode === 'paywall'
    ? 'High-Signal Offering'
    : user
      ? 'Archival Repository'
      : 'Passwordless Entry'

  const headingTitle = modalMode === 'paywall'
    ? 'Unseal High-Signal Reading'
    : user
      ? 'Celestial Vault Folio'
      : 'Enter Your Celestial Vault'

  return (
    <div
      className="vault-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vault-drawer-title"
      onClick={closeModal}
    >
      <aside
        ref={drawerRef}
        tabIndex={-1}
        className="vault-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="vault-header">
          <div>
            <div className="vault-header-kicker">
              {modalMode === 'paywall' ? (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{kickerLabel}</span>
            </div>
            <h2 id="vault-drawer-title" className="vault-header-title">
              {headingTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="vault-close-btn"
            aria-label="Close Celestial Vault drawer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {user && (
          <nav className="vault-mode-tabs" aria-label="Vault sections">
            <button
              type="button"
              onClick={() => setModalMode('vault')}
              className={`vault-mode-tab ${modalMode === 'vault' ? 'is-active' : ''}`}
            >
              Saved Folio ({savedCharts.length})
            </button>
            <button
              type="button"
              onClick={() => setModalMode('paywall')}
              className={`vault-mode-tab ${modalMode === 'paywall' ? 'is-active' : ''}`}
            >
              Patron Editions ({credits} {credits === 1 ? 'credit' : 'credits'})
            </button>
          </nav>
        )}

        <div className="vault-body">
          {error && (
            <div className="vault-error" role="alert">
              {error}
            </div>
          )}

          {/* PAYWALL / PATRON EDITION OFFERINGS */}
          {modalMode === 'paywall' && (
            <>
              <figure className="vault-plate-hero">
                <img
                  src={REALM_PLATES.dualMirror.src}
                  alt={REALM_PLATES.dualMirror.alt}
                  width={REALM_PLATES.dualMirror.width}
                  height={REALM_PLATES.dualMirror.height}
                  decoding="async"
                />
                <figcaption>
                  <span>{REALM_PLATES.dualMirror.caption}</span>
                  <span>Gemini 4 Neon · Single-Shot</span>
                </figcaption>
              </figure>

              <p className="vault-lead">
                NASA/JPL Horizons geometry, planetary courts, and clickable Mandala seats remain open forever.
                Unsealing a chart commissions a bespoke, non-deterministic <strong>High-Signal Single-Shot Reading</strong> across
                both Earth Vessel (Geocentric) and Solar Root (Heliocentric) frames.
              </p>

              <ul className="vault-provenance">
                <li>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Full Earth + Solar high-signal monograph (~3,200 words/frame) saved permanently</span>
                </li>
                <li>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>All populated Planetary Courts, Ecliptic Lattice chords &amp; Asteroid fusions synthesized fresh</span>
                </li>
                <li>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>10 wheel-linked Chart Marginalia dialogue turns + 1 free Re-Improvise pass</span>
                </li>
              </ul>

              <TurnstileWidget
                action="checkout_start"
                onToken={setCheckoutTurnstileToken}
                resetKey={checkoutResetKey}
              />

              <div className="vault-editions">
                <button
                  type="button"
                  disabled={busy || (turnstileEnabled && !checkoutTurnstileToken)}
                  onClick={() => handleCheckout('single')}
                  className="vault-edition-plate is-featured"
                >
                  <span className="vault-edition-kicker">Single Chart Offering</span>
                  <span className="vault-edition-price">$12</span>
                  <span className="vault-edition-meta">1 Dual-Mirror high-signal credit</span>
                </button>

                <button
                  type="button"
                  disabled={busy || (turnstileEnabled && !checkoutTurnstileToken)}
                  onClick={() => handleCheckout('bundle3')}
                  className="vault-edition-plate"
                >
                  <span className="vault-edition-kicker">Patron Folio · Save 25%</span>
                  <span className="vault-edition-price">$27</span>
                  <span className="vault-edition-meta">3 Dual-Mirror credits ($9 ea)</span>
                </button>
              </div>

              <div className="vault-footer-row">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Guest checkout via Stripe</span>
                </span>
                {!user && (
                  <button
                    type="button"
                    onClick={() => setModalMode('signin')}
                    className="vault-text-link"
                  >
                    Already have credits? Sign in →
                  </button>
                )}
              </div>
            </>
          )}

          {/* SIGN-IN (PASSWORDLESS 6-DIGIT OTP) VIEW */}
          {modalMode === 'signin' && !user && (
            <>
              <p className="vault-lead">
                Anonymous chart casting stays transient and private. Sign in with a one-time 6-digit email seal
                to keep saved specimen charts, permanent High-Signal monographs, and Chart Marginalia dialogues.
              </p>

              {!otpSent ? (
                <form onSubmit={handleRequestOtp} className="vault-form">
                  <label className="vault-field">
                    <span className="vault-field-label">Email Address</span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="vault-input"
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
                    className="vault-btn-primary"
                  >
                    {busy ? 'Dispatching seal…' : 'Send 6-Digit Sign-In Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="vault-form">
                  <div className="vault-status-note" role="status">
                    Dispatched a 6-digit code and magic link to <strong>{email}</strong>.
                    {devCodeHint && <span className="block mt-1">Local dev code: <strong>{devCodeHint}</strong></span>}
                  </div>
                  <div className="vault-field">
                    <label htmlFor="vault-otp-code" className="vault-field-label">
                      6-Digit Archival Seal (type or paste)
                    </label>
                    <div className="vault-otp-wrap">
                      <input
                        id="vault-otp-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        value={code}
                        onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        aria-label="6-digit verification code"
                        className="vault-otp-input"
                      />
                      <div className="vault-otp-cells" aria-hidden="true">
                        {[0, 1, 2, 3, 4, 5].map(idx => {
                          const digit = code[idx] || ''
                          const isActive = idx === Math.min(code.length, 5)
                          return (
                            <span
                              key={idx}
                              className={`vault-otp-cell ${digit ? 'is-filled' : ''} ${isActive ? 'is-active' : ''}`}
                            >
                              {digit || '·'}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={busy || code.length !== 6}
                      className="vault-btn-primary flex-1"
                    >
                      {busy ? 'Verifying…' : 'Verify & Open Vault'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setOtpSent(false); setCode('') }}
                      className="vault-btn-secondary"
                    >
                      Back
                    </button>
                  </div>
                </form>
              )}

              <div className="vault-footer-row">
                <span>Need a reading credit first?</span>
                <button
                  type="button"
                  onClick={() => setModalMode('paywall')}
                  className="vault-text-link"
                >
                  View Patron Editions →
                </button>
              </div>
            </>
          )}

          {/* SIGNED-IN CELESTIAL VAULT SPECIMEN FOLIO */}
          {modalMode === 'vault' && user && (
            <>
              <div className="vault-identity-plate">
                <div className="min-w-0">
                  <div className="vault-field-label">Custodian</div>
                  <div className="vault-identity-email">{user.email}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="vault-credits-pill">
                    <span>{credits}</span>
                    <small>{credits === 1 ? 'credit' : 'credits'}</small>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalMode('paywall')}
                    className="vault-btn-secondary"
                  >
                    <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <div className="vault-specimen-list">
                <div className="vault-field-label inline-flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Saved Specimen Charts ({savedCharts.length})</span>
                </div>

                {savedCharts.length === 0 ? (
                  <div className="vault-specimen-empty">
                    No specimen charts archived yet. Cast any natal sky and click <strong>Save to Vault</strong> on the Reading Folio.
                  </div>
                ) : (
                  savedCharts.map(chart => {
                    const isConfirming = pendingDeleteId === chart.id
                    return (
                      <article key={chart.id} className="vault-specimen-card">
                        <button
                          type="button"
                          onClick={() => handleLoadSavedChart(chart)}
                          className="vault-specimen-main"
                        >
                          <div className="vault-specimen-top">
                            <h3 className="vault-specimen-title">{chart.label}</h3>
                            <span className="vault-specimen-mode">
                              {chart.skyMode === 'live' ? 'Live Sky' : 'Natal Sky'}
                            </span>
                          </div>
                          <div className="vault-specimen-meta">
                            {formatChartMetadata(chart)}
                          </div>
                        </button>

                        <footer className="vault-specimen-foot">
                          <span className={`vault-seal-badge ${chart.unlocked ? 'is-unlocked' : ''}`}>
                            {chart.unlocked
                              ? `✦ Unsealed · ${chart.followupsRemaining ?? 0} turns · ${chart.reimproviseRemaining ?? 0} re-run`
                              : 'Measured register saved'}
                          </span>

                          <div className="vault-delete-controls">
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDelete(chart.id)}
                                  className="vault-delete-confirm"
                                >
                                  Confirm delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(null)}
                                  className="vault-delete-btn"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(chart.id)}
                                className="vault-delete-btn"
                                aria-label={`Remove ${chart.label} from vault`}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </footer>
                      </article>
                    )
                  })
                )}
              </div>

              <div className="vault-footer-row">
                <span>Stored privately in Neon Postgres</span>
                <button
                  type="button"
                  onClick={async () => { await logout(); closeModal() }}
                  className="vault-signout-btn"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
