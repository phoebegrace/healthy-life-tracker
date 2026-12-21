/* A plain-text summary of the day for Claude's highlights. Names and numbers only. */
import { CONCERNS, concernItem } from './skincare'
import { BRUSH_MEALS, CHECK_ITEMS, SIMBANG_GABI, WATER_GOAL, brushId, dateOf, extrasOf, keyOf, type Entry } from './store'
import { billStatus, monthKey, monthSummary, peso, totals, type MoneyData } from './money'
import { GUIDE_KCAL } from './foods'

export const HIGHLIGHTS = 'highlights'
export type Highlights = {
  headline: string
  areas: { area: 'food' | 'skin' | 'money' | 'fitness' | 'sleep' | 'habits'; status: 'good' | 'okay' | 'watch'; title: string; detail: string; tip: string }[]
  focus: string[]
  at?: number
  dateKey?: string
}

type In = {
  todayKey: string
  entries: Entry[] // food
  water: Record<string, number>
  isDone: (k: string, item: string) => boolean
  steps: Record<string, number>
  sleep: Record<string, number>
  notes: Record<string, Entry>
  money: MoneyData
  stepGoal: number
  level: string
  me?: string
}

export function daySummary(x: In): string {
  const L: string[] = []
  const now = new Date()
  L.push(`Now: ${now.toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`)
  if (x.me) L.push(`About me: ${x.me}`)
  const days = [0, 1, 2].map((i) => {
    const d = dateOf(x.todayKey)
    d.setDate(d.getDate() - i)
    return keyOf(d)
  })
  // Food and water
  for (const k of days.slice(0, 2)) {
    const food = x.entries.filter((e) => e.dateKey === k)
    const kcal = food.reduce((s, e) => s + e.kcal, 0)
    L.push(`\nFood ${k === x.todayKey ? 'today' : 'yesterday'}: ${food.length ? food.map((e) => `${e.name} (${e.kcal} kcal)`).join(', ') : 'nothing logged'}; total ${kcal} of about ${GUIDE_KCAL} kcal guide. Water ${x.water[k] ?? 0}/${WATER_GOAL} glasses.`)
  }
  // Skin
  const am = x.isDone(x.todayKey, 'skin-am')
  const pm = x.isDone(x.todayKey, 'skin-pm')
  const sunscreen = x.isDone(x.todayKey, 'skin-am:sunscreen')
  const concerns = CONCERNS.filter((c) => x.isDone(x.todayKey, concernItem(c.v))).map((c) => c.label)
  L.push(`\nSkin today: morning routine ${am ? 'done' : 'not yet'}, night ${pm ? 'done' : 'not yet'}, sunscreen ${sunscreen ? 'yes' : 'not yet'}. Skin check: ${concerns.join(', ') || 'none'}.`)
  const skinStreak = days.filter((k) => x.isDone(k, 'skin-am') && x.isDone(k, 'skin-pm')).length
  L.push(`Full skincare days in last 3: ${skinStreak}.`)
  // Fitness, sleep
  L.push(`\nWorkouts last 3 days: ${days.filter((k) => x.isDone(k, 'workout')).length}. Steps: ${days.map((k) => x.steps[k] ?? 0).join(', ')} (today first; goal ${x.stepGoal}).`)
  L.push(`Sleep last 3 days (minutes): ${days.map((k) => x.sleep[k] ?? 0).join(', ')}.`)
  // Habits
  const ticks = [...CHECK_ITEMS.map((c) => c.label as string).filter((_, i) => x.isDone(x.todayKey, CHECK_ITEMS[i].id))]
  const brushed = BRUSH_MEALS.filter((m) => x.isDone(x.todayKey, brushId(m))).length
  L.push(`\nHabits today: ${ticks.join(', ') || 'none ticked'}; brushed ${brushed}/3. Simbang Gabi tonight: ${x.isDone(x.todayKey, SIMBANG_GABI) ? 'done' : 'not ticked'}. Level: ${x.level}.`)
  const note = x.notes[x.todayKey] ?? x.notes[days[1]]
  if (note) {
    const ex = extrasOf(note)
    L.push(`Journal mood ${note.name || '-'}, energy ${ex.energy ?? '-'}/5${ex.highlight ? `, highlight: "${ex.highlight.slice(0, 80)}"` : ''}.`)
  }
  // Money
  const t = totals(x.money)
  const ms = monthSummary(x.money.txs, monthKey(now), x.money.accounts)
  const due = billStatus(x.money.bills, x.money.txs, now, x.money.accounts).filter((b) => !b.paid && !b.nextMonth && !b.bill.parents && b.bill.amount > 0)
  L.push(`\nMoney: have ${peso(t.have)}, owe ${peso(t.owe)}. Spent this month ${peso(ms.spent)} (${Object.entries(ms.byCat).map(([c, v]) => `${c} ${peso(v)}`).join(', ') || 'nothing logged'}). Unpaid dues this month: ${due.map((b) => `${b.bill.name.replace(' · to pay', '')} ${peso(b.bill.amount)}${b.bill.dueDay ? ` due day ${b.bill.dueDay}` : ''}`).join(', ') || 'none'}.`)
  const todaySpend = x.money.txs.filter((tx) => tx.kind === 'expense' && keyOf(new Date(tx.at)) === x.todayKey && !tx.covered)
  if (todaySpend.length) L.push(`Spent today: ${todaySpend.map((tx) => `${tx.note || tx.category} ${peso(tx.amount)}`).join(', ')}.`)
  return L.join('\n')
}
