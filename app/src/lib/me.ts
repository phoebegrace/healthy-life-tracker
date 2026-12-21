import { keyOf, type Entry } from './store'

/** Your basic details, kept as one meta entry. Weight is also logged by day so it can show a trend. */
export const ME_PROFILE = 'me-profile'
export const WEIGHT = 'weight'

/** A fixed shift, plus optional flexible hours you can do any time of day. */
export type Work = { days: number[]; start: string; end: string; flex?: number; note?: string }
export type Me = { name?: string; birthday?: string; height?: number; goal?: string; work?: Work }

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function ageOf(birthday?: string, now = new Date()): number | null {
  if (!birthday) return null
  const b = new Date(`${birthday}T00:00:00`)
  if (!Number.isFinite(b.getTime())) return null
  let a = now.getFullYear() - b.getFullYear()
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a--
  return a >= 0 && a < 130 ? a : null
}

export function bmiOf(heightCm?: number, kg?: number): number | null {
  if (!heightCm || !kg) return null
  const m = heightCm / 100
  return Math.round((kg / (m * m)) * 10) / 10
}

/** WHO adult ranges. */
export function bmiRange(bmi: number): { label: string; color: string } {
  if (bmi < 18.5) return { label: 'Underweight', color: '#5ac8fa' }
  if (bmi < 25) return { label: 'Healthy range', color: '#34c759' }
  if (bmi < 30) return { label: 'Overweight', color: '#ff9500' }
  return { label: 'Obese range', color: '#ff3b30' }
}

/** Healthy weight band (BMI 18.5–24.9) for a height. */
export const healthyBand = (heightCm: number) => {
  const m2 = (heightCm / 100) ** 2
  return [Math.round(18.5 * m2 * 10) / 10, Math.round(24.9 * m2 * 10) / 10] as const
}

const fmt12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const ap = h < 12 ? 'AM' : 'PM'
  const hr = h % 12 || 12
  return m ? `${hr}:${String(m).padStart(2, '0')} ${ap}` : `${hr} ${ap}`
}
export const workHours = (w: Work) => `${fmt12(w.start)}–${fmt12(w.end)}${w.flex ? ` + ${w.flex}h flexible` : ''}`

/** "Mon–Fri" style summary of work days. */
export function workDaysLabel(days: number[]): string {
  const d = [...days].sort((a, b) => a - b)
  if (!d.length) return 'No set days'
  if (d.length === 7) return 'Every day'
  const runs: number[][] = []
  for (const x of d) {
    const last = runs[runs.length - 1]
    if (last && x === last[last.length - 1] + 1) last.push(x)
    else runs.push([x])
  }
  return runs.map((r) => (r.length > 2 ? `${WEEKDAY_SHORT[r[0]]}–${WEEKDAY_SHORT[r[r.length - 1]]}` : r.map((x) => WEEKDAY_SHORT[x]).join(', '))).join(', ')
}

export const isWorkDay = (w: Work | undefined, d = new Date()) => !!w && w.days.includes(d.getDay())

export const weightEntry = (kg: number, when = new Date()): Entry => {
  const k = keyOf(when)
  return { id: `weight-${k}`, dateKey: k, createdAt: when.getTime(), name: 'Weight', note: '', foodId: WEIGHT, portion: kg, kcal: 0, hasPhoto: false }
}

/** One line for the AI, with only what's filled in. */
export function meSummary(me: Me | null, kg: number | null): string {
  if (!me && !kg) return ''
  const bits: string[] = []
  const age = ageOf(me?.birthday)
  if (age != null) bits.push(`${age} years old`)
  if (me?.height) bits.push(`${me.height} cm`)
  if (kg) bits.push(`${kg} kg`)
  const bmi = bmiOf(me?.height, kg ?? undefined)
  if (bmi) bits.push(`BMI ${bmi} (${bmiRange(bmi).label.toLowerCase()})`)
  if (me?.goal) bits.push(`goal: ${me.goal}`)
  if (me?.work) bits.push(`works ${workDaysLabel(me.work.days)} ${workHours(me.work)}${me.work.note ? ` (${me.work.note})` : ''}`)
  return bits.join(', ')
}
