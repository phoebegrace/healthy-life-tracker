import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { EvilBarChart } from '@/components/evilcharts/charts/recharts-bar-chart'
import type { ChartConfig } from '@/components/evilcharts/ui/recharts-chart'
import { GUIDE_KCAL } from '@/lib/foods'
import { dateOf, keyOf, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'
import { DieCut } from './die-cut'

const DOWS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
export const timeOf = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

const chartConfig = {
  kcal: { label: 'Rough kcal', colors: { light: ['#ff8fbf', '#b79ced'] } },
} satisfies ChartConfig

export function CalendarView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onSelect,
  onOpen,
  onAdd,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
  onOpen: (entry: Entry) => void
  onAdd: () => void
}) {
  const sel = dateOf(selectedKey)
  const [cursor, setCursor] = useState(() => new Date(sel.getFullYear(), sel.getMonth(), 1))
  const [dir, setDir] = useState(0)

  const byDay = useMemo(() => {
    const map: Record<string, Entry[]> = {}
    for (const e of entries) (map[e.dateKey] ??= []).push(e) // entries are newest first
    return map
  }, [entries])

  const cells = useMemo(() => {
    const y = cursor.getFullYear()
    const m = cursor.getMonth()
    const start = new Date(y, m, 1 - new Date(y, m, 1).getDay())
    const weeks = Math.ceil((new Date(y, m, 1).getDay() + new Date(y, m + 1, 0).getDate()) / 7)
    return Array.from({ length: weeks * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  }, [cursor])

  const dayList = byDay[selectedKey] ?? []
  const dayKcal = dayList.reduce((s, e) => s + e.kcal, 0)

  const week = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - 6 + i)
      const k = keyOf(d)
      return {
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        kcal: (byDay[k] ?? []).reduce((s, e) => s + e.kcal, 0),
      }
    })
  }, [byDay, selectedKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const weekHasData = week.some((w) => w.kcal > 0)

  const move = (n: number) => {
    setDir(n)
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1))
  }
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const prettySel = sel.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <div className="space-y-6">
      <section className="card p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <button className="icon-btn" onClick={() => move(-1)} aria-label="Previous month">
            <ChevronLeft className="size-5" />
          </button>
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.h2
              key={monthLabel}
              custom={dir}
              initial={{ opacity: 0, x: dir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -24 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="text-[17px] font-semibold tracking-tight"
            >
              {monthLabel}
            </motion.h2>
          </AnimatePresence>
          <button className="icon-btn" onClick={() => move(1)} aria-label="Next month">
            <ChevronRight className="size-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold tracking-wider text-[var(--muted-2)]">
          {DOWS.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <motion.div
          key={monthLabel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="mt-1.5 grid grid-cols-7 gap-1"
        >
          {cells.map((d) => {
            const k = keyOf(d)
            const inMonth = d.getMonth() === cursor.getMonth()
            const top = byDay[k]?.[0]
            const selected = k === selectedKey
            const isToday = k === todayKey
            return (
              <motion.button
                key={k}
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  onSelect(k)
                  if (!inMonth) move(d < cursor ? -1 : 1)
                }}
                aria-label={d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                aria-pressed={selected}
                className={cn(
                  'relative flex min-h-[58px] flex-col items-center gap-1 rounded-2xl px-0.5 pt-1.5 pb-2 text-[12.5px] font-semibold',
                  !inMonth && 'opacity-35',
                  selected ? 'text-white' : 'text-[var(--ink)]',
                )}
              >
                {selected && (
                  <motion.span
                    layoutId="cal-selected"
                    className="absolute inset-0 rounded-2xl bg-[var(--ink)]"
                    transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  />
                )}
                <span
                  className={cn(
                    'relative grid size-[22px] place-items-center rounded-full leading-none',
                    isToday && !selected && 'bg-linear-to-br from-[var(--pink)] to-[var(--purple)] text-white',
                  )}
                >
                  {d.getDate()}
                </span>
                {top ? (
                  <>
                    <DieCut src={photos[top.id]} emoji={top.emoji} size="xs" className="relative w-[34px] shadow-sm" />
                    <span className={cn('relative text-[9.5px] leading-none font-semibold whitespace-nowrap', selected ? 'text-[var(--pink-mid)]' : 'text-[var(--pink-deep)]')}>
                      {timeOf(top.createdAt).replace(' ', '')}
                    </span>
                  </>
                ) : null}
              </motion.button>
            )
          })}
        </motion.div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <p className="eyebrow">{selectedKey === todayKey ? 'Today' : 'Selected day'}</p>
            <h3 className="text-xl font-bold tracking-tight">{prettySel}</h3>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold tracking-tight tabular-nums">~{fmt(dayKcal)}</p>
            <p className="eyebrow">kcal rough</p>
          </div>
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          {dayList.length ? (
            <motion.ul key={selectedKey} className="mt-3 divide-y divide-[var(--line)]">
              {dayList.map((e, i) => (
                <motion.li
                  key={e.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                >
                  <button onClick={() => onOpen(e)} className="flex w-full items-center gap-3 py-3 text-left">
                    <DieCut src={photos[e.id]} emoji={e.emoji} size="sm" className="w-14 shrink-0 shadow-md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15.5px] font-semibold">{e.name}</span>
                      <span className="block truncate text-sm text-[var(--muted)]">{e.note || `${e.portion !== 1 ? `×${e.portion} · ` : ''}${e.emoji} save`}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[13px] font-semibold text-[var(--pink-deep)]">{timeOf(e.createdAt)}</span>
                      <span className="block text-[13px] text-[var(--muted)]">~{fmt(e.kcal)} kcal</span>
                    </span>
                  </button>
                </motion.li>
              ))}
            </motion.ul>
          ) : (
            <motion.div key={`empty-${selectedKey}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="empty mt-3">
              <b>Nothing saved yet</b>
              Snap a food for this day and it shows up here with its time.
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button whileTap={{ scale: 0.97 }} onClick={onAdd} className="ghost-btn mt-3">
          <Plus className="size-4" /> Add a save without a photo
        </motion.button>
      </section>

      <section className="card p-4 sm:p-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="eyebrow">7 days to {sel.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
            <h3 className="text-[17px] font-semibold tracking-tight">Rough kcal per day</h3>
          </div>
          <p className="text-[13px] text-[var(--muted)]">guide ~{fmt(GUIDE_KCAL)}</p>
        </div>
        {weekHasData ? (
          <EvilBarChart
            key={selectedKey}
            className="mt-3 h-44 w-full"
            config={chartConfig}
            data={week}
            barRadius={8}
            animationType="left-to-right"
          >
            <EvilBarChart.XAxis dataKey="day" />
            <EvilBarChart.Tooltip roundness="lg" />
            <EvilBarChart.Bar dataKey="kcal" variant="gradient" />
          </EvilBarChart>
        ) : (
          <p className="mt-3 rounded-2xl bg-[var(--soft)] px-4 py-8 text-center text-sm text-[var(--muted)]">Your week shows up here once you save some food.</p>
        )}
      </section>
    </div>
  )
}
