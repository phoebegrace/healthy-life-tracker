import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import SegmentedControl from '@/components/arc/segmented-control/segmented-control'
import { dateOf, type Entry } from '@/lib/store'
import { timeOf } from './calendar-view'
import { DieCut } from './die-cut'

const TILTS = [-1.4, 1.1, -0.5, 1.6, -1, 0.6]
const fmt = (n: number) => Math.round(n).toLocaleString('en-US')

export function BoardView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onOpen,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onOpen: (entry: Entry) => void
}) {
  const [scope, setScope] = useState<'day' | 'all'>('all')

  const groups = useMemo(() => {
    const list = scope === 'day' ? entries.filter((e) => e.dateKey === selectedKey) : entries
    const out: { key: string; items: Entry[] }[] = []
    for (const e of list) {
      const last = out[out.length - 1]
      if (last && last.key === e.dateKey) last.items.push(e)
      else out.push({ key: e.dateKey, items: [e] })
    }
    return out
  }, [entries, scope, selectedKey])

  const dayLabel = (k: string) =>
    k === todayKey ? 'Today' : dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  let index = 0
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Your board</h2>
          <p className="text-[15px] text-[var(--muted)]">Newest first. Tap a save to see it.</p>
        </div>
      </div>
      <SegmentedControl
        className="mt-4"
        fullWidth
        label="Show saves from"
        value={scope}
        onValueChange={(v) => setScope(v as 'day' | 'all')}
        options={[
          { value: 'all', label: 'All saves' },
          { value: 'day', label: selectedKey === todayKey ? 'Today' : dateOf(selectedKey).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) },
        ]}
      />

      {groups.length === 0 ? (
        <div className="empty mt-6">
          <b>Nothing here yet</b>
          Tap the camera below to snap your first food. It appears here as a little cut-out.
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {groups.map((g) => {
            const total = g.items.reduce((s, e) => s + e.kcal, 0)
            return (
              <section key={g.key + scope}>
                <div className="mb-3 flex items-baseline justify-between px-1">
                  <h3 className="eyebrow !text-[12px]">{dayLabel(g.key)}</h3>
                  <span className="text-[13px] font-medium text-[var(--muted)]">
                    {g.items.length} {g.items.length === 1 ? 'save' : 'saves'} · ~{fmt(total)} kcal
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                  {g.items.map((e) => {
                    const i = index++
                    return (
                      <motion.button
                        key={e.id}
                        layout
                        initial={{ opacity: 0, scale: 0.85, y: 14 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 26, delay: Math.min(i, 10) * 0.04 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onOpen(e)}
                        className="text-center"
                      >
                        <DieCut src={photos[e.id]} emoji={e.emoji} tilt={TILTS[i % TILTS.length]} alt={e.name} className="shadow-[0_14px_30px_rgba(25,24,29,.12)]" />
                        <span className="mt-2.5 block text-[12.5px] font-semibold text-[var(--pink-deep)]">{timeOf(e.createdAt)}</span>
                        <span className="block truncate text-[14.5px] font-semibold">{e.name}</span>
                        <span className="block text-[13px] text-[var(--muted)]">~{fmt(e.kcal)} kcal</span>
                      </motion.button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
