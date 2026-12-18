import { CalendarDays, Camera, ChevronLeft, ChevronRight, Clock3, ImagePlus, Plus, Settings } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { GlassButton, GlassCounter, GlassTabs } from '@/components/liquid-glass'
import { GUIDE_KCAL } from '@/lib/foods'
import { MEALS, fmt, groupByMeal, type MealId } from '@/lib/meals'
import { dateOf, keyOf, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'
import { DieCut } from './die-cut'
import { Tile } from './tile'
import { WaterCard } from './water-card'

type Range = 'day' | 'week' | 'month'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function since(ms: number) {
  const mins = Math.max(0, Math.round((Date.now() - ms) / 60000))
  if (mins < 60) return `${mins} min ago`
  const h = Math.floor(mins / 60)
  return `${h}h ${mins % 60}m ago`
}

export function TodayView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onSelect,
  onOpenMeal,
  onCamera,
  onGallery,
  onQuick,
  onOpenMonth,
  onInsights,
  onSettings,
  water,
  onWater,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
  onOpenMeal: (meal: MealId) => void
  onCamera: () => void
  onGallery: () => void
  onQuick: () => void
  onOpenMonth: () => void
  onInsights: () => void
  onSettings: () => void
  water: Record<string, number>
  onWater: (delta: number) => void
}) {
  const [range, setRange] = useState<Range>('day')
  const sel = dateOf(selectedKey)
  const isToday = selectedKey === todayKey

  const byDay = useMemo(() => {
    const m: Record<string, Entry[]> = {}
    for (const e of entries) (m[e.dateKey] ??= []).push(e)
    return m
  }, [entries])
  const dayEntries = byDay[selectedKey] ?? []
  const meals = useMemo(() => groupByMeal(dayEntries), [dayEntries])
  const kcalOf = (k: string) => (byDay[k] ?? []).reduce((s, e) => s + e.kcal, 0)

  // Rough average over logged days in the last 7 or 30 days up to the selected day.
  const avgOver = (n: number) => {
    const totals = Array.from({ length: n }, (_, i) => kcalOf(keyOf(new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - i)))).filter((t) => t > 0)
    return totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0
  }
  const dayKcal = kcalOf(selectedKey)
  const shown = range === 'day' ? dayKcal : range === 'week' ? avgOver(7) : avgOver(30)
  const shownLabel = range === 'day' ? (isToday ? 'Eaten today' : 'Eaten this day') : range === 'week' ? 'Average a day, last 7 days' : 'Average a day, last 30 days'

  const week = Array.from({ length: 7 }, (_, i) => new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - sel.getDay() + i))
  const shiftWeek = (n: number) => onSelect(keyOf(new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + n * 7)))

  const sorted = [...dayEntries].sort((a, b) => a.createdAt - b.createdAt)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const lastTime = last ? new Date(last.createdAt) : null
  const pct = Math.min(1, dayKcal / GUIDE_KCAL)

  return (
    <div className="space-y-6">
      {/* Title */}
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[14px] font-medium text-[var(--muted)]">{greeting()}, Phoebe</p>
          <h1 className="display mt-1">
            {isToday ? 'Your food, today.' : `${sel.toLocaleDateString('en-US', { weekday: 'long' })}'s food.`}
          </h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <motion.button whileTap={{ scale: 0.9 }} onClick={onSettings} className="soft-btn lg:hidden" aria-label="Settings">
            <Settings className="size-[18px]" />
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={onOpenMonth} className="soft-btn" aria-label="Open month calendar">
            <CalendarDays className="size-[18px]" />
          </motion.button>
        </div>
      </header>

      {/* Week strip */}
      <div className="flex items-center gap-2">
        <motion.button whileTap={{ scale: 0.88 }} className="soft-btn size-10 shrink-0" onClick={() => shiftWeek(-1)} aria-label="Previous week">
          <ChevronLeft className="size-4" />
        </motion.button>
        <div className="track grid flex-1 grid-cols-7 gap-1 p-1">
          {week.map((d) => {
            const k = keyOf(d)
            const active = k === selectedKey
            const has = (byDay[k] ?? []).length > 0
            return (
              <button
                key={k}
                onClick={() => onSelect(k)}
                aria-label={d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                aria-pressed={active}
                className="relative flex h-[58px] flex-col items-center justify-center rounded-full"
              >
                {active && (
                  <motion.span layoutId="week-pill" className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,.08)]" transition={{ type: 'spring', stiffness: 480, damping: 36 }} />
                )}
                <span className={cn('relative text-[10.5px] font-semibold uppercase', active ? 'text-[var(--ink)]' : 'text-[var(--muted-2)]')}>
                  {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
                </span>
                <span className={cn('relative text-[15px] font-bold tabular-nums', active || k === todayKey ? 'text-[var(--ink)]' : 'text-[var(--muted)]')}>{d.getDate()}</span>
                <span className={cn('relative mt-0.5 size-1 rounded-full', has ? 'bg-[var(--accent)]' : 'bg-transparent')} />
              </button>
            )
          })}
        </div>
        <motion.button whileTap={{ scale: 0.88 }} className="soft-btn size-10 shrink-0" onClick={() => shiftWeek(1)} aria-label="Next week">
          <ChevronRight className="size-4" />
        </motion.button>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-5">
        <Tile
          className="col-span-2 min-h-[300px] lg:min-h-[340px]"
          title="Rough calories"
          desc={`Guide ~${fmt(GUIDE_KCAL)} a day. Numbers roll to your total.`}
          onArrow={onInsights}
          arrowLabel="Open insights"
        >
          <div className="flex flex-col items-center text-center">
            <p className="text-[13px] font-medium text-[var(--muted)]">{shownLabel}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <GlassCounter value={Math.round(shown)} className="text-[64px] leading-none font-extrabold tracking-[-0.045em] lg:text-[84px]" />
              <span className="text-[22px] font-bold tracking-[-0.02em] lg:text-[26px]">kcal</span>
            </div>
            <GlassTabs
              className="mt-6"
              size="md"
              aria-label="Range"
              value={range}
              onValueChange={setRange}
              options={[
                { value: 'day', label: 'Day' },
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
              ]}
            />
          </div>
        </Tile>

        <Tile className="col-span-2 min-h-[240px] lg:col-span-1 lg:min-h-[340px]" title="Snap, keep, done" desc="Photos turn into stickers on your board." delay={0.05}>
          <div className="flex flex-col items-center gap-3">
            <GlassButton material="tinted" size="xl" className="bg-[var(--accent)] text-white" icon={<Camera />} iconPosition="start" onClick={onCamera}>
              Snap food
            </GlassButton>
            <div className="flex items-center gap-4 text-[13.5px] font-semibold text-[var(--muted)]">
              <button onClick={onGallery} className="flex items-center gap-1.5 hover:text-[var(--ink)]">
                <ImagePlus className="size-4" /> From photos
              </button>
              <button onClick={onQuick} className="flex items-center gap-1.5 hover:text-[var(--ink)]">
                <Plus className="size-4" /> Quick add
              </button>
            </div>
          </div>
        </Tile>

        <WaterCard className="col-span-2 min-h-[300px] lg:col-span-1 lg:row-span-2" glasses={water[selectedKey] ?? 0} onChange={onWater} delay={0.06} />

        {MEALS.map((m, i) => {
          const items = meals[m.id]
          const total = items.reduce((s, e) => s + e.kcal, 0)
          return (
            <Tile
              key={m.id + selectedKey}
              className="min-h-[220px] lg:min-h-[280px]"
              title={m.label}
              desc={items.length ? `${items.length} ${items.length === 1 ? 'save' : 'saves'} · ~${fmt(total)} kcal` : `Nothing yet · ${m.hint}`}
              onArrow={() => onOpenMeal(m.id)}
              arrowLabel={`Open ${m.label}`}
              delay={0.08 + i * 0.04}
            >
              {items.length ? <StickerStack items={items} photos={photos} onClick={() => onOpenMeal(m.id)} /> : (
                <button onClick={onQuick} className="empty-slot" aria-label={`Add to ${m.label}`}>
                  <m.icon className="size-6" strokeWidth={1.7} />
                </button>
              )}
            </Tile>
          )
        })}

        <Tile
          className="min-h-[220px] lg:min-h-[280px]"
          title="Meal timing"
          desc={first ? `First meal ${timeShort(first.createdAt)}` : 'Your first save starts the clock.'}
          delay={0.24}
        >
          <div className="text-center">
            <p className="flex items-center justify-center gap-1.5 text-[13px] font-medium text-[var(--muted)]">
              <Clock3 className="size-3.5" /> Last meal
            </p>
            <p className="mt-1 text-[48px] leading-none font-extrabold tracking-[-0.045em] tabular-nums lg:text-[60px]">
              {lastTime ? lastTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/ (AM|PM)/, '') : '--:--'}
              {lastTime && <span className="ml-1 text-[18px] font-bold tracking-normal">{lastTime.getHours() < 12 ? 'AM' : 'PM'}</span>}
            </p>
            <p className="mt-2 text-[13px] font-medium text-[var(--muted)]">{last && isToday ? since(last.createdAt) : last ? 'on this day' : 'no saves yet'}</p>
          </div>
        </Tile>

        <Tile className="min-h-[220px] lg:col-span-2 lg:min-h-[280px]" title="Daily guide" desc={`~${fmt(Math.max(0, GUIDE_KCAL - dayKcal))} kcal left in the guide`} delay={0.28}>
          <div className="w-full max-w-[420px]">
            <div className="flex items-center justify-between text-[13px] font-semibold">
              <span className="text-[var(--muted)]">Progress</span>
              <span className="tabular-nums">{Math.round(pct * 100)}%</span>
            </div>
            <div className="meter mt-3">
              <motion.span className="meter-fill" initial={{ width: 0 }} animate={{ width: `${Math.max(pct * 100, 4)}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
              <motion.span className="meter-knob" initial={{ left: 0 }} animate={{ left: `calc(${Math.max(pct * 100, 4)}% - 22px)` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
            </div>
            <div className="mt-2 flex justify-between text-[11.5px] text-[var(--muted-2)] tabular-nums">
              <span>0</span>
              <span>~{fmt(GUIDE_KCAL)}</span>
            </div>
          </div>
        </Tile>
      </div>
    </div>
  )
}

const timeShort = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

/** Up to three food stickers fanned out like a little pile. */
function StickerStack({ items, photos, onClick }: { items: Entry[]; photos: Record<string, string>; onClick: () => void }) {
  const shown = items.slice(-3)
  const tilts = shown.length === 1 ? [-3] : shown.length === 2 ? [-8, 6] : [-11, 2, 12]
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  const step = wide ? 46 : 30
  const offsets = shown.length === 1 ? [0] : shown.length === 2 ? [-step * 0.6, step * 0.6] : [-step, 0, step]
  return (
    <button onClick={onClick} className="relative h-[100px] w-full max-w-[220px] lg:h-[120px]" aria-label="Open this meal">
      {shown.map((e, i) => (
        <motion.span
          key={e.id}
          className="absolute top-1/2 left-1/2 w-[72px] lg:w-[96px]"
          initial={{ opacity: 0, scale: 0.6, x: '-50%', y: '-50%', rotate: 0 }}
          animate={{ opacity: 1, scale: 1, x: `calc(-50% + ${offsets[i]}px)`, y: '-50%', rotate: tilts[i] }}
          transition={{ type: 'spring', stiffness: 300, damping: 22, delay: i * 0.05 }}
          style={{ zIndex: i }}
        >
          <DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} size="md" className="shadow-[0_10px_24px_rgba(0,0,0,.14)]" alt={e.name} />
        </motion.span>
      ))}
    </button>
  )
}
