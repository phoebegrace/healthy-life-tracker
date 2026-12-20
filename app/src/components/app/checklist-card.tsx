import { Bath, Check, Pill, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import { CHECK_ITEMS } from '@/lib/store'
import { haptic } from './ios'

const GREEN = '#34c759'
const LOOK: Record<string, { icon: LucideIcon; color: string }> = {
  probiotics: { icon: Pill, color: '#34c759' },
  bath: { icon: Bath, color: '#32ade6' },
}

/** Daily ticks, like Probiotics: tap the row to check it off for the day. */
export function ChecklistCard({
  isDone,
  streak,
  onToggle,
}: {
  isDone: (item: string) => boolean
  streak: (item: string) => number
  onToggle: (item: string) => void
}) {
  return (
    <>
      {CHECK_ITEMS.map((it) => {
        const done = isDone(it.id)
        const n = streak(it.id)
        const look = LOOK[it.id] ?? { icon: Check, color: GREEN }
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
            </span>
          </button>
        )
      })}
    </>
  )
}
