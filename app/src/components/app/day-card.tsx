import { fmtClock, fmtMins } from '@/lib/sleep'
import { Check, PenLine } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { MEALS, fmt, groupByMeal } from '@/lib/meals'
import { BRUSH_MEALS, CHECK_ITEMS, FITNESS_ITEMS, SIMBANG_GABI, WATER_GOAL, brushId, dateOf, extrasOf, type Entry, type JournalExtras } from '@/lib/store'
import { haptic } from './ios'
import { glassesText } from './water-card'
import { Glyph } from '@/components/app/glyph'

export const MOODS = ['😄', '🙂', '😐', '😔', '😣'] as const
const SLEEP = [5, 6, 7, 8, 9]
const ENERGY = ['🪫', '😴', '🙂', '⚡️', '🔥']

type Checks = { isDone: (dateKey: string, item: string) => boolean }

function Chips<T extends string | number>({ label, options, value, onChange, render }: { label: string; options: readonly T[]; value?: T; onChange: (v?: T) => void; render: (v: T) => import('react').ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-[var(--label-2)]">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <motion.button
            key={String(o)}
            role="radio"
            aria-checked={value === o}
            whileTap={{ scale: 0.92 }}
            onClick={() => onChange(value === o ? undefined : o)}
            className={`min-w-11 rounded-full px-3 py-1.5 text-[15px] transition-colors ${value === o ? 'bg-[#007aff] font-semibold text-white' : 'bg-black/[.05]'}`}
          >
            {render(o)}
          </motion.button>
        ))}
      </div>
    </div>
  )
}

const field = 'w-full rounded-[12px] bg-black/[.04] px-3.5 py-2.5 text-[16px] leading-snug outline-none focus:ring-2 focus:ring-[#007aff]/40'

