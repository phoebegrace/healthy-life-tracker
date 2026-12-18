import type { Entry } from './store'

export type MealId = 'breakfast' | 'lunch' | 'snacks' | 'dinner'

export const MEALS: { id: MealId; label: string; emoji: string; tint: string; ink: string; hint: string }[] = [
  { id: 'breakfast', label: 'Breakfast', emoji: '🌤️', tint: 'var(--peach-light)', ink: '#9a4a12', hint: 'Before 11 AM' },
  { id: 'lunch', label: 'Lunch', emoji: '☀️', tint: 'var(--blue-light)', ink: 'var(--blue-deep)', hint: '11 AM – 3 PM' },
  { id: 'snacks', label: 'Snacks', emoji: '🍓', tint: 'var(--pink-light)', ink: 'var(--pink-deep)', hint: '3 PM – 6 PM' },
  { id: 'dinner', label: 'Dinner', emoji: '🌙', tint: 'var(--purple-light)', ink: 'var(--purple-deep)', hint: 'After 6 PM' },
]

/** Which meal a save belongs to, from the hour it was saved. */
export function mealOf(ms: number): MealId {
  const h = new Date(ms).getHours()
  if (h >= 4 && h < 11) return 'breakfast'
  if (h >= 11 && h < 15) return 'lunch'
  if (h >= 15 && h < 18) return 'snacks'
  return 'dinner'
}

export function groupByMeal(entries: Entry[]) {
  const out: Record<MealId, Entry[]> = { breakfast: [], lunch: [], snacks: [], dinner: [] }
  for (const e of [...entries].sort((a, b) => a.createdAt - b.createdAt)) out[mealOf(e.createdAt)].push(e)
  return out
}

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
export const timeOf = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
