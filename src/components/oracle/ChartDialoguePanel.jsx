import React, { useEffect, useState } from 'react'
import { MessageSquare, Send, Sparkles, Lock } from 'lucide-react'
import { useAccount } from '../../context/AccountContext'
import { useCodex } from '../../context/CodexContext'

const SUGGESTED_QUESTIONS = [
  'How do my tightest Planetary Courts work together in daily craft?',
  'Where is the sharpest tension between my Earth Vessel and Solar Soul Root?',
  'What does my tightest 108° Vow or 180° Mirror ask me to practice?',
]

export default function ChartDialoguePanel({ chartKey }) {
  const { configured, user, getChartUnlock, openPaywallModal, refreshAccount } = useAccount()
  const { readingData, perspective, skyMode } = useCodex()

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
        // ignore
      }
    })()
    return () => { active = false }
  }, [configured, user, unlock, chartKey])

  if (!configured || !chartKey || !readingData?.deepSynthesis) return null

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
    return (
      <section className="rounded-md border border-[var(--rule-soft)] bg-[var(--paper-card)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--quiet)] inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3" /> Deepen Chart Understanding
          </div>
          <h3 className="font-serif text-lg font-medium text-[var(--ink)]">
            Unlock Dual-Mirror Stage-2 Alchemy &amp; 10-Turn Chart Dialogue
          </h3>
          <p className="text-xs font-mono text-[var(--quiet)]">
            Generates bespoke prose across Earth &amp; Solar frames, saved permanently to your vault with 10 custom follow-up questions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openPaywallModal(chartKey)}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded border border-[var(--gold-ink)] bg-[var(--gold-ink)] text-white text-xs font-mono font-medium hover:bg-[var(--blue-hover)] transition-colors cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Unlock Reading · $12</span>
        </button>
      </section>
    )
  }

  return (
    <section className="rounded-md border border-[var(--gold-border)] bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule-soft)] pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[var(--gold-ink)]" />
          <h3 className="font-serif text-lg font-medium text-[var(--ink)]">Chart Dialogue</h3>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)]">
          {remaining} / 10 turns remaining
        </span>
      </div>

      {messages.length === 0 && (
        <div className="space-y-2">
          <p className="text-xs font-mono text-[var(--quiet)]">
            Ask a specific question grounded in this chart’s measured Courts, Ecliptic Lattice, and Dual-Mirror invariants:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map(prompt => (
              <button
                key={prompt}
                type="button"
                disabled={sending || remaining <= 0}
                onClick={() => handleAsk(prompt)}
                className="text-left text-[11px] font-mono px-2.5 py-1.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)] text-[var(--ink-soft)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {messages.length > 0 && (
        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {messages.map(msg => (
            <div
              key={msg.id}
              className={`rounded-md px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[var(--gold-soft)] border border-[var(--gold-border)] text-[var(--ink)] font-mono text-xs ml-6'
                  : 'bg-[var(--paper-card)] border border-[var(--rule-soft)] text-[var(--ink)] font-serif whitespace-pre-line mr-4'
              }`}
            >
              {msg.content}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs font-mono text-red-800">
          {error}
        </div>
      )}

      <form
        onSubmit={e => { e.preventDefault(); handleAsk() }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={e => setQuestion(e.target.value)}
          disabled={sending || remaining <= 0}
          placeholder={remaining > 0 ? 'Ask about a Court, Vow, or Dual-Mirror tension…' : 'All 10 dialogue turns used for this chart'}
          maxLength={600}
          className="flex-1 rounded border border-[var(--rule)] bg-[var(--paper-card)] px-3 py-2 text-xs font-mono focus:border-[var(--gold-ink)] focus:bg-white disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={sending || remaining <= 0 || question.trim().length < 3}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[var(--gold-ink)] text-white text-xs font-mono font-medium hover:bg-[var(--blue-hover)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? 'Listening…' : 'Ask'}</span>
        </button>
      </form>
    </section>
  )
}
