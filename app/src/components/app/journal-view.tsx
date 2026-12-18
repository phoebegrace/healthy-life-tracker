import { Camera } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { MEALS, fmt, mealOf, timeOf } from '@/lib/meals'
import { dateOf, type Entry } from '@/lib/store'
import { DieCut } from './die-cut'
import { MonthGrid } from './month-grid'
import { Tile } from './tile'

type View = 'moments' | 'month' | 'list'
const MOMENT_GAP = 90 * 60 * 1000 // saves within 90 minutes belong to one moment

/** Saves grouped into moments: one sitting, newest first. */
function toMoments(entries: Entry[]) {
  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt)
  const out: Entry[][] = []
  for (const e of sorted) {
    const cur = out[out.length - 1]
    if (cur && cur[0].dateKey === e.dateKey && cur[cur.length - 1].createdAt - e.createdAt <= MOMENT_GAP) cur.push(e)
    else out.push([e])
  }
  return out.map((items) => items.reverse()) // oldest first inside a moment
}

// Loose "table" layouts for up to six stickers: [left %, top %, rotation].
const LAYOUTS: [number, number, number][][] = [
  [[50, 50, -3]],
  [[32, 52, -6], [68, 48, 5]],
  [[24, 42, -7], [55, 58, 4], [80, 38, 9]],
  [[22, 34, -6], [50, 62, 5], [76, 30, 8], [82, 72, -4]],
  [[18, 34, -6], [42, 66, 5], [60, 28, -3], [82, 62, 7], [30, 80, 3]],
  [[16, 32, -6], [38, 68, 5], [56, 30, -3], [78, 64, 7], [86, 22, -8], [28, 86, 3]],
]

export function JournalView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onSelect,
  onOpen,
  onCamera,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
  onOpen: (entry: Entry) => void
  onCamera: () => void
}) {
  const [view, setView] = useState<View>('moments')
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

  const dayLabel = (k: string) =>
    k === todayKey ? 'Today' : dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[14px] font-medium text-[var(--muted)]">Every plate, kept as you ate it</p>
          <h1 className="display mt-1">Food journal.</h1>
        </div>
        <GlassTabs
          size="lg"
          aria-label="Journal view"
          value={view}
          onValueChange={setView}
          options={[
            { value: 'moments', label: 'Moments' },
            { value: 'month', label: 'Month' },
            { value: 'list', label: 'List' },
          ]}
        />
      </header>

      {entries.length === 0 ? (
        <Tile className="min-h-[320px]" title="Nothing here yet" desc="Snap a meal and it lands here as a sticker.">
          <GlassButton material="tinted" size="lg" className="bg-[var(--accent)] text-white" icon={<Camera />} iconPosition="start" onClick={onCamera}>
            Snap your first food
          </GlassButton>
        </Tile>
      ) : view === 'moments' ? (
        <div className="grid gap-3 lg:grid-cols-2 lg:gap-5">
          {moments.map((items, mi) => {
            const first = items[0]
            const meal = MEALS.find((m) => m.id === mealOf(first.createdAt))!
            const total = items.reduce((s, e) => s + e.kcal, 0)
            const shown = items.slice(0, 6)
            const layout = LAYOUTS[shown.length - 1]
            return (
              <Tile
                key={first.id}
                className="min-h-[360px]"
                bodyClassName="relative block p-0"
                title={`${meal.label} · ${dayLabel(first.dateKey)}`}
                desc={`${timeOf(first.createdAt)} · ${items.length} ${items.length === 1 ? 'save' : 'saves'} · ~${fmt(total)} kcal`}
                delay={Math.min(mi, 6) * 0.04}
              >
                <div className="relative h-full min-h-[260px] w-full">
                  {shown.map((e, i) => {
                    const [x, y, r] = layout[i]
                    return (
                      <motion.button
                        key={e.id}
                        onClick={() => onOpen(e)}
                        aria-label={`Open ${e.name}`}
                        className="absolute w-[30%] max-w-[150px]"
                        style={{ left: `${x}%`, top: `${y}%`, zIndex: i }}
                        initial={{ opacity: 0, scale: 0.4, x: '-50%', y: '-50%', rotate: 0 }}
                        animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%', rotate: r }}
                        whileHover={{ scale: 1.06, zIndex: 20 }}
                        whileTap={{ scale: 0.94 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 17, delay: 0.1 + i * 0.06 }}
                      >
                        <DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} alt={e.name} className="shadow-[0_10px_24px_rgba(0,0,0,.14)]" />
                        <span className="label-tag mt-[-10px] inline-block max-w-full truncate">{e.name}</span>
                      </motion.button>
                    )
                  })}
                  {items.length > 6 && (
                    <span className="absolute right-4 bottom-2 rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold">+{items.length - 6} more</span>
                  )}
                </div>
              </Tile>
            )
          })}
        </div>
      ) : view === 'month' ? (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-5">
          <Tile bodyClassName="block p-5" title="Month" desc="Each day wears its newest save. Tap a day.">
            <MonthGrid entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onSelect={onSelect} />
          </Tile>
          <Tile bodyClassName="block p-5" title={dayLabel(selectedKey)} desc={`${dayItems.length} ${dayItems.length === 1 ? 'save' : 'saves'} · ~${fmt(dayItems.reduce((s, e) => s + e.kcal, 0))} kcal`}>
            {dayItems.length ? (
              <div className="grid grid-cols-3 gap-4">
                {dayItems.map((e, i) => (
                  <motion.button
                    key={e.id}
                    onClick={() => onOpen(e)}
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20, delay: i * 0.04 }}
                    className="text-center"
                  >
                    <DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} tilt={i % 2 ? 3 : -3} alt={e.name} className="shadow-[0_8px_20px_rgba(0,0,0,.12)]" />
                    <span className="mt-1.5 block truncate text-[12.5px] font-semibold">{e.name}</span>
                    <span className="block text-[11.5px] text-[var(--muted)]">{timeOf(e.createdAt)}</span>
                  </motion.button>
                ))}
              </div>
            ) : (
              <p className="grid h-40 place-items-center text-[14px] text-[var(--muted)]">No saves on this day.</p>
            )}
          </Tile>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {dishes.map((d, i) => (
            <motion.button
              key={d.name + i}
              onClick={() => onOpen(d.latest)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 12) * 0.03, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="tile-card flex items-center gap-4 p-4 text-left"
            >
              <DieCut src={photos[d.latest.id]} sticker={d.latest.sticker} foodId={d.latest.foodId} size="sm" className="w-16 shrink-0 shadow-[0_6px_16px_rgba(0,0,0,.12)]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold tracking-[-0.01em]">{d.name}</span>
                <span className="block text-[13px] text-[var(--muted)]">
                  Last {dayLabel(d.latest.dateKey).toLowerCase() === 'today' ? 'today' : dateOf(d.latest.dateKey).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ~{fmt(d.kcal / d.count)} kcal
                </span>
              </span>
              <span className="text-[28px] leading-none font-extrabold tracking-[-0.04em] tabular-nums">
                {d.count}
                <span className="text-[16px] text-[var(--muted-2)]">×</span>
              </span>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  )
}
