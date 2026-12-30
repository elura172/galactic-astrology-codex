import React, { useEffect, useState } from 'react'
import { Compass, Lock, MessageSquare, Send, Sparkles } from 'lucide-react'
import { useAccount } from '../../context/AccountContext'
import { useCodex } from '../../context/CodexContext'
import { REALM_PLATES } from '../../assets/plates'
import { extractDialogueCitations } from '../../utils/dialogue-citations'

const SUGGESTED_QUESTIONS = [
  'How do my tightest Planetary Courts work together in daily craft?',
  'Where is the sharpest tension between my Earth Vessel and Solar Soul Root?',
  'What does my tightest 108° Vow or 180° Mirror ask me to practice?',
]

export default function ChartDialoguePanel({ chartKey }) {
  const { configured, user, getChartUnlock, openPaywallModal, refreshAccount } = useAccount()
  const {
    glyphs,
    readingData,
    perspective,
    skyMode,
    setSelectedSeat,
    setActiveHighlight,
    setActiveTab,
  } = useCodex()

  const unlock = chartKey ? getChartUnlock(chartKey) : null
  const [messages, setMessages] = useState([])
  const [remaining, setRemaining] = useState(unlock?.followupsRemaining ?? 10)
  const [question, setQuestion] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    setRemaining(unlock?.followupsRemaining ?? 10)
  }, [unlock?.followupsRemaining])

  useEffect(() => {
    if (!configured || !user || !unlock || !chartKey) {
      setMessages([])
      return
    }
    let active = true
    ;(async () => {
      try {
        const res = await fetch(`/api/dialogue?chartKey=${encodeURIComponent(chartKey)}`, {
          credentials: 'same-origin',
        })
        const data = await res.json().catch(() => null)
        if (active && res.ok && data?.ok) {
          setMessages(data.messages || [])
          setRemaining(data.followupsRemaining ?? 0)
        }
      } catch {
        // ignore network hiccup on initial load
      }
    })()
    return () => { active = false }
  }, [configured, user, unlock, chartKey])

  if (!configured || !chartKey || !readingData?.deepSynthesis) return null

  const inspectSeatOnMandala = (seatNumber) => {
    if (!Number.isInteger(seatNumber)) return
    setSelectedSeat(seatNumber)
    setActiveHighlight({ type: 'seat', id: seatNumber })
    setActiveTab('mandala')
  }

  const handleAsk = async (textToAsk) => {
    const q = String(textToAsk ?? question).trim()
    if (q.length < 3 || sending) return
    setSending(true)
    setError(null)
    try {
      const speakingGates = (readingData.gatesOcc || [])
        .filter(g => !g.silent)
        .map(g => `Gate ${g.gate} (${g.name}: ${g.contacts?.[0]?.glyph?.name || 'Active'})`)
        .join(', ')

      const packet = {
        perspective,
        skyMode,
        speakingGatesSummary: speakingGates,
        ...readingData.deepSynthesis,
      }

      const res = await fetch('/api/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ chartKey, question: q, packet }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not complete dialogue turn.')
      }
      setMessages(prev => [...prev, data.userMessage, data.assistantMessage])
      setRemaining(data.followupsRemaining)
      setQuestion('')
      refreshAccount()
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  if (!user || !unlock) {
    const dualMirrorPlate = REALM_PLATES.dualMirror
    return (
      <section className="dialogue-folio is-locked" aria-label="Chart Marginalia Invitation">
        <div className="dialogue-locked-grid">
          <div className="dialogue-locked-lead">
            <div className="dialogue-locked-plate">
              <img
                src={dualMirrorPlate.src}
                alt={dualMirrorPlate.alt}
                width={dualMirrorPlate.width}
                height={dualMirrorPlate.height}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="high-signal-seal-body">
              <div className="high-signal-seal-kicker">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>High-Signal Offering &amp; Chart Marginalia</span>
              </div>
              <h3 className="high-signal-seal-title">
                Unseal Single-Shot Reading &amp; 10-Turn Marginalia Dialogue
              </h3>
              <p className="high-signal-seal-copy">
                Commission a fresh Gemini 4 Neon monograph across Earth &amp; Solar frames, archived permanently
                in your Celestial Vault with 10 wheel-linked follow-up inquiries.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openPaywallModal(chartKey)}
            className="high-signal-seal-cta"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unseal Offering · $12</span>
          </button>
        </div>
      </section>
    )
  }

  const isSolar = perspective === 'heliocentric'

  return (
    <section className="dialogue-folio" aria-label="Chart Marginalia Dialogue">
      <header className="dialogue-telemetry-bar">
        <div className="dialogue-telemetry-left">
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          <h3 className="dialogue-title">Chart Marginalia</h3>
          <span className={`dialogue-frame-pill ${isSolar ? 'is-solar' : 'is-earth'}`}>
            {isSolar ? '☉ Solar Root' : '⊕ Earth Vessel'}
          </span>
          <span className="dialogue-frame-pill">
            {skyMode === 'live' ? 'Live Sky' : 'Natal Sky'}
          </span>
        </div>
        <span className="dialogue-turns-badge">
          {remaining} / 10 turns remaining
        </span>
      </header>

      <div className="dialogue-body">
        {messages.length === 0 && (
          <div className="space-y-2.5">
            <p className="vault-specimen-meta">
              Pose a direct inquiry grounded in your chart’s measured Planetary Courts, Ecliptic Lattice chords,
              and Dual-Mirror invariants. Cited Codex seats appear as interactive Mandala markers.
            </p>
            <div className="dialogue-suggestions">
              {SUGGESTED_QUESTIONS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending || remaining <= 0}
                  onClick={() => handleAsk(prompt)}
                  className="dialogue-suggestion-chip"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.length > 0 && (
          <div className="dialogue-transcript" role="log" aria-live="polite">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user'
              const turnNum = String(Math.floor(idx / 2) + 1).padStart(2, '0')
              const citations = !isUser
                ? extractDialogueCitations(msg.content, {
                    glyphs,
                    gatesOcc: readingData?.gatesOcc || [],
                    readingData,
                  })
                : []

              return (
                <article
                  key={msg.id || `${msg.role}-${idx}`}
                  className={`dialogue-entry ${isUser ? 'dialogue-entry-user' : 'dialogue-entry-alchemist'}`}
                >
                  <div className="dialogue-entry-gutter">
                    <span>{isUser ? `Q·${turnNum}` : `A·${turnNum}`}</span>
                  </div>
                  <div className="dialogue-entry-content">
                    <div>{msg.content}</div>
                    {!isUser && msg.model && (
                      <div className="dialogue-entry-meta">
                        Transmitted via {msg.model}
                      </div>
                    )}
                    {citations.length > 0 && (
                      <div className="dialogue-citations" aria-label="Cited Mandala seats">
                        <span className="dialogue-citations-label">Mandala Seats</span>
                        {citations.map(c => (
                          <button
                            key={`${msg.id || idx}-seat-${c.seatNumber}`}
                            type="button"
                            onClick={() => inspectSeatOnMandala(c.seatNumber)}
                            className="dialogue-citation-chip"
                            title={`Inspect Seat ${String(c.seatNumber).padStart(3, '0')} (${c.name}) on the Mandala`}
                          >
                            <Compass className="w-3 h-3" aria-hidden="true" />
                            <span>{c.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {error && (
          <div className="vault-error" role="alert">
            {error}
          </div>
        )}

        <form
          onSubmit={e => { e.preventDefault(); handleAsk() }}
          className="dialogue-form"
        >
          <input
            type="text"
            value={question}
            onChange={e => setQuestion(e.target.value)}
            disabled={sending || remaining <= 0}
            aria-label="Ask a follow-up question about this chart"
            placeholder={remaining > 0 ? 'Inquire into a Planetary Court, Vow, or Dual-Mirror tension…' : 'All 10 marginalia turns archived for this chart'}
            className="dialogue-input"
          />
          <button
            type="submit"
            disabled={sending || remaining <= 0 || question.trim().length < 3}
            className="vault-btn-primary"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{sending ? 'Listening…' : 'Inquire'}</span>
          </button>
        </form>
      </div>
    </section>
  )
}
