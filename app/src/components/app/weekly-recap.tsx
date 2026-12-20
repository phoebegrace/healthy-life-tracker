import { motion } from 'motion/react'

import { fmtMins, type SleepSession } from '@/lib/sleep'
import { SIMBANG_GABI, dateOf, keyOf } from '@/lib/store'

type Checks = { isDone: (dateKey: string, item: string) => boolean }

/** Monday-to-today look back, celebrating what got done. */
export function WeeklyRecap({ checks, todayKey, steps, stepGoal, workoutTarget, sleep }: { checks: Checks; todayKey: string; steps: Record<string, number>; stepGoal: number; workoutTarget: number; sleep: SleepSession[] }) {
  const today = dateOf(todayKey)
  const back = (today.getDay() + 6) % 7 // days since Monday
  const keys = Array.from({ length: back + 1 }, (_, i) => {
    const d = new Date(today)
    d.setDate(d.getDate() - (back - i))
    return keyOf(d)
  })
  const n = keys.length
  const workouts = keys.filter((k) => checks.isDone(k, 'workout')).length
  const stepDays = keys.filter((k) => (steps[k] ?? 0) >= stepGoal).length
  const skin = keys.reduce((a, k) => a + (checks.isDone(k, 'skin-am') ? 1 : 0) + (checks.isDone(k, 'skin-pm') ? 1 : 0), 0)
  // Simbang Gabi is a 9-night novena (Dec 16–24), so count the whole season, not just this week.
  const novena = Array.from({ length: 9 }, (_, i) => keyOf(new Date(today.getFullYear(), 11, 16 + i)))
  const masses = today.getMonth() === 11 ? novena.filter((k) => checks.isDone(k, SIMBANG_GABI)).length : 0
  const sleepDays = keys.map((k) => sleep.filter((s) => s.dateKey === k).reduce((a, s) => a + s.mins, 0)).filter((m) => m > 0)
  const sleepAvg = sleepDays.length ? sleepDays.reduce((a, m) => a + m, 0) / sleepDays.length : 0
  const target = Math.max(1, Math.round((workoutTarget * n) / 7))

  const tiles = [
    { emoji: '💪', label: 'Workouts', value: `${workouts}`, sub: `of ${workoutTarget} this week`, pct: workouts / target },
    { emoji: '👟', label: 'Step goal', value: `${stepDays}/${n}`, sub: 'days hit', pct: stepDays / n },
    { emoji: '🧴', label: 'Skincare', value: `${skin}/${n * 2}`, sub: 'routines done', pct: skin / (n * 2) },
    { emoji: '😴', label: 'Sleep', value: sleepAvg ? fmtMins(sleepAvg) : '–', sub: sleepAvg ? 'average a day' : 'none logged', pct: sleepAvg / 420 },
  ]
  if (masses) tiles.push({ emoji: '⛪', label: 'Simbang Gabi', value: `${masses}/9`, sub: masses === 9 ? 'novena complete 🙏' : 'nights so far', pct: masses / 9 })
  const tracked = tiles.filter((t) => t.pct > 0)
  const score = tiles.reduce((a, t) => a + Math.min(1, t.pct), 0) / tiles.length
  const headline =
    score >= 0.8 ? 'You’re on fire this week 🔥' : score >= 0.5 ? 'Lovely consistency 💪' : tracked.length ? 'Good start, keep it going 🌱' : 'A fresh week. Small wins count ✨'
  const best = [...tiles].sort((a, b) => b.pct - a.pct)[0]

  return (
    <div className="p-4">
      <p className="text-[20px] leading-tight font-bold">{headline}</p>
      <p className="mt-1 text-[14px] text-[var(--label-2)]">
        {tracked.length && best.pct > 0 ? `Your strongest habit so far: ${best.label.toLowerCase()}.` : `Day ${n} of 7. Tick one thing today to get going.`}
      </p>
      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-[14px] bg-black/[.04] p-3">
            <p className="text-[13px] text-[var(--label-2)]">
              {t.emoji} {t.label}
            </p>
            <p className="mt-0.5 text-[22px] leading-tight font-bold tabular-nums">{t.value}</p>
            <p className="text-[12px] text-[var(--label-2)]">{t.sub}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[.07]">
              <motion.div className="h-full rounded-full" style={{ background: t.pct >= 1 ? '#34c759' : '#5856d6' }} initial={{ width: 0 }} animate={{ width: `${Math.min(1, t.pct) * 100}%` }} transition={{ duration: 0.7 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
