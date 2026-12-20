import { Bath, Check, Church, Dumbbell, HandHeart, Pill, Smile, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import { BRUSH_MEALS, CHECK_ITEMS, brushId, type CheckItem } from '@/lib/store'
import { haptic } from './ios'

const GREEN = '#34c759'
export const CHECK_LOOK: Record<string, { icon: LucideIcon; color: string }> = {
  probiotics: { icon: Pill, color: '#34c759' },
  bath: { icon: Bath, color: '#32ade6' },
  teeth: { icon: Smile, color: '#5ac8fa' },
  prayer: { icon: HandHeart, color: '#af52de' },
  'simbang-gabi': { icon: Church, color: '#ff9500' },
  workout: { icon: Dumbbell, color: '#ff2d55' },
}

/** The round tick on the right of a checklist row. */
export function Tick({ done }: { done: boolean }) {
  return (
    <motion.span
      className="relative grid size-[28px] shrink-0 place-items-center rounded-full border-2"
      animate={{ backgroundColor: done ? GREEN : 'rgba(0,0,0,0)', borderColor: done ? GREEN : 'rgba(60,60,67,.3)', scale: done ? [1, 1.18, 1] : 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
    >
      <AnimatePresence>
        {done && (
          <motion.span key="tick" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
            <Check className="size-4 text-white" strokeWidth={3.2} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  )
}

/** Daily ticks, like Probiotics: tap the row to check it off for the day. */
export function ChecklistCard({
  items = CHECK_ITEMS as unknown as CheckItem[],
  isDone,
  streak,
  onToggle,
  teeth = false,
}: {
  items?: CheckItem[]
  isDone: (item: string) => boolean
  streak: (item: string) => number
  onToggle: (item: string) => void
  /** Adds the Toothbrush row: one tick after each main meal. */
  teeth?: boolean
}) {
  return (
    <>
      {items.map((it) => {
        const done = isDone(it.id)
        const n = streak(it.id)
        const look = CHECK_LOOK[it.id] ?? { icon: Check, color: GREEN }
        const Icon = look.icon
        return (
          <button
            key={it.id}
            role="checkbox"
            aria-checked={done}
            onClick={() => {
              haptic()
              onToggle(it.id)
            }}
            className="ios-row is-tappable w-full"
          >
            <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: look.color }}>
              <Icon className="size-[18px]" strokeWidth={2.2} />
            </span>
            <span className="ios-row-body">
              <span className="min-w-0 flex-1 text-left">
                <span className={`block truncate text-[17px] leading-tight transition-colors ${done ? 'text-[var(--label-2)]' : ''}`}>{it.label}</span>
                <span className="mt-0.5 block truncate text-[14px] text-[var(--label-2)]">
                  {done ? it.done : it.hint}
                  {n > 1 ? ` · ${n} days in a row` : ''}
                </span>
              </span>
              <Tick done={done} />
            </span>
          </button>
        )
      })}
      {teeth && <TeethRow isDone={isDone} onToggle={onToggle} />}
    </>
  )
}

const MEAL_SHORT: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' }

/** Toothbrush: three small ticks, one after each main meal. */
function TeethRow({ isDone, onToggle }: { isDone: (item: string) => boolean; onToggle: (item: string) => void }) {
  const count = BRUSH_MEALS.filter((m) => isDone(brushId(m))).length
  const look = CHECK_LOOK.teeth
  const Icon = look.icon
  return (
    <div className="ios-row w-full">
      <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: look.color }}>
        <Icon className="size-[18px]" strokeWidth={2.2} />
      </span>
      <span className="ios-row-body">
        <span className="min-w-0 flex-1 text-left">
          <span className={`block truncate text-[17px] leading-tight ${count === 3 ? 'text-[var(--label-2)]' : ''}`}>Toothbrush</span>
          <span className="mt-0.5 block truncate text-[14px] text-[var(--label-2)]">{count === 3 ? 'All three today' : `After meals · ${count} of 3`}</span>
        <span className="mt-2 flex gap-1.5">
          {BRUSH_MEALS.map((m) => {
            const done = isDone(brushId(m))
            return (
              <motion.button
                key={m}
                role="checkbox"
                aria-checked={done}
                aria-label={`Brushed after ${m}`}
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  haptic()
                  onToggle(brushId(m))
                }}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[13px] font-semibold transition-colors ${done ? 'bg-[#34c759] text-white' : 'bg-black/[.06] text-[var(--label-2)]'}`}
              >
                {done && <Check className="size-3.5" strokeWidth={3.2} />}
                {MEAL_SHORT[m]}
              </motion.button>
            )
          })}
        </span>
        </span>
      </span>
    </div>
  )
}
