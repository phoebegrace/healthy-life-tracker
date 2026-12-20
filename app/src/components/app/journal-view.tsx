import { useMemo } from 'react'

import { BRUSH_MEALS, CHECK_ITEMS, FITNESS_ITEMS, SIMBANG_GABI, brushId, dateOf, keyOf, type Entry, type JournalExtras } from '@/lib/store'
import { DayCard } from './day-card'
import { LargeTitle } from './ios'

/** The journal: one card per day of your life, newest first. */
export function JournalView({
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
}: {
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
}) {
  // Today, then every earlier day (last 60) with anything in it.
  const days = useMemo(() => {
    const foodDays = new Set(entries.map((e) => e.dateKey))
    const ids = [...CHECK_ITEMS.map((c) => c.id as string), ...FITNESS_ITEMS.map((c) => c.id), SIMBANG_GABI, ...BRUSH_MEALS.map(brushId)]
    const out: string[] = []
    const d = dateOf(todayKey)
    for (let i = 0; i < 60; i++) {
      const k = keyOf(d)
      if (k === todayKey || foodDays.has(k) || notes[k] || (water[k] ?? 0) > 0 || (steps[k] ?? 0) > 0 || (sleep[k] ?? 0) > 0 || ids.some((id) => checks.isDone(k, id))) out.push(k)
      d.setDate(d.getDate() - 1)
    }
    return out
  }, [entries, notes, water, steps, sleep, checks, todayKey])
  const foodByDay = useMemo(() => {
    const m: Record<string, Entry[]> = {}
    for (const e of entries) (m[e.dateKey] ??= []).push(e)
    return m
  }, [entries])

  return (
    <div className="space-y-6">
      <LargeTitle eyebrow="Your days, as you lived them" title="Journal" />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        {days.map((k) => (
          <DayCard
            key={k}
            dateKey={k}
            todayKey={todayKey}
            food={foodByDay[k] ?? []}
            note={notes[k]}
            steps={steps[k] ?? 0}
            sleepMins={sleep[k] ?? 0}
            glasses={water[k] ?? 0}
            checks={checks}
            photos={photos}
            onOpen={onOpen}
            onSaveNote={onSaveNote}
          />
        ))}
      </div>
    </div>
  )
}
