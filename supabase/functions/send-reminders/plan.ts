// Which reminders are due right now for one person. Pure, so it can be tested anywhere.

export type Prefs = {
  water: { on: boolean; start: string; end: string; every: number }
  probiotics: { on: boolean; time: string }
  bath: { on: boolean; time: string }
  meals: { on: boolean; breakfast: string; lunch: string; dinner: string }
  /** Brush teeth this many minutes after the first save of breakfast, lunch or dinner. */
  toothbrush: { on: boolean; after: number }
  skinAm: { on: boolean; time: string }
  skinPm: { on: boolean; time: string }
  workout: { on: boolean; time: string }
  journal: { on: boolean; time: string }
  /** Work tasks due today that are still open. */
  work: { on: boolean; time: string }
}

export const DEFAULT_PREFS: Prefs = {
  water: { on: true, start: '09:00', end: '21:00', every: 120 },
  probiotics: { on: true, time: '08:00' },
  bath: { on: true, time: '21:00' },
  meals: { on: true, breakfast: '10:00', lunch: '13:30', dinner: '19:30' },
  toothbrush: { on: true, after: 20 },
  skinAm: { on: true, time: '07:30' },
  skinPm: { on: true, time: '21:30' },
  workout: { on: true, time: '17:00' },
  journal: { on: true, time: '22:00' },
  work: { on: true, time: '13:00' },
}

export type DayData = {
  glasses: number
  checks: Record<string, boolean>
  /** Meals that already have at least one save today. */
  mealsLogged: Set<'breakfast' | 'lunch' | 'snacks' | 'dinner'>
  /** Minutes since midnight of the first save of each main meal today. */
  mealTimes?: Partial<Record<'breakfast' | 'lunch' | 'dinner', number>>
  /** A journal note is saved for today. */
  journaled?: boolean
  /** Titles of work tasks due today and not done. */
  workDue?: string[]
}

export type Reminder = { id: string; title: string; body: string }

export const WATER_GOAL = 8
/** A reminder may go out up to this long after its time (covers a missed timer tick). */
const WINDOW = 45

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}
const half = (n: number) => `${Math.floor(n) || (n % 1 ? '' : '0')}${n % 1 ? '½' : ''}`

/** Local date key (YYYY-MM-DD) and minutes since midnight in a time zone. */
export function localNow(now: Date, tz: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return { dateKey: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

/** The app's meal for an hour of the day (same rule as the app). */
export function mealOfHour(h: number): 'breakfast' | 'lunch' | 'snacks' | 'dinner' {
  if (h >= 4 && h < 11) return 'breakfast'
  if (h >= 11 && h < 15) return 'lunch'
  if (h >= 15 && h < 18) return 'snacks'
  return 'dinner'
}

export function dueReminders(prefs: Prefs, minutes: number, day: DayData, alreadySent: Set<string>): Reminder[] {
  const out: Reminder[] = []
  const due = (at: number) => minutes >= at && minutes < at + WINDOW
  const add = (r: Reminder) => !alreadySent.has(r.id) && out.push(r)

  if (prefs.water.on && day.glasses < WATER_GOAL) {
    const every = Math.max(30, prefs.water.every)
    for (let at = mins(prefs.water.start); at <= mins(prefs.water.end); at += every) {
      if (due(at)) {
        add({ id: `water-${at}`, title: 'Water break', body: `${half(day.glasses)} of ${WATER_GOAL} glasses so far. Have a glass?` })
        break
      }
    }
  }
  if (prefs.probiotics.on && !day.checks.probiotics && due(mins(prefs.probiotics.time))) {
    add({ id: 'probiotics', title: 'Probiotics', body: 'Time for your probiotics. Tap to tick it off.' })
  }
  if (prefs.bath.on && !day.checks.bath && due(mins(prefs.bath.time))) {
    add({ id: 'bath', title: 'Bath time', body: 'A warm bath before bed helps you sleep.' })
  }
  if (prefs.meals.on) {
    for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
      if (!day.mealsLogged.has(meal) && due(mins(prefs.meals[meal]))) {
        const label = meal[0].toUpperCase() + meal.slice(1)
        add({ id: `meal-${meal}`, title: `${label}?`, body: `Nothing logged for ${meal} yet. Snap it or add it in a few taps.` })
      }
    }
  }
  const brush = prefs.toothbrush ?? DEFAULT_PREFS.toothbrush
  if (brush.on && day.mealTimes) {
    for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
      const ate = day.mealTimes[meal]
      if (ate != null && !day.checks[`brush-${meal}`] && due(ate + Math.max(5, brush.after))) {
        add({ id: `brush-${meal}`, title: 'Brush your teeth', body: `You had ${meal} a little while ago. Time to brush, then tick it off.` })
      }
    }
  }
  const timed = (key: 'skinAm' | 'skinPm' | 'workout' | 'journal' | 'work') => {
    const p = prefs[key] ?? DEFAULT_PREFS[key]
    return p.on && due(mins(p.time))
  }
  const anyStep = (slot: 'am' | 'pm') => !!day.checks[`skin-${slot}`] || Object.entries(day.checks).some(([k, v]) => v && k.startsWith(`skin-${slot}:`))
  if (timed('skinAm') && !anyStep('am')) add({ id: 'skin-am', title: 'Morning skincare', body: 'Cleanser, serum, moisturiser and sunscreen. Tick it off when done.' })
  if (timed('skinPm') && !anyStep('pm')) add({ id: 'skin-pm', title: 'Night skincare', body: 'Your night routine is waiting. Open Skin to see tonight’s steps.' })
  if (timed('workout') && !day.checks.workout) add({ id: 'workout', title: 'Move a little?', body: 'No workout ticked yet today. Even 10 minutes counts.' })
  if (timed('journal') && !day.journaled) add({ id: 'journal', title: 'How was your day?', body: 'Write a line in your journal before bed.' })
  if (timed('work') && day.workDue?.length) {
    const n = day.workDue.length
    add({ id: 'work', title: `${n} work task${n === 1 ? '' : 's'} due today`, body: day.workDue.slice(0, 3).join(' · ') + (n > 3 ? ` +${n - 3} more` : '') })
  }
  return out
}
