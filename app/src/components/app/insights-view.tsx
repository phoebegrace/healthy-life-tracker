import { motion } from 'motion/react'
import { useMemo } from 'react'

import { EvilBarChart } from '@/components/evilcharts/charts/recharts-bar-chart'
import type { ChartConfig } from '@/components/evilcharts/ui/recharts-chart'
import { GUIDE_KCAL, foodById } from '@/lib/foods'
import { fmt, timeOf } from '@/lib/meals'
import { dateOf, keyOf, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'
import { MonthGrid } from './month-grid'

const chartConfig = {
  kcal: { label: 'Rough kcal', colors: { light: ['#ff8fbf', '#b79ced'] } },
} satisfies ChartConfig

export function InsightsView({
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

  const stats = useMemo(() => {
    const byDay: Record<string, Entry[]> = {}
    for (const e of entries) (byDay[e.dateKey] ??= []).push(e)
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - 6 + i)
      const list = byDay[keyOf(d)] ?? []
      return { day: d.toLocaleDateString('en-US', { weekday: 'short' }), kcal: list.reduce((s, e) => s + e.kcal, 0), list }
    })
    const logged = week.filter((w) => w.list.length)
    const avg = logged.length ? logged.reduce((s, w) => s + w.kcal, 0) / logged.length : 0
    const firsts = logged.map((w) => Math.min(...w.list.map((e) => { const d = new Date(e.createdAt); return d.getHours() * 60 + d.getMinutes() })))
    const avgFirst = firsts.length ? firsts.reduce((a, b) => a + b, 0) / firsts.length : null
    const counts: Record<string, number> = {}
    for (const w of week) for (const e of w.list) counts[e.foodId] = (counts[e.foodId] ?? 0) + 1
    const topId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
    return { week, loggedDays: logged.length, avg, avgFirst, top: topId ? foodById(topId) : null, topCount: topId ? counts[topId] : 0 }
  }, [entries, selectedKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const firstLabel =
    stats.avgFirst == null ? '—' : timeOf(new Date(2000, 0, 1, Math.floor(stats.avgFirst / 60), Math.round(stats.avgFirst % 60)).getTime())

  const tiles = [
    { label: 'Avg per logged day', value: stats.avg ? `~${fmt(stats.avg)}` : '—', unit: 'kcal', bg: 'var(--pink-light)' },
    { label: 'Days logged', value: `${stats.loggedDays}/7`, unit: 'this week', bg: 'var(--blue-light)' },
    { label: 'Usual first meal', value: firstLabel, unit: 'average', bg: 'var(--peach-light)'.replace('peach','peach') },
    { label: 'Most saved', value: stats.top ? stats.top.name.split(',')[0] : '—', small: true, unit: stats.top ? `saved ${stats.topCount}× this week` : 'nothing yet', bg: 'var(--purple-light)' },
  ]

  return (
    <div className="space-y-5">
      <header>
        <p className="text-[13px] font-medium text-[var(--muted)] lg:text-[15px]">7 days to {sel.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
        <h1 className="text-[28px] leading-tight font-extrabold tracking-[-0.03em] lg:text-[32px]">Insights</h1>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {tiles.map((t, i) => (
          <motion.div
            key={t.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="surface p-4 lg:p-5"
          >
            <p className="flex items-center gap-2 text-[12px] font-semibold text-[var(--muted)]">
              <span className="size-2 rounded-full" style={{ background: t.bg.replace('-light', '') }} />
              {t.label}
            </p>
            <p className={cn('mt-2 truncate leading-none font-extrabold tracking-[-0.02em] tabular-nums', t.small ? 'text-[19px]' : 'text-[24px]')}>{t.value}</p>
            <p className="mt-1.5 truncate text-[12.5px] text-[var(--muted)]">{t.unit}</p>
          </motion.div>
        ))}
      </section>

      <div className="space-y-5 lg:grid lg:grid-cols-[1.35fr_1fr] lg:items-start lg:gap-5 lg:space-y-0">
      <section className="surface p-4 lg:p-6">
        <div className="flex items-end justify-between">
          <h2 className="text-[16px] font-bold">Rough kcal per day</h2>
          <span className="text-[12.5px] text-[var(--muted)]">guide ~{fmt(GUIDE_KCAL)}</span>
        </div>
        {stats.loggedDays ? (
          <EvilBarChart key={selectedKey} className="mt-3 h-48 w-full lg:h-72" config={chartConfig} data={stats.week.map(({ day, kcal }) => ({ day, kcal }))} barRadius={10} animationType="left-to-right">
            <EvilBarChart.XAxis dataKey="day" />
            <EvilBarChart.Tooltip roundness="lg" />
            <EvilBarChart.Bar dataKey="kcal" variant="hatched" />
          </EvilBarChart>
        ) : (
          <p className="mt-3 rounded-2xl bg-[var(--soft)] px-4 py-10 text-center text-[14px] text-[var(--muted)]">Save a few meals and your week appears here.</p>
        )}
      </section>

      <section className="surface p-4 lg:p-6">
        <h2 className="mb-2 text-[16px] font-bold">Month</h2>
        <MonthGrid entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onSelect={onSelect} />
      </section>
      </div>
    </div>
  )
}
