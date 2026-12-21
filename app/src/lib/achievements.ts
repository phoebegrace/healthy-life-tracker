/* Achievements, points and penalties, worked out from what's already tracked. */
import { BODY_AREAS, bodyItem } from './skincare'
import { CHECK_ITEMS, SIMBANG_GABI, WATER_GOAL, brushId, dateOf, keyOf, type Entry } from './store'
import { billStatus, type MoneyData } from './money'

export const ACHIEVEMENTS_SEEN = 'achievements-seen'

export type Ctx = {
  isDone: (dateKey: string, item: string) => boolean
  todayKey: string
  steps: Record<string, number>
  sleep: Record<string, number> // minutes per day
  water: Record<string, number>
  notes: Record<string, Entry>
  stepGoal: number
  money: MoneyData
  scans: number
  /** First day points and penalties count from. */
  start: string
}

const daysBack = (todayKey: string, n: number, includeToday = true) =>
  Array.from({ length: n }, (_, i) => {
    const d = dateOf(todayKey)
    d.setDate(d.getDate() - (includeToday ? i : i + 1))
    return keyOf(d)
  })

/** Longest run of consecutive days (ending at any point in the last 60) where test passes. */
const bestRun = (c: Ctx, test: (k: string) => boolean) => {
  let best = 0
  let run = 0
  for (const k of daysBack(c.todayKey, 60).reverse()) {
    run = test(k) ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}
const countDays = (c: Ctx, n: number, test: (k: string) => boolean) => daysBack(c.todayKey, n).filter(test).length

const skinDone = (c: Ctx, k: string) => c.isDone(k, 'skin-am') && c.isDone(k, 'skin-pm')

export type Achievement = { id: string; emoji: string; title: string; desc: string; progress: (c: Ctx) => [number, number] }

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'simbang-complete',
    emoji: '⛪',
    title: 'Simbang Gabi complete',
    desc: 'Heard all 9 dawn Masses.',
    progress: (c) => {
      const y = dateOf(c.todayKey).getFullYear()
      return [Array.from({ length: 9 }, (_, i) => keyOf(new Date(y, 11, 16 + i))).filter((k) => c.isDone(k, SIMBANG_GABI)).length, 9]
    },
  },
  { id: 'first-workout', emoji: '💪', title: 'First sweat', desc: 'Logged your first workout.', progress: (c) => [Math.min(1, countDays(c, 60, (k) => c.isDone(k, 'workout'))), 1] },
  { id: 'workout-week', emoji: '🔥', title: 'On a roll', desc: '3 workouts in 7 days.', progress: (c) => [Math.min(3, countDays(c, 7, (k) => c.isDone(k, 'workout'))), 3] },
  { id: 'glow-week', emoji: '✨', title: 'Glow week', desc: 'Morning and night skincare 7 days in a row.', progress: (c) => [Math.min(7, bestRun(c, (k) => skinDone(c, k))), 7] },
  { id: 'sunscreen-7', emoji: '☀️', title: 'SPF hero', desc: 'Sunscreen 7 days in a row.', progress: (c) => [Math.min(7, bestRun(c, (k) => c.isDone(k, 'skin-am:sunscreen'))), 7] },
  { id: 'face-scan', emoji: '📸', title: 'Skin check-in', desc: 'Did your first face scan.', progress: (c) => [Math.min(1, c.scans), 1] },
  { id: 'body-care', emoji: '🧴', title: 'Head to toe', desc: '5 body-care nights.', progress: (c) => [Math.min(5, countDays(c, 60, (k) => BODY_AREAS.some((a) => c.isDone(k, bodyItem(a.id))))), 5] },
  { id: 'steps-10k', emoji: '👟', title: '10K day', desc: 'Walked 10,000 steps in a day.', progress: (c) => [Math.min(10000, Math.max(0, ...daysBack(c.todayKey, 60).map((k) => c.steps[k] ?? 0))), 10000] },
  { id: 'steps-goal-5', emoji: '🚶‍♀️', title: 'Steady steps', desc: 'Hit your step goal 5 days in a week.', progress: (c) => [Math.min(5, countDays(c, 7, (k) => (c.steps[k] ?? 0) >= c.stepGoal)), 5] },
  { id: 'sleep-5', emoji: '😴', title: 'Well rested', desc: '7+ hours of sleep 5 days in a week.', progress: (c) => [Math.min(5, countDays(c, 7, (k) => (c.sleep[k] ?? 0) >= 420)), 5] },
  { id: 'hydrated-7', emoji: '💧', title: 'Hydrated', desc: `${WATER_GOAL} glasses of water 7 days in a row.`, progress: (c) => [Math.min(7, bestRun(c, (k) => (c.water[k] ?? 0) >= WATER_GOAL)), 7] },
  { id: 'brush-7', emoji: '🪥', title: 'Fresh smile', desc: 'Brushed after every meal 7 days in a row.', progress: (c) => [Math.min(7, bestRun(c, (k) => ['breakfast', 'lunch', 'dinner'].every((m) => c.isDone(k, brushId(m as 'breakfast'))))), 7] },
  { id: 'journal-7', emoji: '📓', title: 'Dear diary', desc: 'Wrote in your journal on 7 days.', progress: (c) => [Math.min(7, Object.values(c.notes).filter((n) => n.note || n.name).length), 7] },
  { id: 'goal-reached', emoji: '🏆', title: 'Goal getter', desc: 'Reached a savings goal.', progress: (c) => [Math.min(1, c.money.goals.filter((g) => g.saved >= g.target).length), 1] },
  { id: 'money-first', emoji: '🪙', title: 'Money minded', desc: 'Logged your first expense.', progress: (c) => [Math.min(1, c.money.txs.filter((t) => t.kind === 'expense').length), 1] },
  { id: 'money-30', emoji: '📒', title: 'Every peso counts', desc: 'Logged 30 transactions.', progress: (c) => [Math.min(30, c.money.txs.length), 30] },
  {
    id: 'bills-paid',
    emoji: '🧾',
    title: 'Bills sorted',
    desc: 'Paid every bill for the month.',
    progress: (c) => {
      const s = billStatus(c.money.bills, c.money.txs, dateOf(c.todayKey), c.money.accounts)
      // Only once you've actually paid something this month, so an empty or brand-new list can't unlock it.
      const today = dateOf(c.todayKey)
      const paidSomething = c.money.txs.some((t) => !!t.bill && new Date(t.at).getMonth() === today.getMonth() && new Date(t.at).getFullYear() === today.getFullYear())
      return s.length && paidSomething ? [s.filter((b) => b.paid).length, s.length] : [0, Math.max(1, s.length)]
    },
  },
]

