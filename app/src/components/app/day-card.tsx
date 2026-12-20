import { Check, PenLine } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { MEALS, fmt, groupByMeal } from '@/lib/meals'
import { BRUSH_MEALS, CHECK_ITEMS, FITNESS_ITEMS, SIMBANG_GABI, SPIRITUAL_ITEMS, WATER_GOAL, brushId, dateOf, type Entry } from '@/lib/store'
import { DieCut } from './die-cut'
import { haptic } from './ios'
import { glassesText } from './water-card'

export const MOODS = ['😄', '🙂', '😐', '😔', '😣'] as const

type Checks = { isDone: (dateKey: string, item: string) => boolean }

/** One day of life: how it felt, what you wrote, and what you did. */
export function DayCard({
  dateKey,
  todayKey,
  food,
  note,
  glasses,
  checks,
  photos,
  onOpen,
  onSaveNote,
}: {
  dateKey: string
  todayKey: string
  food: Entry[]
  note?: Entry
  glasses: number
  checks: Checks
  photos: Record<string, string>
  onOpen: (e: Entry) => void
  onSaveNote: (dateKey: string, text: string, mood: string) => void
}) {
  const text = note?.note ?? ''
  const mood = note?.name ?? ''
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(text)
  const [draftMood, setDraftMood] = useState(mood)
  useEffect(() => {
    if (!editing) {
      setDraft(text)
      setDraftMood(mood)
    }
  }, [text, mood, editing])

  const isToday = dateKey === todayKey
  const d = dateOf(dateKey)
  const title = isToday ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'long' })
  const sub = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })

  const meals = groupByMeal(food)
  const mealCount = MEALS.filter((m) => meals[m.id].length).length
  const kcal = food.reduce((s, e) => s + e.kcal, 0)
  const brushed = BRUSH_MEALS.filter((m) => checks.isDone(dateKey, brushId(m))).length
  const done = [...CHECK_ITEMS, ...SPIRITUAL_ITEMS, ...FITNESS_ITEMS].filter((it) => checks.isDone(dateKey, it.id)).map((it) => it.label)
  if (checks.isDone(dateKey, SIMBANG_GABI)) done.push('Simbang Gabi')

  const chips: { label: string; good?: boolean }[] = []
  if (glasses > 0) chips.push({ label: `💧 ${glassesText(glasses)}/${WATER_GOAL}`, good: glasses >= WATER_GOAL })
  if (food.length) chips.push({ label: `🍽 ${mealCount} ${mealCount === 1 ? 'meal' : 'meals'} · ${fmt(kcal)} kcal` })
  if (brushed) chips.push({ label: `🪥 ${brushed}/3`, good: brushed === 3 })
  for (const l of done) chips.push({ label: `✓ ${l}`, good: true })

  const save = () => {
    onSaveNote(dateKey, draft.trim(), draftMood)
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
          <motion.div key="edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="px-4 pb-3">
            <div className="mb-2.5 flex gap-2" role="radiogroup" aria-label="Mood">
              {MOODS.map((m) => (
                <motion.button
                  key={m}
                  role="radio"
                  aria-checked={draftMood === m}
                  whileTap={{ scale: 0.88 }}
                  onClick={() => setDraftMood(draftMood === m ? '' : m)}
                  className={`grid size-11 place-items-center rounded-full text-[24px] transition-colors ${draftMood === m ? 'bg-[#007aff]/15 ring-2 ring-[#007aff]' : 'bg-black/[.04]'}`}
                >
                  {m}
                </motion.button>
              ))}
            </div>
            <textarea
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={5}
              placeholder="What happened today? What are you grateful for?"
              className="w-full resize-none rounded-[12px] bg-black/[.04] px-3.5 py-3 text-[16px] leading-snug outline-none focus:ring-2 focus:ring-[#007aff]/40"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button onClick={() => setEditing(false)} className="rounded-full px-4 py-2 text-[15px] text-[var(--label-2)]">
                Cancel
              </button>
              <motion.button whileTap={{ scale: 0.95 }} onClick={save} className="flex items-center gap-1.5 rounded-full bg-[#007aff] px-4 py-2 text-[15px] font-semibold text-white">
                <Check className="size-4" strokeWidth={3} /> Save
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <motion.button key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditing(true)} className="block w-full px-4 pb-3 text-left">
            {text ? (
              <p className="text-[16px] leading-snug whitespace-pre-wrap">{text}</p>
            ) : (
              <p className="flex items-center gap-2 text-[16px] text-[#007aff]">
                <PenLine className="size-[17px]" /> {isToday ? 'How was your day? Tap to write.' : 'Write about this day'}
              </p>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-3">
          {chips.map((c) => (
            <span key={c.label} className={`rounded-full px-2.5 py-1 text-[13px] font-medium ${c.good ? 'bg-[#34c759]/12 text-[#248a3d]' : 'bg-black/[.05] text-[var(--label-2)]'}`}>
              {c.label}
            </span>
          ))}
        </div>
      )}

      {food.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-4">
          {[...food].sort((a, b) => a.createdAt - b.createdAt).map((e) => (
            <motion.button key={e.id} whileTap={{ scale: 0.94 }} onClick={() => onOpen(e)} aria-label={`Open ${e.name}`} className="w-[64px] shrink-0">
              <DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} size="sm" alt={e.name} />
            </motion.button>
          ))}
        </div>
      )}
    </div>
  )
}
