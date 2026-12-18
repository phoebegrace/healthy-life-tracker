import { CalendarDays, Camera, ChevronLeft, ChevronRight, ImagePlus, Plus, Zap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'

import { EvilBarChart } from '@/components/evilcharts/charts/recharts-bar-chart'
import type { ChartConfig } from '@/components/evilcharts/ui/recharts-chart'
import { useMemo } from 'react'

import { GUIDE_KCAL } from '@/lib/foods'
import { MEALS, fmt, groupByMeal, timeOf } from '@/lib/meals'
import { dateOf, keyOf, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'
import { CountUp } from './count-up'
import { DieCut } from './die-cut'

const EASE = [0.16, 1, 0.3, 1] as const
const chartConfig = { kcal: { label: 'Rough kcal', colors: { light: ['#ff8fbf', '#b79ced'] } } } satisfies ChartConfig

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export function TodayView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onSelect,
  onOpen,
  onCamera,
  onGallery,
  onQuick,
  onOpenMonth,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
  onOpen: (entry: Entry) => void
  onCamera: () => void
  onGallery: () => void
  onQuick: () => void
  onOpenMonth: () => void
}) {
  const sel = dateOf(selectedKey)
  const dayEntries = useMemo(() => entries.filter((e) => e.dateKey === selectedKey), [entries, selectedKey])
  const kcal = dayEntries.reduce((s, e) => s + e.kcal, 0)
  const meals = useMemo(() => groupByMeal(dayEntries), [dayEntries])
  const byDayKcal = useMemo(() => {
    const m: Record<string, number> = {}
    for (const e of entries) m[e.dateKey] = (m[e.dateKey] ?? 0) + e.kcal
    return m
  }, [entries])

  // The week (Sun–Sat) holding the selected day.
  const week = Array.from({ length: 7 }, (_, i) => new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - sel.getDay() + i))
  const shiftWeek = (n: number) => onSelect(keyOf(new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + n * 7)))

  const weekData = week.map((d) => ({ day: d.toLocaleDateString('en-US', { weekday: 'short' }), kcal: byDayKcal[keyOf(d)] ?? 0 }))
  const weekLogged = weekData.filter((w) => w.kcal > 0).length
  const weekAvg = weekLogged ? weekData.reduce((s, w) => s + w.kcal, 0) / weekLogged : 0

  const isToday = selectedKey === todayKey
  const pct = Math.min(1, kcal / GUIDE_KCAL)
  const sorted = [...dayEntries].sort((a, b) => a.createdAt - b.createdAt)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-12 lg:gap-6 lg:space-y-0">
      {/* Greeting */}
      <header className="flex items-center justify-between gap-3 lg:col-span-12">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full lg:hidden bg-linear-to-br from-[var(--pink)] to-[var(--purple)] text-[17px] font-bold text-white shadow-[0_6px_16px_rgba(183,156,237,.45)]">
            P
          </span>
          <div>
            <p className="text-[13px] font-medium text-[var(--muted)] lg:text-[15px]">{greeting()}, Phoebe</p>
            <h1 className="text-[22px] leading-tight font-bold tracking-[-0.02em] lg:text-[32px] lg:font-extrabold lg:tracking-[-0.03em]">
              {isToday ? 'Today' : sel.toLocaleDateString('en-US', { weekday: 'long' })}
              <span className="font-normal text-[var(--muted)]">, {sel.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
            </h1>
          </div>
        </div>
        <button onClick={onOpenMonth} className="round-btn" aria-label="Open month calendar">
          <CalendarDays className="size-5" />
        </button>
      </header>

      {/* Week strip */}
      <section className="surface flex items-center gap-1 p-1.5 lg:col-span-12 lg:p-2">
        <button className="grid h-14 w-7 shrink-0 place-items-center text-[var(--muted)]" onClick={() => shiftWeek(-1)} aria-label="Previous week">
          <ChevronLeft className="size-4" />
        </button>
        <div className="grid flex-1 grid-cols-7 gap-1">
          {week.map((d) => {
            const k = keyOf(d)
            const active = k === selectedKey
            const has = (byDayKcal[k] ?? 0) > 0
            const p = Math.min(1, (byDayKcal[k] ?? 0) / GUIDE_KCAL)
            return (
              <motion.button
                key={k}
                whileTap={{ scale: 0.9 }}
                onClick={() => onSelect(k)}
                aria-label={d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                aria-pressed={active}
                className={cn('relative flex h-[62px] lg:h-[72px] flex-col items-center justify-center gap-1 rounded-[18px]', active ? 'text-white' : 'text-[var(--ink)]')}
              >
                {active && (
                  <motion.span
                    layoutId="week-active"
                    className="absolute inset-0 rounded-[18px] bg-[var(--ink)]"
                    transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                  />
                )}
                <span className={cn('relative text-[10.5px] font-semibold uppercase', active ? 'text-white/85' : 'text-[var(--muted-2)]')}>
                  {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
                </span>
                <span className="relative text-[15px] font-bold tabular-nums">{d.getDate()}</span>
                <span
                  className={cn('relative h-1 w-4 overflow-hidden rounded-full', active ? 'bg-white/30' : 'bg-[var(--line)]', !has && 'opacity-0')}
                  aria-hidden
                >
                  <span className={cn('block h-full rounded-full', active ? 'bg-white' : 'bg-[var(--pink)]')} style={{ width: `${Math.max(20, p * 100)}%` }} />
                </span>
                {k === todayKey && !active && <span className="absolute top-1.5 right-2 size-1.5 rounded-full bg-[var(--pink)]" />}
              </motion.button>
            )
          })}
        </div>
        <button className="grid h-14 w-7 shrink-0 place-items-center text-[var(--muted)]" onClick={() => shiftWeek(1)} aria-label="Next week">
          <ChevronRight className="size-4" />
        </button>
      </section>

      {/* Hero */}
      <motion.section
        key={selectedKey}
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: EASE }}
        className="hero relative overflow-hidden rounded-[28px] p-5 lg:col-span-7 lg:flex lg:flex-col lg:justify-between lg:p-7"
      >
        <div aria-hidden className="hero-shine" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="label-mono">{isToday ? 'eaten today' : 'eaten this day'}</p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <CountUp value={kcal} prefix="~" className="text-[44px] leading-none font-extrabold tracking-[-0.035em] tabular-nums" />
              <span className="text-[15px] font-semibold text-[var(--muted)]">kcal</span>
            </div>
            <p className="mt-1 text-[13.5px] text-[var(--muted)]">
              {kcal >= GUIDE_KCAL ? 'Guide reached for the day' : `~${fmt(GUIDE_KCAL - kcal)} left of ~${fmt(GUIDE_KCAL)}`}
            </p>
          </div>
          <Ring pct={pct} />
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-2">
          {[
            { label: 'Saves', value: String(dayEntries.length) },
            { label: 'First meal', value: first ? timeOf(first.createdAt) : '—' },
            { label: 'Last meal', value: last ? timeOf(last.createdAt) : '—' },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-[var(--line)] bg-white/75 px-3 py-2.5 backdrop-blur-sm">
              <p className="text-[11px] font-semibold text-[var(--muted)]">{s.label}</p>
              <p className="text-[15px] font-bold tabular-nums">{s.value}</p>
            </div>
          ))}
        </div>
      </motion.section>

      {/* Quick actions */}
      <section className="surface hidden flex-col p-6 lg:col-span-5 lg:flex">
        <div className="flex items-start justify-between">
          <div>
            <p className="label-mono">this week</p>
            <p className="mt-1 text-[28px] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
              ~{fmt(weekAvg)}
              <span className="ml-1.5 text-[14px] font-semibold text-[var(--muted)]">kcal / day</span>
            </p>
          </div>
          <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1 text-[12px] font-semibold text-[var(--muted)]">{weekLogged}/7 days</span>
        </div>
        {weekLogged ? (
          <EvilBarChart key={selectedKey} className="mt-4 h-[150px] w-full" config={chartConfig} data={weekData} barRadius={8} animationType="left-to-right">
            <EvilBarChart.XAxis dataKey="day" />
            <EvilBarChart.Tooltip roundness="lg" />
            <EvilBarChart.Bar dataKey="kcal" variant="hatched" />
          </EvilBarChart>
        ) : (
          <p className="mt-4 grid flex-1 place-items-center rounded-2xl bg-[var(--soft)] text-[14px] text-[var(--muted)]">No saves this week yet</p>
        )}
      </section>

      <section className="grid grid-cols-3 gap-2.5 lg:hidden">
        {[
          { label: 'Snap food', icon: Camera, onClick: onCamera, bg: 'var(--pink-light)', fg: 'var(--pink-deep)' },
          { label: 'From photos', icon: ImagePlus, onClick: onGallery, bg: 'var(--blue-light)', fg: 'var(--blue-deep)' },
          { label: 'Quick add', icon: Zap, onClick: onQuick, bg: 'var(--purple-light)', fg: 'var(--purple-deep)' },
        ].map((a) => (
          <motion.button key={a.label} whileTap={{ scale: 0.94 }} onClick={a.onClick} className="surface flex flex-col items-start gap-3 p-3.5 text-left transition-shadow lg:flex-row lg:items-center lg:gap-4 lg:p-4 lg:hover:shadow-[0_14px_34px_rgba(91,70,140,.14)]">
            <span className="grid size-10 place-items-center rounded-[14px]" style={{ background: a.bg, color: a.fg }}>
              <a.icon className="size-5" />
            </span>
            <span className="text-[14px] font-semibold lg:text-[16px]">{a.label}</span>
          </motion.button>
        ))}
      </section>

      {/* Meals */}
      <section className="lg:col-span-12">
        <div className="mb-3 flex items-baseline justify-between px-1">
          <h2 className="text-[19px] font-bold tracking-[-0.02em]">Meals</h2>
          <span className="label-mono">by time saved</span>
        </div>
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
          {MEALS.map((m, mi) => {
            const items = meals[m.id]
            const total = items.reduce((s, e) => s + e.kcal, 0)
            return (
              <motion.div
                key={m.id + selectedKey}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + mi * 0.05, duration: 0.4, ease: EASE }}
                className="surface p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl" style={{ background: m.tint, color: m.ink }}>
                    <m.icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-bold tracking-[-0.01em]">{m.label}</p>
                    <p className="text-[13px] text-[var(--muted)]">{items.length ? `${items.length} ${items.length === 1 ? 'save' : 'saves'}` : m.hint}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[16px] font-bold tabular-nums" style={{ color: items.length ? m.ink : 'var(--muted-2)' }}>
                      ~{fmt(total)}
                    </p>
                    <p className="text-[11px] font-semibold text-[var(--muted-2)] uppercase">kcal</p>
                  </div>
                </div>
                <AnimatePresence initial={false}>
                  {items.length > 0 && (
                    <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="mt-3 space-y-1 overflow-hidden">
                      {items.map((e) => (
                        <li key={e.id}>
                          <motion.button whileTap={{ scale: 0.98 }} onClick={() => onOpen(e)} className="flex w-full items-center gap-3 rounded-2xl p-1.5 text-left hover:bg-[var(--soft)]">
                            <DieCut src={photos[e.id]} foodId={e.foodId} size="sm" className="w-12 shrink-0 shadow-[0_4px_12px_rgba(25,24,29,.12)]" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[15px] font-semibold">{e.name}</span>
                              <span className="block truncate text-[13px] text-[var(--muted)]">
                                {timeOf(e.createdAt)}
                                {e.note ? ` · ${e.note}` : ''}
                              </span>
                            </span>
                            <span className="shrink-0 text-[14px] font-semibold tabular-nums">~{fmt(e.kcal)}</span>
                          </motion.button>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>
        <motion.button whileTap={{ scale: 0.97 }} onClick={onQuick} className="mt-3 flex w-full lg:w-auto lg:px-2 items-center justify-center gap-2 py-3 text-[14.5px] font-semibold text-[var(--purple-deep)]">
          <Plus className="size-4" /> Add without a photo
        </motion.button>
      </section>
    </div>
  )
}

/** Progress ring for the hero card. */
function Ring({ pct }: { pct: number }) {
  const r = 44
  const c = 2 * Math.PI * r
  return (
    <div className="relative size-[112px] shrink-0">
      <svg viewBox="0 0 112 112" className="size-full -rotate-90">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff8fbf" />
            <stop offset="55%" stopColor="#b79ced" />
            <stop offset="100%" stopColor="#7ec3f7" />
          </linearGradient>
        </defs>
        <circle cx="56" cy="56" r={r} fill="none" stroke="rgba(27,26,34,.07)" strokeWidth="11" />
        <motion.circle
          cx="56"
          cy="56"
          r={r}
          fill="none"
          stroke="url(#ring-grad)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(pct, 0.001)) }}
          transition={{ duration: 1.1, ease: EASE }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[22px] leading-none font-extrabold tabular-nums">{Math.round(pct * 100)}%</p>
          <p className="mt-1 text-[10.5px] font-semibold text-[var(--muted)]">of guide</p>
        </div>
      </div>
    </div>
  )
}
