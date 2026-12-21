import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { BRUSH_MEALS, CHECK_ITEMS, FITNESS_ITEMS, SIMBANG_GABI, brushId, dateOf, keyOf, type Entry, type JournalExtras } from '@/lib/store'
import { DayCard } from './day-card'
import type { SleepSession } from '@/lib/sleep'
import { LargeTitle, Section, haptic } from './ios'

/** The journal: a calendar, and the card for the chosen day (today by default). */
export function JournalView({
  tabs,
  entries,
  photos,
  todayKey,
  onOpen,
  notes,
  steps,
  sleep,
  water,
  checks,
  onSaveNote,
  onAchievements,
  level,
  sleepSessions = [],
  onSetSleep,
  receipts = [],
}: {
  tabs?: import('react').ReactNode
  receipts?: Entry[]
  sleepSessions?: SleepSession[]
  onSetSleep?: (start: number, end: number, replaceId?: string) => void
  /** Food saves (journal notes and other non-food entries are passed separately). */
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  onOpen: (entry: Entry) => void
  /** Written journal entries, one per day. */
  notes: Record<string, Entry>
  steps: Record<string, number>
  sleep: Record<string, number>
  water: Record<string, number>
  checks: { isDone: (dateKey: string, item: string) => boolean }
  onSaveNote: (dateKey: string, text: string, mood: string, extras: JournalExtras) => void
  onAchievements: () => void
  level: { level: number; name: string; points: number; badges: number }
}) {
  const [picked, setPicked] = useState(todayKey)
  const [month, setMonth] = useState(() => {
    const d = dateOf(todayKey)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const foodByDay = useMemo(() => {
    const m: Record<string, Entry[]> = {}
    for (const e of entries) (m[e.dateKey] ??= []).push(e)
    return m
  }, [entries])
  const ids = useMemo(() => [...CHECK_ITEMS.map((c) => c.id as string), ...FITNESS_ITEMS.map((c) => c.id), SIMBANG_GABI, ...BRUSH_MEALS.map(brushId), 'skin-am', 'skin-pm'], [])
  const hasStuff = (k: string) => receipts.some((e) => e.dateKey === k) || !!foodByDay[k] || !!notes[k] || (water[k] ?? 0) > 0 || (steps[k] ?? 0) > 0 || (sleep[k] ?? 0) > 0 || ids.some((id) => checks.isDone(k, id))

  const cells = useMemo(() => {
    const first = month.getDay()
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => keyOf(new Date(month.getFullYear(), month.getMonth(), i + 1)))] as (string | null)[]
  }, [month])
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const pick = (k: string) => {
    haptic(5)
    setPicked(k)
  }
  const thisMonth = month.getFullYear() === dateOf(todayKey).getFullYear() && month.getMonth() === dateOf(todayKey).getMonth()

  return (
    <div className="space-y-6">
      <LargeTitle eyebrow="Your days, as you lived them" title="Journal" />
      {tabs}

      <motion.button
        whileTap={{ scale: 0.98 }}
        onClick={() => {
          haptic()
          onAchievements()
        }}
        className="mx-4 flex w-[calc(100%-2rem)] items-center gap-3 rounded-[18px] p-4 text-left text-white"
        style={{ background: 'linear-gradient(135deg,#ff9f0a,#ff6a00)' }}
      >
        <span className="grid size-[44px] place-items-center rounded-full bg-white/25">
          <Trophy className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] opacity-85">Achievements · Level {level.level}</span>
          <span className="block text-[19px] leading-tight font-bold">{level.name}</span>
          <span className="text-[13px] opacity-85">
            {level.points.toLocaleString()} points · {level.badges} badge{level.badges === 1 ? '' : 's'}
          </span>
        </span>
        <ChevronRight className="size-5 opacity-80" />
      </motion.button>

      <Section
        title={month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        action={
          <span className="flex items-center gap-1">
            <button aria-label="Previous month" onClick={() => shift(-1)} className="grid size-8 place-items-center rounded-full text-[#007aff] active:bg-black/[.06]">
              <ChevronLeft className="size-5" />
            </button>
            <button aria-label="Next month" disabled={thisMonth} onClick={() => shift(1)} className="grid size-8 place-items-center rounded-full text-[#007aff] active:bg-black/[.06] disabled:opacity-30">
              <ChevronRight className="size-5" />
            </button>
          </span>
        }
      >
        <div className="p-3">
          <div className="mb-1 grid grid-cols-7 text-center text-[12px] font-semibold text-[var(--label-2)]">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-1">
            {cells.map((k, i) => {
              if (!k) return <span key={`e${i}`} />
              const future = k > todayKey
              const sel = k === picked
              const today = k === todayKey
              return (
                <button key={k} disabled={future} onClick={() => pick(k)} aria-label={k} aria-pressed={sel} className="flex flex-col items-center py-0.5 disabled:opacity-30">
                  <span
                    className="grid size-9 place-items-center rounded-full text-[16px] tabular-nums"
                    style={{ background: sel ? (today ? '#ff3b30' : 'var(--label)') : 'transparent', color: sel ? '#fff' : today ? '#ff3b30' : 'var(--label)', fontWeight: sel || today ? 700 : 400 }}
                  >
                    {Number(k.slice(8))}
                  </span>
                  <span className="mt-0.5 size-1.5 rounded-full" style={{ background: hasStuff(k) ? '#007aff' : 'transparent' }} />
                </button>
              )
            })}
          </div>
          {picked !== todayKey && (
            <button
              onClick={() => {
                pick(todayKey)
                const d = dateOf(todayKey)
                setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
              }}
              className="mt-2 w-full rounded-[10px] py-2 text-[15px] font-semibold text-[#007aff] active:bg-black/[.04]"
            >
              Back to today
            </button>
          )}
        </div>
      </Section>

      <div className="px-0">
        <DayCard
          key={picked}
          dateKey={picked}
          todayKey={todayKey}
          food={foodByDay[picked] ?? []}
          note={notes[picked]}
          steps={steps[picked] ?? 0}
          sleepMins={sleep[picked] ?? 0}
          glasses={water[picked] ?? 0}
          checks={checks}
          photos={photos}
          onOpen={onOpen}
          onSaveNote={onSaveNote}
          gallery={[...(foodByDay[picked] ?? []).filter((e) => e.hasPhoto).map((e) => ({ id: e.id, label: e.name, kind: 'food' as const })), ...receipts.filter((e) => e.dateKey === picked).map((e) => ({ id: e.id, label: `${e.name} · ₱${e.portion.toLocaleString('en-PH')}`, kind: 'receipt' as const }))]}
          night={sleepSessions.filter((s) => s.dateKey === picked && !s.nap).sort((a, b) => b.end - b.start - (a.end - a.start))[0]}
          onSetSleep={onSetSleep}
        />
      </div>
    </div>
  )
}
