import { Clock3, Droplet, Flame, Star } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, type ReactNode } from 'react'

import { EvilBarChart } from '@/components/evilcharts/charts/recharts-bar-chart'
import type { ChartConfig } from '@/components/evilcharts/ui/recharts-chart'
import { GUIDE_KCAL, foodById } from '@/lib/foods'
import { fmt } from '@/lib/meals'
import { WATER_GOAL, dateOf, keyOf, type Entry } from '@/lib/store'
import { FoodIcon } from './food-icon'
import { IOS, LargeTitle, Section } from './ios'
import { MonthGrid } from './month-grid'

const kcalConfig = { kcal: { label: 'Calories', colors: { light: ['#ff2d55', '#ff6b8a'] } } } satisfies ChartConfig

/** A Health-style trend card: coloured category label, then the main figure. */
function TrendCard({ icon: Icon, color, label, value, unit, note, children, delay = 0 }: { icon: typeof Flame; color: string; label: string; value: ReactNode; unit?: string; note?: string; children?: ReactNode; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="ios-card p-4">
      <p className="flex items-center gap-1.5 text-[15px] font-semibold" style={{ color }}>
        <Icon className="size-[17px]" strokeWidth={2.4} /> {label}
      </p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          {note && <p className="text-[13px] font-semibold text-[var(--label-2)]">{note}</p>}
          <p className="text-[28px] leading-tight font-bold tracking-[-0.02em] tabular-nums">
            {value}
            {unit && <span className="ml-1 text-[15px] font-semibold text-[var(--label-2)]">{unit}</span>}
          </p>
        </div>
        {children}
      </div>
    </motion.div>
  )
}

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
      return { key: keyOf(d), day: d.toLocaleDateString('en-US', { weekday: 'short' }), letter: d.toLocaleDateString('en-US', { weekday: 'narrow' }), kcal: list.reduce((s, e) => s + e.kcal, 0), list }
    })
    const logged = week.filter((w) => w.list.length)
    const avg = logged.length ? logged.reduce((s, w) => s + w.kcal, 0) / logged.length : 0
    const firsts = logged.map((w) => Math.min(...w.list.map((e) => { const d = new Date(e.createdAt); return d.getHours() * 60 + d.getMinutes() })))
    const avgFirst = firsts.length ? firsts.reduce((a, b) => a + b, 0) / firsts.length : null
    const counts: Record<string, number> = {}
    for (const w of week) for (const e of w.list) counts[e.foodId] = (counts[e.foodId] ?? 0) + 1
    const topId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
    return { week, chart: week.map(({ day, kcal }) => ({ day, kcal })), loggedDays: logged.length, avg, avgFirst, topId, topCount: topId ? counts[topId] : 0 }
  }, [entries, selectedKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const waterWeek = stats.week.map((w) => ({ letter: w.letter, n: water[w.key] ?? 0 }))
  const waterDays = waterWeek.filter((w) => w.n > 0)
  const waterAvg = waterDays.length ? waterDays.reduce((a, w) => a + w.n, 0) / waterDays.length : 0
  const firstTime = stats.avgFirst == null ? null : new Date(2000, 0, 1, Math.floor(stats.avgFirst / 60), Math.round(stats.avgFirst % 60))
  const top = stats.topId ? foodById(stats.topId) : null

  return (
    <div className="space-y-7">
      <LargeTitle eyebrow={`7 days to ${sel.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`} title="Trends" />

      <div className="grid gap-3 lg:grid-cols-2 lg:gap-5">
        <TrendCard icon={Flame} color={IOS.pink} label="Calories" note="Daily Average" value={fmt(stats.avg)} unit="kcal">
          <p className="text-right text-[13px] text-[var(--label-2)]">
            {stats.loggedDays}/7 days logged
            <br />
            guide {fmt(GUIDE_KCAL)}
          </p>
        </TrendCard>
        <TrendCard icon={Droplet} color={IOS.blue} label="Water" note="Daily Average" value={waterAvg ? waterAvg.toFixed(1).replace(/\.0$/, '') : '0'} unit="glasses" delay={0.04}>
          <div className="flex h-10 items-end gap-1" aria-hidden>
            {waterWeek.map((w, i) => (
              <div key={i} className="flex flex-col items-center gap-0.5">
                <motion.span className="w-2.5 rounded-full bg-[#007aff]" initial={{ height: 3 }} animate={{ height: Math.max(3, Math.min(1, w.n / WATER_GOAL) * 30) }} transition={{ delay: 0.2 + i * 0.05, type: 'spring', stiffness: 160, damping: 18 }} style={{ opacity: w.n ? 1 : 0.25 }} />
                <span className="text-[9px] font-semibold text-[var(--label-3)]">{w.letter}</span>
              </div>
            ))}
          </div>
        </TrendCard>
        <TrendCard
          icon={Clock3}
          color={IOS.orange}
          label="First Meal"
          note="Usual Time"
          value={firstTime ? firstTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ (AM|PM)/, '') : '--:--'}
          unit={firstTime ? (firstTime.getHours() < 12 ? 'AM' : 'PM') : undefined}
          delay={0.08}
        />
        <TrendCard icon={Star} color={IOS.purple} label="Most Saved" note={top ? `${stats.topCount}× this week` : 'This week'} value={top ? top.name.split(',')[0] : '—'} delay={0.12}>
          {top && <FoodIcon foodId={top.id} className="size-12 rounded-[12px]" iconClassName="size-6" />}
        </TrendCard>
      </div>

      <div className="space-y-7 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
        <Section title="Calories by Day" footer="Rough estimates from the foods you saved.">
          <div className="p-4">
            {stats.loggedDays ? (
              <EvilBarChart key={selectedKey} className="h-52 w-full" config={kcalConfig} data={stats.chart} barRadius={6} animationType="left-to-right">
                <EvilBarChart.XAxis dataKey="day" />
                <EvilBarChart.Tooltip roundness="lg" />
                <EvilBarChart.Bar dataKey="kcal" variant="default" />
              </EvilBarChart>
            ) : (
              <p className="py-12 text-center text-[15px] text-[var(--label-2)]">No saves this week yet.</p>
            )}
          </div>
        </Section>
        <Section title="Month" footer="Each day shows its newest save. Tap a day to open it.">
          <div className="p-4">
            <MonthGrid entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onSelect={onSelect} />
          </div>
        </Section>
      </div>
    </div>
  )
}