/** One day of life: how it felt, what you wrote, and what you did. */
export function DayCard({
  dateKey,
  todayKey,
  food,
  note,
  steps,
  sleepMins,
  glasses,
  checks,
  onSaveNote,
  night,
  onSetSleep,
  photos = {},
  gallery = [],
}: {
  gallery?: { id: string; label: string; kind: 'food' | 'receipt' }[]
  night?: { id: string; start: number; end: number }
  onSetSleep?: (start: number, end: number, replaceId?: string) => void
  dateKey: string
  todayKey: string
  food: Entry[]
  note?: Entry
  steps: number
  sleepMins: number
  glasses: number
  checks: Checks
  photos?: Record<string, string>
  onOpen?: (e: Entry) => void
  onSaveNote: (dateKey: string, text: string, mood: string, extras: JournalExtras) => void
}) {
  const text = note?.note ?? ''
  const mood = note?.name ?? ''
  const extras = extrasOf(note)
  const [editing, setEditing] = useState(false)
  const [zoom, setZoom] = useState<string | null>(null)
  const hhmm = (t: number) => {
    const x = new Date(t)
    return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`
  }
  const initDraft = () => ({ text, mood, ...extrasOf(note), bed: night ? hhmm(night.start) : '', wake: night ? hhmm(night.end) : '' })
  const [draft, setDraft] = useState(initDraft)
  useEffect(() => {
    if (!editing) setDraft(initDraft())
  }, [note, text, mood, editing, night]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Bedtime and wake-up on this day; bedtime after wake-up means the night before. */
  const sleepRange = (bed: string, wake: string) => {
    if (!bed || !wake) return null
    const [wh, wm] = wake.split(':').map(Number)
    const [bh, bm] = bed.split(':').map(Number)
    const end = dateOf(dateKey)
    end.setHours(wh, wm, 0, 0)
    const start = new Date(end)
    start.setHours(bh, bm, 0, 0)
    if (start >= end) start.setDate(start.getDate() - 1)
    return { start: start.getTime(), end: end.getTime() }
  }
  const draftRange = sleepRange(draft.bed, draft.wake)

  const isToday = dateKey === todayKey
  const d = dateOf(dateKey)
  const title = isToday ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'long' })
  const sub = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })

  const meals = groupByMeal(food)
  const mealCount = MEALS.filter((m) => meals[m.id].length).length
  const kcal = food.reduce((s, e) => s + e.kcal, 0)
  const brushed = BRUSH_MEALS.filter((m) => checks.isDone(dateKey, brushId(m))).length
  const done = [...CHECK_ITEMS, ...FITNESS_ITEMS].filter((it) => checks.isDone(dateKey, it.id)).map((it) => it.label)
  if (checks.isDone(dateKey, SIMBANG_GABI)) done.push('Simbang Gabi')

  const chips: { label: string; good?: boolean }[] = []
  if (night) chips.push({ label: `${fmtClock(night.start)}–${fmtClock(night.end)} · ${fmtMins(sleepMins || (night.end - night.start) / 60000)}`, good: (sleepMins || (night.end - night.start) / 60000) >= 420 })
  else if (sleepMins > 0) chips.push({ label: `${fmtMins(sleepMins)} sleep`, good: sleepMins >= 420 })
  else if (extras.sleep) chips.push({ label: `${extras.sleep}${extras.sleep >= 9 ? '+' : ''}h sleep`, good: extras.sleep >= 7 })
  if (extras.energy) chips.push({ label: `Energy ${extras.energy}/5` })
  if (steps > 0) chips.push({ label: `${fmt(steps)} steps` })
  for (const l of done) chips.push({ label: `${l}`, good: true })
  if (glasses > 0) chips.push({ label: `${glassesText(glasses)}/${WATER_GOAL}`, good: glasses >= WATER_GOAL })
  if (brushed) chips.push({ label: `${brushed}/3`, good: brushed === 3 })
  if (food.length) chips.push({ label: `${mealCount} ${mealCount === 1 ? 'meal' : 'meals'} · ${fmt(kcal)} kcal` })

  const hasWords = !!(text || extras.highlight || extras.grateful)

  const save = () => {
    onSaveNote(dateKey, draft.text.trim(), draft.mood, {
      highlight: draft.highlight?.trim() || undefined,
      grateful: draft.grateful?.trim() || undefined,
      sleep: draftRange ? undefined : draft.sleep,
      energy: draft.energy,
    })
    if (draftRange && onSetSleep && (!night || night.start !== draftRange.start || night.end !== draftRange.end)) onSetSleep(draftRange.start, draftRange.end, night?.id)
    setEditing(false)
    haptic()
  }

  return (
    <div className="ios-card overflow-hidden" data-reveal>
      <div className="flex items-center gap-3 px-4 pt-3.5 pb-2">
        <div className="min-w-0 flex-1">
          <p className="text-[20px] leading-tight font-bold tracking-[-0.01em]">{title}</p>
          <p className="text-[14px] text-[var(--label-2)]">{sub}</p>
        </div>
        {mood && !editing && <span className="leading-none"><Glyph e={mood} className="size-8" /></span>}
      </div>

      <AnimatePresence initial={false} mode="wait">
        {editing ? (
          <motion.div key="edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-3.5 px-4 pb-4">
            <Chips label="Mood" options={MOODS} value={draft.mood as (typeof MOODS)[number]} onChange={(v) => setDraft({ ...draft, mood: v ?? '' })} render={(v) => <Glyph e={v} className="size-6" />} />
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-[var(--label-2)]">Highlight of the day</p>
              <input className={field} value={draft.highlight ?? ''} onChange={(e) => setDraft({ ...draft, highlight: e.target.value })} placeholder="The best part of today" />
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-[var(--label-2)]">Dear diary</p>
              <textarea value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} rows={4} placeholder="What happened? How did you feel?" className={`${field} resize-none`} />
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-[var(--label-2)]">Grateful for</p>
              <input className={field} value={draft.grateful ?? ''} onChange={(e) => setDraft({ ...draft, grateful: e.target.value })} placeholder="One thing you're thankful for" />
            </div>
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-[var(--label-2)] uppercase">Sleep last night</p>
              <div className="flex gap-3">
                <label className="flex-1">
                  <span className="block text-[13px] text-[var(--label-2)]">Fell asleep</span>
                  <input type="time" value={draft.bed} onChange={(e) => setDraft({ ...draft, bed: e.target.value })} className={`${field} mt-1`} />
                </label>
                <label className="flex-1">
                  <span className="block text-[13px] text-[var(--label-2)]">Woke up</span>
                  <input type="time" value={draft.wake} onChange={(e) => setDraft({ ...draft, wake: e.target.value })} className={`${field} mt-1`} />
                </label>
              </div>
              {draftRange && <p className="mt-1.5 text-[14px] font-semibold" style={{ color: draftRange.end - draftRange.start >= 7 * 3600000 ? '#248a3d' : 'var(--label-2)' }}><Glyph e="😴" /> {fmtMins((draftRange.end - draftRange.start) / 60000)} of sleep</p>}
            </div>
            {!draftRange && <Chips label="Or just the hours" options={SLEEP} value={draft.sleep} onChange={(v) => setDraft({ ...draft, sleep: v })} render={(v) => (v === 9 ? '9h+' : `${v}h`)} />}
            <Chips label="Energy" options={[1, 2, 3, 4, 5]} value={draft.energy} onChange={(v) => setDraft({ ...draft, energy: v })} render={(v) => <Glyph e={ENERGY[v - 1]} className="size-6" />} />
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setEditing(false)} className="rounded-full px-4 py-2 text-[15px] text-[var(--label-2)]">
                Cancel
              </button>
              <motion.button whileTap={{ scale: 0.95 }} onClick={save} className="flex items-center gap-1.5 rounded-full bg-[#007aff] px-4 py-2 text-[15px] font-semibold text-white">
                <Check className="size-4" strokeWidth={3} /> Save
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <motion.button key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditing(true)} className="block w-full space-y-2 px-4 pb-3 text-left">
            {hasWords ? (
              <>
                {extras.highlight && <p className="text-[17px] leading-snug font-semibold"><Glyph e="✨" /> {extras.highlight}</p>}
                {text && <p className="text-[16px] leading-snug whitespace-pre-wrap">{text}</p>}
                {extras.grateful && (
                  <p className="text-[15px] leading-snug text-[var(--label-2)]">
                    <span className="font-semibold text-[var(--label)]">Grateful for:</span> {extras.grateful}
                  </p>
                )}
              </>
            ) : (
              <p className="flex items-center gap-2 text-[16px] text-[#007aff]">
                <PenLine className="size-[17px]" /> {isToday ? 'How was your day? Tap to write.' : 'Write about this day'}
              </p>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {chips.length > 0 && !editing && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-4">
          {chips.map((c) => (
            <span key={c.label} className={`rounded-full px-2.5 py-1 text-[13px] font-medium ${c.good ? 'bg-[#34c759]/12 text-[#248a3d]' : 'bg-black/[.05] text-[var(--label-2)]'}`}>
              {c.label}
            </span>
          ))}
        </div>
      )}
      {gallery.filter((g) => photos[g.id]).length > 0 && !editing && (
        <div className="px-4 pb-4">
          <p className="mb-1.5 text-[12px] font-semibold tracking-wide text-[var(--label-2)] uppercase">Photos</p>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
            {gallery
              .filter((g) => photos[g.id])
              .map((g) => (
                <button key={g.id} onClick={() => setZoom(g.id)} className="relative shrink-0">
                  <img src={photos[g.id]} alt={g.label} className="size-[76px] rounded-[12px] object-cover shadow-[0_2px_8px_rgba(0,0,0,.12)]" />
                  <span className="absolute bottom-1 left-1 rounded-full bg-black/55 p-1 text-white"><Glyph e={g.kind === 'receipt' ? '🧾' : '🍽'} color={false} className="size-3" /></span>
                </button>
              ))}
          </div>
        </div>
      )}
      <AnimatePresence>
        {zoom && photos[zoom] && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoom(null)}
            className="fixed inset-0 z-[90] grid place-items-center bg-black/80 p-5"
            aria-label="Close photo"
          >
            <img src={photos[zoom]} alt="" className="max-h-[80vh] max-w-full rounded-[16px] object-contain" />
            <span className="absolute bottom-[max(24px,env(safe-area-inset-bottom))] text-[15px] font-semibold text-white">{gallery.find((g) => g.id === zoom)?.label}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