export const unlocked = (c: Ctx) => ACHIEVEMENTS.filter((a) => {
  const [n, of] = a.progress(c)
  return n >= of
})

/* ───────── points ───────── */

export type Line = { label: string; pts: number }

export function dayPoints(c: Ctx, k: string): { earned: Line[]; lost: Line[] } {
  const earned: Line[] = []
  const lost: Line[] = []
  const add = (ok: boolean, label: string, pts: number) => ok && earned.push({ label, pts })
  for (const it of CHECK_ITEMS) add(c.isDone(k, it.id), it.label, 2)
  const brushed = ['breakfast', 'lunch', 'dinner'].filter((m) => c.isDone(k, brushId(m as 'breakfast'))).length
  add(brushed > 0, `Brushed ×${brushed}`, brushed)
  add(c.isDone(k, 'skin-am'), 'Morning skincare', 5)
  add(c.isDone(k, 'skin-pm'), 'Night skincare', 5)
  add(BODY_AREAS.some((a) => c.isDone(k, bodyItem(a.id))), 'Body care', 3)
  add(c.isDone(k, 'workout'), 'Workout', 10)
  add((c.steps[k] ?? 0) >= c.stepGoal, 'Step goal', 10)
  add((c.sleep[k] ?? 0) >= 420, '7h+ sleep', 5)
  add((c.water[k] ?? 0) >= WATER_GOAL, 'Water goal', 5)
  add(c.isDone(k, SIMBANG_GABI), 'Simbang Gabi', 10)
  add(!!(c.notes[k]?.note || c.notes[k]?.name), 'Journal', 5)
  add(c.money.txs.some((t) => keyOf(new Date(t.at)) === k), 'Tracked spending', 2)

  // Penalties only for finished days since points started, so nothing is held against you before.
  if (k < c.todayKey && k >= c.start) {
    if (!c.isDone(k, 'skin-am:sunscreen')) lost.push({ label: 'No sunscreen', pts: -5 })
    if (!c.isDone(k, 'skin-am') && !c.isDone(k, 'skin-pm')) lost.push({ label: 'Skipped skincare', pts: -5 })
    if ((c.sleep[k] ?? 0) > 0 && (c.sleep[k] ?? 0) < 300) lost.push({ label: 'Under 5h sleep', pts: -5 })
    if ((c.water[k] ?? 0) < 4) lost.push({ label: 'Under 4 glasses of water', pts: -3 })
    if (brushed < 2) lost.push({ label: 'Brushed less than twice', pts: -3 })
  }
  return { earned, lost }
}

