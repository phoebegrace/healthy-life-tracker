import { Camera, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { MEALS, fmt, groupByMeal, mealOf, timeOf, type MealId } from '@/lib/meals'
import { CHECK_ITEMS, FITNESS_ITEMS, SIMBANG_GABI, SPIRITUAL_ITEMS, BRUSH_MEALS, brushId, dateOf, keyOf, type Entry } from '@/lib/store'
import { DayCard } from './day-card'
import { DieCut } from './die-cut'
import { IOSButton, IconSquare, LargeTitle, Row, Section, Segmented } from './ios'
import { MonthGrid } from './month-grid'

type View = 'days' | 'moments' | 'month' | 'list'

/** Saves grouped into moments: one card per meal per day, newest first. */
function toMoments(entries: Entry[]) {
  const groups = new Map<string, Entry[]>()
  for (const e of [...entries].sort((a, b) => a.createdAt - b.createdAt)) {
    const k = `${e.dateKey}|${mealOf(e.createdAt)}`
    const g = groups.get(k)
    if (g) g.push(e)
    else groups.set(k, [e])
  }
  return [...groups.values()].sort((a, b) => b[b.length - 1].createdAt - a[a.length - 1].createdAt)
}

// Loose "table" layouts for up to six stickers: [left %, top %, rotation].
const LAYOUTS: [number, number, number][][] = [
  [[50, 50, -3]],
  [[32, 52, -6], [68, 48, 5]],
  [[24, 44, -7], [55, 58, 4], [80, 40, 9]],
  [[22, 36, -6], [50, 64, 5], [76, 32, 8], [82, 72, -4]],
  [[18, 36, -6], [42, 66, 5], [60, 30, -3], [82, 62, 7], [30, 82, 3]],
  [[16, 34, -6], [38, 68, 5], [56, 32, -3], [78, 64, 7], [86, 24, -8], [28, 86, 3]],
]

export function JournalView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onSelect,
  onOpen,
  onCamera,
  onAddMeal,
  notes,
  water,
  checks,
  onSaveNote,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
  onOpen: (entry: Entry) => void
  onCamera: () => void
  /** Add a food to this meal on this day. */
  onAddMeal: (meal: MealId, dateKey: string) => void
  /** Written journal entries, one per day. */
  notes: Record<string, Entry>
  water: Record<string, number>
  checks: { isDone: (dateKey: string, item: string) => boolean }
  onSaveNote: (dateKey: string, text: string, mood: string) => void
}) {
  const [view, setView] = useState<View>('days')
  // Today, then every earlier day (last 60) with anything in it: food, words, water or ticks.
  const days = useMemo(() => {
    const foodDays = new Set(entries.map((e) => e.dateKey))
    const ids = [...CHECK_ITEMS.map((c) => c.id as string), ...SPIRITUAL_ITEMS.map((c) => c.id), ...FITNESS_ITEMS.map((c) => c.id), SIMBANG_GABI, ...BRUSH_MEALS.map(brushId)]
    const out: string[] = []
    const d = dateOf(todayKey)
    for (let i = 0; i < 60; i++) {
      const k = keyOf(d)
      if (k === todayKey || foodDays.has(k) || notes[k]?.note || notes[k]?.name || (water[k] ?? 0) > 0 || ids.some((id) => checks.isDone(k, id))) out.push(k)
      d.setDate(d.getDate() - 1)
    }
    return out
  }, [entries, notes, water, checks, todayKey])
  const foodByDay = useMemo(() => {
    const m: Record<string, Entry[]> = {}
    for (const e of entries) (m[e.dateKey] ??= []).push(e)
    return m
  }, [entries])
  const moments = useMemo(() => toMoments(entries), [entries])
  const dishes = useMemo(() => {
    const m = new Map<string, { name: string; count: number; latest: Entry; kcal: number }>()
    for (const e of entries) {
      const k = e.name.trim().toLowerCase()
      const cur = m.get(k)
      if (cur) {
        cur.count++
        cur.kcal += e.kcal
        if (e.createdAt > cur.latest.createdAt) cur.latest = e
      } else m.set(k, { name: e.name, count: 1, latest: e, kcal: e.kcal })
    }
    return [...m.values()].sort((a, b) => b.count - a.count || b.latest.createdAt - a.latest.createdAt)
  }, [entries])
  const dayItems = entries.filter((e) => e.dateKey === selectedKey)
  const todayMeals = useMemo(() => groupByMeal(entries.filter((e) => e.dateKey === todayKey)), [entries, todayKey])
  const emptyToday = MEALS.filter((m) => todayMeals[m.id].length === 0)
  const dayLabel = (k: string) => (k === todayKey ? 'Today' : dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))

  return (
    <div className="space-y-6">
      <LargeTitle eyebrow="Your days, as you lived them" title="Journal" />
      <Segmented
        label="Journal view"
        value={view}
        onChange={setView}
        className="lg:max-w-[420px]"
        options={[
          { value: 'days', label: 'Days' },
          { value: 'moments', label: 'Meals' },
          { value: 'month', label: 'Month' },
          { value: 'list', label: 'List' },
        ]}
      />

      {view === 'days' ? (
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          {days.map((k) => (
            <DayCard
              key={k}
              dateKey={k}
              todayKey={todayKey}
              food={foodByDay[k] ?? []}
              note={notes[k]}
              glasses={water[k] ?? 0}
              checks={checks}
              photos={photos}
              onOpen={onOpen}
              onSaveNote={onSaveNote}
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <Section footer="Snap a meal and it lands here as a sticker.">
          <div className="p-6 text-center">
            <p className="text-[17px] font-semibold">No Saves Yet</p>
            <IOSButton icon={<Camera className="size-[19px]" />} onClick={onCamera} className="mx-auto mt-4">
              Snap Food
            </IOSButton>
          </div>
        </Section>
      ) : view === 'moments' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {emptyToday.length > 0 && (
            <Section title="Still to log today" className="lg:col-span-2">
              {emptyToday.map((m) => (
                <Row
                  key={m.id}
                  onClick={() => onAddMeal(m.id, todayKey)}
                  leading={<IconSquare icon={m.icon} color={m.color} />}
                  title={m.label}
                  subtitle={m.hint}
                  trailing={
                    <span className="flex items-center gap-1 text-[#007aff]">
                      <Plus className="size-[18px]" strokeWidth={2.4} /> Add
                    </span>
                  }
                />
              ))}
            </Section>
          )}
          {moments.map((items, mi) => {
            const first = items[0]
            const meal = MEALS.find((m) => m.id === mealOf(first.createdAt))!
            const total = items.reduce((s, e) => s + e.kcal, 0)
            const shown = items.slice(0, 6)
            const layout = LAYOUTS[shown.length - 1]
            return (
              <motion.div key={first.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(mi, 6) * 0.04, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
                <Section>
                  <div className="flex items-center gap-3 border-b border-[var(--separator)] px-4 py-3">
                    <IconSquare icon={meal.icon} color={meal.color} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[17px] font-semibold">{meal.label}</p>
                      <p className="text-[14px] text-[var(--label-2)]">
                        {dayLabel(first.dateKey)} · {timeOf(first.createdAt)}
                      </p>
                    </div>
                    <p className="text-right text-[15px] text-[var(--label-2)] tabular-nums">
                      {items.length} {items.length === 1 ? 'save' : 'saves'}
                      <br />
                      {fmt(total)} kcal
                    </p>
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      onClick={() => onAddMeal(meal.id, first.dateKey)}
                      aria-label={`Add another food to ${meal.label}`}
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-[#007aff]/10 text-[#007aff]"
                    >
                      <Plus className="size-[18px]" strokeWidth={2.4} />
                    </motion.button>
                  </div>
                  <div className="relative h-[250px] w-full">
                    {shown.map((e, i) => {
                      const [x, y, r] = layout[i]
                      return (
                        <motion.button
                          key={e.id}
                          onClick={() => onOpen(e)}
                          aria-label={`Open ${e.name}`}
                          className="absolute w-[30%] max-w-[140px]"
                          style={{ left: `${x}%`, top: `${y}%`, zIndex: i }}
                          initial={{ opacity: 0, scale: 0.4, x: '-50%', y: '-50%', rotate: 0 }}
                          animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%', rotate: r }}
                          whileTap={{ scale: 0.94 }}
                          transition={{ type: 'spring', stiffness: 260, damping: 17, delay: 0.1 + i * 0.06 }}
                        >
                          <DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} alt={e.name} className="shadow-[0_8px_20px_rgba(0,0,0,.12)]" />
                          <span className="label-tag mt-[-10px] inline-block max-w-full truncate">{e.name}</span>
                        </motion.button>
                      )
                    })}
                  </div>
                </Section>
              </motion.div>
            )
          })}
        </div>
      ) : view === 'month' ? (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Section>
            <div className="p-4">
              <MonthGrid entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onSelect={onSelect} />
            </div>
          </Section>
          <Section title={dayLabel(selectedKey)} footer={`${dayItems.length} ${dayItems.length === 1 ? 'save' : 'saves'} · ${fmt(dayItems.reduce((s, e) => s + e.kcal, 0))} kcal`}>
            {dayItems.length ? (
              dayItems.map((e) => (
                <Row
                  key={e.id}
                  onClick={() => onOpen(e)}
                  leading={<DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} size="sm" className="w-11" />}
                  title={e.name}
                  subtitle={timeOf(e.createdAt)}
                  trailing={<span className="tabular-nums">{fmt(e.kcal)}</span>}
                  chevron
                />
              ))
            ) : (
              <p className="p-6 text-center text-[15px] text-[var(--label-2)]">No saves on this day.</p>
            )}
          </Section>
        </div>
      ) : (
        <Section footer="Every dish you have saved, most often first.">
          {dishes.map((d) => (
            <Row
              key={d.name}
              onClick={() => onOpen(d.latest)}
              leading={<DieCut src={photos[d.latest.id]} sticker={d.latest.sticker} foodId={d.latest.foodId} size="sm" className="w-11" />}
              title={d.name}
              subtitle={`Last ${dayLabel(d.latest.dateKey)} · about ${fmt(d.kcal / d.count)} kcal`}
              trailing={<span className="font-semibold text-[var(--label)] tabular-nums">{d.count}×</span>}
              chevron
            />
          ))}
        </Section>
      )}
    </div>
  )
}
