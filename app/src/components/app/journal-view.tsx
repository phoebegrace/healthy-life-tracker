import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import SegmentedControl from '@/components/arc/segmented-control/segmented-control'
import { MEALS, fmt, mealOf, timeOf } from '@/lib/meals'
import { dateOf, type Entry } from '@/lib/store'

export function JournalView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onOpen,
  onCamera,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onOpen: (entry: Entry) => void
  onCamera: () => void
}) {
  const [scope, setScope] = useState<'all' | 'photos' | 'day'>('all')

  const groups = useMemo(() => {
    let list = entries
    if (scope === 'day') list = entries.filter((e) => e.dateKey === selectedKey)
    if (scope === 'photos') list = entries.filter((e) => photos[e.id])
    const out: { key: string; items: Entry[] }[] = []
    for (const e of list) {
      const last = out[out.length - 1]
      if (last && last.key === e.dateKey) last.items.push(e)
      else out.push({ key: e.dateKey, items: [e] })
    }
    return out
  }, [entries, photos, scope, selectedKey])

  const dayLabel = (k: string) =>
    k === todayKey ? 'Today' : dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  let index = 0
  return (
    <div className="space-y-5">
      <header>
        <p className="text-[13px] font-medium text-[var(--muted)]">Every save, newest first</p>
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.03em]">Food journal</h1>
      </header>

      <SegmentedControl
        fullWidth
        label="Show"
        value={scope}
        onValueChange={(v) => setScope(v as typeof scope)}
        options={[
          { value: 'all', label: 'All' },
          { value: 'photos', label: 'Photos' },
          { value: 'day', label: selectedKey === todayKey ? 'Today' : dateOf(selectedKey).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) },
        ]}
      />

      {groups.length === 0 ? (
        <div className="surface px-6 py-10 text-center">
          <p className="text-[40px]">📸</p>
          <p className="mt-2 text-[17px] font-bold">Your journal is empty</p>
          <p className="mt-1 text-[14.5px] text-[var(--muted)]">Snap a meal and it lands here as a photo card.</p>
          <motion.button whileTap={{ scale: 0.96 }} onClick={onCamera} className="cta mx-auto mt-5 w-auto px-6">
            Snap your first food
          </motion.button>
        </div>
      ) : (
        groups.map((g) => {
          const total = g.items.reduce((s, e) => s + e.kcal, 0)
          return (
            <section key={g.key + scope}>
              <div className="mb-2.5 flex items-baseline justify-between px-1">
                <h2 className="text-[16px] font-bold tracking-[-0.01em]">{dayLabel(g.key)}</h2>
                <span className="text-[13px] font-medium text-[var(--muted)]">
                  {g.items.length} {g.items.length === 1 ? 'save' : 'saves'} · ~{fmt(total)} kcal
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {g.items.map((e) => {
                  const i = index++
                  const meal = MEALS.find((m) => m.id === mealOf(e.createdAt))!
                  const src = photos[e.id]
                  return (
                    <motion.button
                      key={e.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9, y: 14 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 28, delay: Math.min(i, 8) * 0.04 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => onOpen(e)}
                      className="tile relative aspect-[4/5] overflow-hidden text-left"
                    >
                      {src ? (
                        <img src={src} alt={e.name} className="absolute inset-0 size-full object-cover" draggable={false} />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center text-[56px]" style={{ background: `linear-gradient(160deg, ${meal.tint}, #fff)` }}>
                          {e.emoji}
                        </span>
                      )}
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-white/90 px-2.5 py-1 text-[11.5px] font-semibold backdrop-blur" style={{ color: meal.ink }}>
                        {meal.emoji} {timeOf(e.createdAt)}
                      </span>
                      <span className={src ? 'tile-caption text-white' : 'tile-caption tile-caption-light'}>
                        <span className="block truncate text-[14.5px] font-bold">{e.name}</span>
                        <span className="block text-[12.5px] opacity-85">~{fmt(e.kcal)} kcal</span>
                      </span>
                    </motion.button>
                  )
                })}
              </div>
            </section>
          )
        })
      )}
    </div>
  )
}
