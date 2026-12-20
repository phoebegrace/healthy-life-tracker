import { SLEEP, keyOf, type Entry } from './store'

export type SleepSession = { id: string; start: number; end: number; mins: number; dateKey: string; nap: boolean }

/** A short sleep that starts in the daytime is a nap. */
export const isNap = (start: number, mins: number) => {
  const h = new Date(start).getHours()
  return mins < 240 && h >= 8 && h < 20
}

export const fmtMins = (m: number) => {
  const h = Math.floor(m / 60)
  const r = Math.round(m % 60)
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`
}

export const fmtClock = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

/** A sleep belongs to the day you woke up on. */
export function sessionEntry(start: number, end: number, nap?: boolean): Entry {
  const mins = Math.round((end - start) / 60000)
  return { id: `sleep-${start.toString(36)}`, dateKey: keyOf(new Date(end)), createdAt: start, name: (nap ?? isNap(start, mins)) ? 'Nap' : 'Sleep', note: JSON.stringify({ start, end }), foodId: SLEEP, portion: mins, kcal: 0, hasPhoto: false }
}

export function sessionsOf(entries: Entry[]): SleepSession[] {
  const out: SleepSession[] = []
  for (const e of entries) {
    if (e.foodId !== SLEEP) continue
    try {
      const { start, end } = JSON.parse(e.note) as { start: number; end: number }
      out.push({ id: e.id, start, end, mins: e.portion, dateKey: e.dateKey, nap: e.name === 'Nap' })
    } catch {
      /* skip a broken row */
    }
  }
  return out.sort((a, b) => a.start - b.start)
}

const KEY = 'lj-sleeping-since'
export const sleepingSince = (): number | null => {
  try {
    const v = Number(localStorage.getItem(KEY))
    return v > 0 ? v : null
  } catch {
    return null
  }
}
export const setSleepingSince = (t: number | null) => {
  try {
    if (t) localStorage.setItem(KEY, String(t))
    else localStorage.removeItem(KEY)
  } catch {
    /* private mode */
  }
}
