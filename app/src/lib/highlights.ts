/* A plain-text summary of the day for Claude's highlights. Names and numbers only. */
import { CONCERNS, concernItem } from './skincare'
import { BRUSH_MEALS, CHECK_ITEMS, SIMBANG_GABI, SIMBANG_TIME, WATER_GOAL, brushId, dateOf, extrasOf, keyOf, type Entry } from './store'
import { billStatus, monthKey, monthSummary, peso, totals, type MoneyData } from './money'
import { GUIDE_KCAL } from './foods'

export const HIGHLIGHTS = 'highlights'
export type Highlights = {
  headline: string
  areas: { area: 'food' | 'skin' | 'money' | 'fitness' | 'sleep' | 'habits'; status: 'good' | 'okay' | 'watch'; title: string; detail: string; tip: string }[]
  focus: string[]
  at?: number
  dateKey?: string
  /** The data each area was last written from. */
  seen?: Partial<Record<'food' | 'skin' | 'money' | 'fitness' | 'sleep' | 'habits', string>>
  /** When each area was last written. */
  areaAt?: Partial<Record<'food' | 'skin' | 'money' | 'fitness' | 'sleep' | 'habits', number>>
}

type In = {
  todayKey: string
  entries: Entry[] // food
  water: Record<string, number>
  isDone: (k: string, item: string) => boolean
  steps: Record<string, number>
  sleep: Record<string, number>
  sessions?: { start: number; end: number; mins: number; dateKey: string; nap?: boolean }[]
  notes: Record<string, Entry>
  money: MoneyData
  stepGoal: number
  level: string
  me?: string
}

export type Area = Highlights['areas'][number]['area']
export const AREAS: Area[] = ['food', 'skin', 'fitness', 'sleep', 'habits', 'money']

