import { fmtMins } from '@/lib/sleep'
import { Check, PenLine } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { MEALS, fmt, groupByMeal } from '@/lib/meals'
import { BRUSH_MEALS, CHECK_ITEMS, FITNESS_ITEMS, SIMBANG_GABI, WATER_GOAL, brushId, dateOf, extrasOf, type Entry, type JournalExtras } from '@/lib/store'
import { haptic } from './ios'
import { glassesText } from './water-card'

export const MOODS = ['😄', '🙂', '😐', '😔', '😣'] as const
const SLEEP = [5, 6, 7, 8, 9]
const ENERGY = ['🪫', '😴', '🙂', '⚡️', '🔥']

type Checks = { isDone: (dateKey: string, item: string) => boolean }

function Chips<T extends string | number>({ label, options, value, onChange, render }: { label: string; options: readonly T[]; value?: T; onChange: (v?: T) => void; render: (v: T) => string }) {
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
}: {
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
  const [draft, setDraft] = useState({ text, mood, ...extras })
  useEffect(() => {
    if (!editing) setDraft({ text, mood, ...extrasOf(note) })
  }, [note, text, mood, editing])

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
  if (sleepMins > 0) chips.push({ label: `😴 ${fmtMins(sleepMins)} sleep`, good: sleepMins >= 420 })
  else if (extras.sleep) chips.push({ label: `😴 ${extras.sleep}${extras.sleep >= 9 ? '+' : ''}h sleep`, good: extras.sleep >= 7 })
  if (extras.energy) chips.push({ label: `${ENERGY[extras.energy - 1]} energy ${extras.energy}/5` })
  if (steps > 0) chips.push({ label: `👟 ${fmt(steps)} steps` })
  for (const l of done) chips.push({ label: `✓ ${l}`, good: true })
  if (glasses > 0) chips.push({ label: `💧 ${glassesText(glasses)}/${WATER_GOAL}`, good: glasses >= WATER_GOAL })
  if (brushed) chips.push({ label: `🪥 ${brushed}/3`, good: brushed === 3 })
  if (food.length) chips.push({ label: `🍽 ${mealCount} ${mealCount === 1 ? 'meal' : 'meals'} · ${fmt(kcal)} kcal` })

  const hasWords = !!(text || extras.highlight || extras.grateful)

  const save = () => {
    onSaveNote(dateKey, draft.text.trim(), draft.mood, {
      highlight: draft.highlight?.trim() || undefined,
      grateful: draft.grateful?.trim() || undefined,
      sleep: draft.sleep,
      energy: draft.energy,
    })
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
        {mood && !editing && <span className="text-[30px] leading-none">{mood}</span>}
      </div>

      <AnimatePresence initial={false} mode="wait">
        {editing ? (
          <motion.div key="edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-3.5 px-4 pb-4">
            <Chips label="Mood" options={MOODS} value={draft.mood as (typeof MOODS)[number]} onChange={(v) => setDraft({ ...draft, mood: v ?? '' })} render={(v) => v} />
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
            <Chips label="Sleep last night" options={SLEEP} value={draft.sleep} onChange={(v) => setDraft({ ...draft, sleep: v })} render={(v) => (v === 9 ? '9h+' : `${v}h`)} />
            <Chips label="Energy" options={[1, 2, 3, 4, 5]} value={draft.energy} onChange={(v) => setDraft({ ...draft, energy: v })} render={(v) => ENERGY[v - 1]} />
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
                {extras.highlight && <p className="text-[17px] leading-snug font-semibold">✨ {extras.highlight}</p>}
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
    </div>
  )
}
