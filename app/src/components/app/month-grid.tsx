import { ChevronLeft, ChevronRight } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { dateOf, keyOf, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'
import { DieCut } from './die-cut'

const DOWS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** Month calendar where each day wears its newest food as a tiny sticker. */
export function MonthGrid({
  entries,
  photos,
  todayKey,
  selectedKey,
  onSelect,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
}) {
  const sel = dateOf(selectedKey)
  const [cursor, setCursor] = useState(() => new Date(sel.getFullYear(), sel.getMonth(), 1))

  const top = useMemo(() => {
    const m: Record<string, Entry> = {}
    for (const e of entries) if (!m[e.dateKey]) m[e.dateKey] = e // newest first
    return m
  }, [entries])

  const cells = useMemo(() => {
    const y = cursor.getFullYear()
    const mo = cursor.getMonth()
    const lead = new Date(y, mo, 1).getDay()
    const weeks = Math.ceil((lead + new Date(y, mo + 1, 0).getDate()) / 7)
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(y, mo, 1 - lead + i))
  }, [cursor])

  const move = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1))
  const label = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div>
      <div className="flex items-center justify-between">
        <button className="round-btn size-9" onClick={() => move(-1)} aria-label="Previous month">
          <ChevronLeft className="size-4" />
        </button>
        <p className="text-[15px] font-semibold">{label}</p>
        <button className="round-btn size-9" onClick={() => move(1)} aria-label="Next month">
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center text-[10.5px] font-semibold text-[var(--muted-2)]">
        {DOWS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <motion.div key={label} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d) => {
          const k = keyOf(d)
          const inMonth = d.getMonth() === cursor.getMonth()
          const t = top[k]
          const active = k === selectedKey
          return (
            <motion.button
              key={k}
              whileTap={{ scale: 0.9 }}
              onClick={() => onSelect(k)}
              aria-label={d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              aria-pressed={active}
              className={cn(
                'relative flex min-h-[52px] flex-col items-center gap-0.5 rounded-2xl pt-1 pb-1.5 text-[12px] font-semibold',
                !inMonth && 'opacity-30',
                active && 'bg-[var(--ink)] text-white',
                !active && k === todayKey && 'ring-1.5 ring-[var(--pink)] ring-inset',
              )}
            >
              <span>{d.getDate()}</span>
              {t && <DieCut src={photos[t.id]} sticker={t.sticker} foodId={t.foodId} size="xs" className="w-7 shadow-sm" />}
            </motion.button>
          )
        })}
      </motion.div>
    </div>
  )
}