/** One summary per area, so a change in one area refreshes only that area. No clock time inside, so they only change when the data does. */
export function areaSummaries(x: In): Record<Area, string> {
  const now = new Date()
  const days = [0, 1, 2].map((i) => {
    const d = dateOf(x.todayKey)
    d.setDate(d.getDate() - i)
    return keyOf(d)
  })
  const food = days
    .slice(0, 2)
    .map((k) => {
      const f = x.entries.filter((e) => e.dateKey === k)
      const kcal = f.reduce((s, e) => s + e.kcal, 0)
      return `Food ${k === x.todayKey ? 'today' : 'yesterday'}: ${f.length ? f.map((e) => `${e.name} (${e.kcal} kcal)`).join(', ') : 'nothing logged'}; total ${kcal} of about ${GUIDE_KCAL} kcal guide. Water ${x.water[k] ?? 0}/${WATER_GOAL} glasses.`
    })
    .join('\n')
  const am = x.isDone(x.todayKey, 'skin-am')
  const pm = x.isDone(x.todayKey, 'skin-pm')
  const sunscreen = x.isDone(x.todayKey, 'skin-am:sunscreen')
  const concerns = CONCERNS.filter((c) => x.isDone(x.todayKey, concernItem(c.v))).map((c) => c.label)
  const skinStreak = days.filter((k) => x.isDone(k, 'skin-am') && x.isDone(k, 'skin-pm')).length
  const skin = `Skin today: morning routine ${am ? 'done' : 'not yet'}, night ${pm ? 'done' : 'not yet'}, sunscreen ${sunscreen ? 'yes' : 'not yet'}. Skin check: ${concerns.join(', ') || 'none'}. Full skincare days in last 3: ${skinStreak}.`
  const fitness = `Workouts last 3 days: ${days.filter((k) => x.isDone(k, 'workout')).length}. Steps: ${days.map((k) => x.steps[k] ?? 0).join(', ')} (today first; goal ${x.stepGoal}).`
  const hm = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const dur = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`
  const sleepDays = days.map((k, i) => {
    const s = (x.sessions ?? []).filter((v) => v.dateKey === k).sort((a, b) => a.start - b.start)
    const night = s.filter((v) => !v.nap).reduce((n, v) => n + v.mins, 0)
    const naps = s.filter((v) => v.nap)
    const label = i === 0 ? 'Today' : i === 1 ? 'Yesterday' : '2 days ago'
    if (!s.length) return `${label}: ${x.sleep[k] ? `${dur(x.sleep[k])} (hours typed in Journal)` : 'not logged'}`
    return `${label}: night sleep ${night ? `${dur(night)} (${s.filter((v) => !v.nap).map((v) => `${hm(v.start)}–${hm(v.end)}`).join(', ')})` : 'none logged'}${naps.length ? `; naps ${naps.map((v) => `${dur(v.mins)} at ${hm(v.start)}`).join(', ')}` : ''}; total ${dur(x.sleep[k] ?? 0)}`
  })
  // Simbang Gabi (Dec 16–24): dawn Mass means an early wake-up, so short nights plus naps are expected that week.
  const td = dateOf(x.todayKey)
  const sgSeason = td.getMonth() === 11 && td.getDate() >= 15 && td.getDate() <= 24
  const sgNights = sgSeason ? Array.from({ length: 9 }, (_, i) => keyOf(new Date(td.getFullYear(), 11, 16 + i))).filter((k) => x.isDone(k, SIMBANG_GABI)).length : 0
  const sgLine = sgSeason && sgNights
    ? ` Simbang Gabi: the user goes to the ${SIMBANG_TIME} dawn Mass (Dec 16–24) and has gone ${sgNights} of 9 times, so they wake very early; split sleep (short night plus a nap) is normal this week. ${td.getDate() < 24 ? `There is Mass again tomorrow at ${SIMBANG_TIME}, so bedtime tonight should allow for that early wake-up.` : 'Today is the last one.'}`
    : ''
  const sleep = `Sleep, last 3 days (a day's sleep is filed under the day the user woke up): ${sleepDays.join(' | ')}. Naps count toward the day's total. Goal about 7 hours a day.${sgLine}`
  const ticks = CHECK_ITEMS.filter((c) => x.isDone(x.todayKey, c.id)).map((c) => c.label as string)
  const brushed = BRUSH_MEALS.filter((m) => x.isDone(x.todayKey, brushId(m))).length
  let habits = `Habits today: ${ticks.join(', ') || 'none ticked'}; brushed ${brushed}/3. Simbang Gabi tonight: ${x.isDone(x.todayKey, SIMBANG_GABI) ? 'done' : 'not ticked'}. Level: ${x.level}.`
  const note = x.notes[x.todayKey] ?? x.notes[days[1]]
  if (note) {
    const ex = extrasOf(note)
    habits += ` Journal mood ${note.name || '-'}, energy ${ex.energy ?? '-'}/5${ex.highlight ? `, highlight: "${ex.highlight.slice(0, 80)}"` : ''}.`
  }
  const t = totals(x.money)
  const ms = monthSummary(x.money.txs, monthKey(now), x.money.accounts)
  const due = billStatus(x.money.bills, x.money.txs, now, x.money.accounts).filter((b) => !b.paid && !b.nextMonth && !b.bill.parents && b.bill.amount > 0 && (!b.dueAt || monthKey(b.dueAt) === monthKey(now)))
  let money = `Money: have ${peso(t.have)}, owe ${peso(t.owe)}. Spent this month ${peso(ms.spent)} (${Object.entries(ms.byCat).map(([c, v]) => `${c} ${peso(v)}`).join(', ') || 'nothing logged'}). Unpaid dues this month: ${due.map((b) => `${b.bill.name.replace(' · to pay', '')} ${peso(b.bill.amount)}${b.bill.dueDay ? ` due day ${b.bill.dueDay}` : ''}`).join(', ') || 'none'}.`
  const todaySpend = x.money.txs.filter((tx) => tx.kind === 'expense' && keyOf(new Date(tx.at)) === x.todayKey && !tx.covered)
  if (todaySpend.length) money += ` Spent today: ${todaySpend.map((tx) => `${tx.note || tx.category} ${peso(tx.amount)}`).join(', ')}.`
  return { food, skin, fitness, sleep, habits, money }
}

const header = (x: In) => {
  const now = new Date()
  return [`Now: ${now.toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`, x.me ? `About me: ${x.me}` : ''].filter(Boolean).join('\n')
}

export function daySummary(x: In): string {
  const a = areaSummaries(x)
  return [header(x), ...AREAS.map((k) => a[k])].join('\n\n')
}

/** Summary for refreshing just one area. */
export const areaPrompt = (x: In, area: Area, all = areaSummaries(x)) => `${header(x)}\n\n${all[area]}`