const sum = (l: Line[]) => l.reduce((a, x) => a + x.pts, 0)

export function pointsSummary(c: Ctx) {
  let total = 0
  for (const k of daysBack(c.todayKey, 120)) {
    if (k < c.start) continue
    const d = dayPoints(c, k)
    total += sum(d.earned) + sum(d.lost)
  }
  // Each unlocked achievement is worth a bonus.
  total += unlocked(c).length * 25
  // Overdue bills cost points while they stay unpaid.
  const overdue = billStatus(c.money.bills, c.money.txs, dateOf(c.todayKey), c.money.accounts).filter((b) => b.overdue).length
  total -= overdue * 10
  total = Math.max(0, total)
  const week = daysBack(c.todayKey, 7).filter((k) => k >= c.start).map((k) => dayPoints(c, k))
  const yKey = daysBack(c.todayKey, 1, false)[0]
  return {
    total,
    level: Math.floor(total / 250) + 1,
    intoLevel: total % 250,
    weekEarned: week.reduce((a, d) => a + sum(d.earned), 0),
    weekLost: week.reduce((a, d) => a + sum(d.lost), 0) - overdue * 10,
    today: dayPoints(c, c.todayKey),
    yesterday: yKey >= c.start ? dayPoints(c, yKey) : { earned: [], lost: [] },
    overdue,
  }
}

export const LEVEL_NAMES = ['Seedling ', 'Sprout ', 'Bloom ', 'Glow ', 'Radiant ', 'Legend ']
export const levelName = (l: number) => LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, l - 1)]

/* ───────── fines: penalties paid into savings ───────── */

export const PESO_PER_POINT = 5
export const fineItem = (dateKey: string) => `fine:${dateKey}`

/** The goal to send fines to: the one due soonest, else the one furthest from done. */
export function fineGoal(c: Ctx) {
  const open = c.money.goals.filter((g) => g.saved < g.target)
  if (!open.length) return null
  const dated = open.filter((g) => g.by).sort((a, b) => (a.by! < b.by! ? -1 : 1))
  return dated[0] ?? [...open].sort((a, b) => a.saved / a.target - b.saved / b.target)[0]
}

/** Unpaid fines from the last 7 finished days. */
export function unpaidFines(c: Ctx) {
  return daysBack(c.todayKey, 7, false)
    .filter((k) => k >= c.start && !c.isDone(k, fineItem(k)))
    .map((k) => {
      const lost = dayPoints(c, k).lost
      return { dateKey: k, lost, pesos: -lost.reduce((s, l) => s + l.pts, 0) * PESO_PER_POINT }
    })
    .filter((f) => f.pesos > 0)
}
