import { motion } from 'motion/react'
import { useMemo } from 'react'

import { EvilBarChart } from '@/components/evilcharts/charts/recharts-bar-chart'
import type { ChartConfig } from '@/components/evilcharts/ui/recharts-chart'
import { GlassCounter } from '@/components/liquid-glass'
import { GUIDE_KCAL, foodById } from '@/lib/foods'
import { fmt, timeOf } from '@/lib/meals'
import { WATER_GOAL, dateOf, keyOf, type Entry } from '@/lib/store'
import { FoodIcon } from './food-icon'
import { MonthGrid } from './month-grid'
import { Tile } from './tile'

const chartConfig = {
  kcal: { label: 'Rough kcal', colors: { light: ['#3d8bff', '#9cc3ff'] } },
} satisfies ChartConfig

export function InsightsView({
  entries,
  water,
  photos,
  todayKey,
  selectedKey,
  onSelect,
}: {
  entries: Entry[]
  water: Record<string, number>
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
}) {
  const sel = dateOf(selectedKey)

  const stats = useMemo(() => {
    const byDay: Record<string, Entry[]> = {}
    for (const e of entries) (byDay[e.dateKey] ??= []).push(e)
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - 6 + i)
      const list = byDay[keyOf(d)] ?? []
      return { day: d.toLocaleDateString('en-US', { weekday: 'short' }), kcal: list.reduce((s, e) => s + e.kcal, 0), n: list.length, list }
    })
    const logged = week.filter((w) => w.n)
    const avg = logged.length ? logged.reduce((s, w) => s + w.kcal, 0) / logged.length : 0
    const firsts = logged.map((w) => Math.min(...w.list.map((e) => { const d = new Date(e.createdAt); return d.getHours() * 60 + d.getMinutes() })))
    const avgFirst = firsts.length ? firsts.reduce((a, b) => a + b, 0) / firsts.length : null
    const counts: Record<string, number> = {}
    for (const w of week) for (const e of w.list) counts[e.foodId] = (counts[e.foodId] ?? 0) + 1
    const topId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
    return {
      chart: week.map(({ day, kcal }) => ({ day, kcal })),
      loggedDays: logged.length,
      avg,
      avgFirst,
      topId,
      topCount: topId ? counts[topId] : 0,
    }
  }, [entries, selectedKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const waterWeek = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - 6 + i)
    return { day: d.toLocaleDateString('en-US', { weekday: 'narrow' }), n: water[keyOf(d)] ?? 0 }
  })
  const waterDays = waterWeek.filter((w) => w.n > 0)
  const waterAvg = waterDays.length ? waterDays.reduce((a, w) => a + w.n, 0) / waterDays.length : 0

  const firstTime =
    stats.avgFirst == null ? null : new Date(2000, 0, 1, Math.floor(stats.avgFirst / 60), Math.round(stats.avgFirst % 60))
  const top = stats.topId ? foodById(stats.topId) : null

  return (
    <div className="space-y-8">
      <header>
        <p className="text-[14px] font-medium text-[var(--muted)]">7 days to {sel.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</p>
        <h1 className="display mt-1">Insights.</h1>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-5">
        <Tile className="min-h-[200px] lg:min-h-[240px]" title="Average a day" desc="Across days you logged">
          <div className="flex items-baseline gap-1.5">
            <GlassCounter value={Math.round(stats.avg)} className="text-[44px] leading-none font-extrabold tracking-[-0.045em] lg:text-[52px]" />
            <span className="text-[15px] font-bold">kcal</span>
          </div>
        </Tile>
        <Tile className="min-h-[200px] lg:min-h-[240px]" title="Days logged" desc="This week" delay={0.04}>
          <p className="text-[44px] leading-none font-extrabold tracking-[-0.045em] tabular-nums lg:text-[52px]">
            {stats.loggedDays}
            <span className="text-[22px] text-[var(--muted-2)]">/7</span>
          </p>
        </Tile>
        <Tile className="min-h-[200px] lg:min-h-[240px]" title="Usual first meal" desc="Average start of your day" delay={0.08}>
          <p className="text-[40px] leading-none font-extrabold tracking-[-0.045em] tabular-nums lg:text-[48px]">
            {firstTime ? firstTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ (AM|PM)/, '') : '--:--'}
            {firstTime && <span className="ml-1 text-[16px] font-bold tracking-normal">{firstTime.getHours() < 12 ? 'AM' : 'PM'}</span>}
          </p>
        </Tile>
        <Tile className="min-h-[200px] lg:min-h-[240px]" title={top ? top.name.split(',')[0] : 'Most saved'} desc={top ? `Most saved · ${stats.topCount}× this week` : 'Nothing saved yet'} delay={0.12}>
          {top ? (
            <FoodIcon foodId={top.id} className="size-20 rounded-[26px] shadow-[0_10px_24px_rgba(0,0,0,.08)]" iconClassName="size-9" />
          ) : (
            <span className="empty-slot" />
          )}
        </Tile>

        <Tile className="col-span-2 min-h-[200px] lg:col-span-1 lg:min-h-[240px]" title="Water a day" desc={`Average on days logged · goal ${WATER_GOAL}`} delay={0.14}>
          <div className="flex w-full flex-col items-center gap-3">
            <p className="text-[44px] leading-none font-extrabold tracking-[-0.045em] tabular-nums">
              {waterAvg ? waterAvg.toFixed(1).replace(/\.0$/, '') : '0'}
              <span className="ml-1 text-[15px] font-bold tracking-normal">glasses</span>
            </p>
            <div className="flex h-12 items-end gap-1.5" aria-hidden>
              {waterWeek.map((w, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <motion.span
                    className="w-3 rounded-full bg-[var(--accent)]"
                    initial={{ height: 3 }}
                    animate={{ height: Math.max(3, Math.min(1, w.n / WATER_GOAL) * 36) }}
                    transition={{ delay: 0.2 + i * 0.05, type: 'spring', stiffness: 160, damping: 18 }}
                    style={{ opacity: w.n ? 1 : 0.25 }}
                  />
                  <span className="text-[9.5px] font-semibold text-[var(--muted-2)]">{w.day}</span>
                </div>
              ))}
            </div>
          </div>
        </Tile>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-2 lg:gap-5">
        <Tile
          className="col-span-2 min-h-[320px] lg:col-span-1 lg:min-h-[420px]"
          bodyClassName="items-stretch px-5 pt-6 pb-2"
          title="Rough kcal per day"
          desc={`Guide ~${fmt(GUIDE_KCAL)} a day`}
          delay={0.16}
        >
          {stats.loggedDays ? (
            <EvilBarChart key={selectedKey} className="h-full min-h-[220px] w-full" config={chartConfig} data={stats.chart} barRadius={12} animationType="left-to-right">
              <EvilBarChart.XAxis dataKey="day" />
              <EvilBarChart.Tooltip roundness="lg" />
              <EvilBarChart.Bar dataKey="kcal" variant="gradient" />
            </EvilBarChart>
          ) : (
            <p className="grid w-full place-items-center text-[14px] text-[var(--muted)]">Save a few meals and your week appears here.</p>
          )}
        </Tile>

        <Tile className="col-span-2 lg:col-span-1" bodyClassName="block p-5" title="Month" desc="Each day wears its newest save. Tap one to open it." delay={0.2}>
          <MonthGrid entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onSelect={onSelect} />
        </Tile>
      </div>
      <p className="text-center text-[12.5px] text-[var(--muted-2)]">Last updated {timeOf(Date.now())}</p>
    </div>
  )
}
