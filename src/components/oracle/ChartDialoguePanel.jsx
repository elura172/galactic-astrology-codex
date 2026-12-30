import React, { useEffect, useState } from 'react'
import { MessageSquare, Send, Sparkles, Lock } from 'lucide-react'
import { useAccount } from '../../context/AccountContext'
import { useCodex } from '../../context/CodexContext'
import { REALM_PLATES } from '../../assets/plates'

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
    const dualMirrorPlate = REALM_PLATES.dualMirror
    return (
      <section className="rounded-md border border-[#dfdcd4] bg-[#faf8f4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <div className="w-full sm:w-40 aspect-[16/9] shrink-0 rounded border border-[#dfdcd4] bg-[#f7f6f1] overflow-hidden">
            <img
              src={dualMirrorPlate.src}
              alt={dualMirrorPlate.alt}
              width={dualMirrorPlate.width}
              height={dualMirrorPlate.height}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-contain block"
            />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#5e606e] inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3" /> Deepen Chart Understanding
            </div>
            <h3 className="font-serif text-lg font-medium text-[#141413]">
              Unlock Dual-Mirror Stage-2 Alchemy &amp; 10-Turn Chart Dialogue
            </h3>
            <p className="text-xs font-mono text-[#5e606e]">
              Generates bespoke prose across Earth &amp; Solar frames, saved permanently to your vault with 10 custom follow-up questions.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openPaywallModal(chartKey)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded border border-[#0037b0] bg-[#0037b0] text-white text-xs font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Unlock Reading · $12</span>
        </button>
      </section>
    )
  }

  return (
    <section className="rounded-md border border-[#b8c8ef] bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfdcd4] pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#0037b0]" />
          <h3 className="font-serif text-lg font-medium text-[#141413]">Chart Dialogue</h3>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full border border-[#b8c8ef] bg-[#f4f7fd] text-[#0037b0]">
          {remaining} / 10 turns remaining
        </span>
      </div>

      {messages.length === 0 && (
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#5e606e]">
            Ask a specific question grounded in this chart’s measured Courts, Ecliptic Lattice, and Dual-Mirror invariants:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map(prompt => (
              <button
                key={prompt}
                type="button"
                disabled={sending || remaining <= 0}
                onClick={() => handleAsk(prompt)}
                className="text-left text-[11px] font-mono px-2.5 py-1.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#3d3f4a] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer disabled:opacity-50"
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
                  ? 'bg-[#f4f7fd] border border-[#b8c8ef] text-[#141413] font-mono text-xs ml-6'
                  : 'bg-[#faf8f4] border border-[#dfdcd4] text-[#141413] font-serif whitespace-pre-line mr-4'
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
          className="flex-1 rounded border border-[#c9c6be] bg-[#faf8f4] px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0037b0] focus:bg-white disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={sending || remaining <= 0 || question.trim().length < 3}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#0037b0] text-white text-xs font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? 'Listening…' : 'Ask'}</span>
        </button>
      </form>
    </section>
  )
}
