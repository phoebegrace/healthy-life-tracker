import { ArrowUp, Sparkles, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { BottomSheet } from '@/components/motion/bottom-sheet'
import { chatAsk, chatErrorMessage, type ChatMsg } from '@/lib/ai'
import { haptic } from './ios'

const KEY = 'chat-today'
const SUGGEST = ['How did I sleep, naps included?', 'When should I sleep tonight?', 'What should I eat for the rest of today?', 'What’s due this week?', 'What should I focus on today?']

/** Small chat with the app's AI. It sees a snapshot of your days (built when you send), never card or account numbers. Today's chat stays on this phone. */
export function ChatSheet({ open, onClose, context, signedIn }: { open: boolean; onClose: () => void; context: () => string; signedIn: boolean }) {
  const today = new Date().toDateString()
  const [msgs, setMsgs] = useState<ChatMsg[]>(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
      return s?.day === today ? s.msgs : []
    } catch {
      return []
    }
  })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ day: today, msgs }))
    } catch {
      /* storage can be full or off; the chat still works */
    }
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs, today])

  const send = async (q: string) => {
    const question = q.trim()
    if (!question || busy) return
    haptic(5)
    setErr('')
    const next: ChatMsg[] = [...msgs, { role: 'user', content: question }]
    setMsgs(next)
    setText('')
    setBusy(true)
    try {
      const reply = await chatAsk(context(), next)
      setMsgs([...next, { role: 'assistant', content: reply }])
    } catch (e) {
      setErr(chatErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <BottomSheet open={open} onOpenChange={(o) => !o && onClose()} snapPoints={[0.92]} className="ios-sheet lg:max-w-[560px]" title="Ask" description="About your food, sleep, skin, money and work. General guidance, not medical or financial advice.">
      <div className="flex min-h-[55vh] flex-col pb-4">
        {msgs.length > 0 && (
          <button onClick={() => { setMsgs([]); setErr('') }} className="mb-2 flex items-center gap-1 self-end text-[13px] font-semibold text-[var(--label-2)]">
            <Trash2 className="size-3.5" /> Clear chat
          </button>
        )}
        <div className="flex-1 space-y-2.5">
          {msgs.length === 0 && (
            <div className="rounded-[16px] bg-black/[.035] p-3.5">
              <p className="flex items-center gap-1.5 text-[15px] font-semibold">
                <Sparkles className="size-4 text-[#af52de]" /> Ask anything about your days
              </p>
              <p className="mt-1 text-[13px] leading-snug text-[var(--label-2)]">It knows what you’ve logged: sleep and naps, Simbang Gabi, food, skin, steps, money and work tasks.</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {SUGGEST.map((s) => (
                  <button key={s} disabled={!signedIn} onClick={() => void send(s)} className="rounded-full bg-white px-3 py-1.5 text-left text-[14px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] disabled:opacity-50">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <AnimatePresence initial={false}>
            {msgs.map((m, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {m.role === 'user' ? (
                  <p className="max-w-[85%] rounded-[18px] rounded-br-[6px] bg-[#007aff] px-3.5 py-2 text-[16px] leading-snug whitespace-pre-wrap text-white">{m.content}</p>
                ) : (
                  <div className="max-w-[88%] rounded-[18px] rounded-bl-[6px] bg-black/[.06] px-3.5 py-2.5 text-[16px] leading-snug">
                    <Reply text={m.content} />
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {busy && (
            <div className="flex justify-start">
              <span className="flex gap-1 rounded-[18px] rounded-bl-[6px] bg-black/[.06] px-3.5 py-3">
                {[0, 1, 2].map((d) => (
                  <motion.span key={d} className="size-1.5 rounded-full bg-[var(--label-2)]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: d * 0.18 }} />
                ))}
              </span>
            </div>
          )}
          {err && <p className="text-center text-[13px] text-[#ff3b30]">{err}</p>}
          {!signedIn && <p className="text-center text-[13px] text-[var(--label-2)]">Sign in (Settings) to chat.</p>}
          <div ref={end} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void send(text)
          }}
          className="sticky bottom-0 mt-3 flex items-end gap-2 bg-[var(--bg,#f2f2f7)] pt-2"
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void send(text)
              }
            }}
            rows={1}
            placeholder="Ask about your day…"
            aria-label="Message"
            disabled={!signedIn}
            className="max-h-32 min-h-[44px] flex-1 resize-none rounded-[22px] bg-white px-4 py-2.5 text-[16px] shadow-[0_0_0_1px_rgba(0,0,0,.08)] outline-none"
          />
          <motion.button whileTap={{ scale: 0.9 }} type="submit" disabled={!text.trim() || busy || !signedIn} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#007aff] text-white disabled:opacity-40">
            <ArrowUp className="size-5" />
          </motion.button>
        </form>
      </div>
    </BottomSheet>
  )
}

/** **bold** inside a line. */
function Inline({ s }: { s: string }) {
  const parts = s.split(/(\*\*[^*]+\*\*)/g)
  return <>{parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>))}</>
}

/** The assistant's answer: first line stands out, bold labels become small headings, "• " lines become a tidy list. */
function Reply({ text }: { text: string }) {
  const lines = text.replace(/^#+\s*/gm, '').split('\n').map((l) => l.trimEnd())
  const out: import('react').ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (!list.length) return
    out.push(
      <ul key={`ul${out.length}`} className="mt-1 space-y-1">
        {list.map((l, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-[var(--label-2)]" />
            <span className="min-w-0"><Inline s={l} /></span>
          </li>
        ))}
      </ul>,
    )
    list = []
  }
  let first = true
  for (const l of lines) {
    const t = l.trim()
    if (!t) { flush(); continue }
    const bullet = t.match(/^(?:[•\-*]|\d+[.)])\s+(.*)$/)
    if (bullet) { list.push(bullet[1]); first = false; continue }
    flush()
    const label = t.match(/^\*\*([^*]+)\*\*:?$/)
    if (label) out.push(<p key={`h${out.length}`} className="mt-2.5 text-[13px] font-semibold tracking-wide text-[var(--label-2)] uppercase">{label[1].replace(/:$/, '')}</p>)
    else out.push(<p key={`p${out.length}`} className={first ? 'font-semibold' : 'mt-1.5'}><Inline s={t} /></p>)
    first = false
  }
  flush()
  return <>{out}</>
}
