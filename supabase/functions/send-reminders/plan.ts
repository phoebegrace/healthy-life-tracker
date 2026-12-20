// Which reminders are due right now for one person. Pure, so it can be tested anywhere.

export type Prefs = {
  water: { on: boolean; start: string; end: string; every: number }
  probiotics: { on: boolean; time: string }
  bath: { on: boolean; time: string }
  meals: { on: boolean; breakfast: string; lunch: string; dinner: string }
  /** Brush teeth this many minutes after the first save of breakfast, lunch or dinner. */
  toothbrush: { on: boolean; after: number }
}

export const DEFAULT_PREFS: Prefs = {
  water: { on: true, start: '09:00', end: '21:00', every: 120 },
  probiotics: { on: true, time: '08:00' },
  bath: { on: true, time: '21:00' },
  meals: { on: true, breakfast: '10:00', lunch: '13:30', dinner: '19:30' },
  toothbrush: { on: true, after: 20 },
}

export type DayData = {
  glasses: number
  checks: Record<string, boolean>
  /** Meals that already have at least one save today. */
  mealsLogged: Set<'breakfast' | 'lunch' | 'snacks' | 'dinner'>
  /** Minutes since midnight of the first save of each main meal today. */
  mealTimes?: Partial<Record<'breakfast' | 'lunch' | 'dinner', number>>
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
  return out
}
