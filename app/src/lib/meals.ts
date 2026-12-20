import { Cookie, Moon, Sun, Sunrise, type LucideIcon } from 'lucide-react'

import type { Entry } from './store'

export type MealId = 'breakfast' | 'lunch' | 'snacks' | 'dinner'

export const MEALS: { id: MealId; label: string; icon: LucideIcon; tint: string; ink: string; color: string; hint: string }[] = [
  { id: 'breakfast', label: 'Breakfast', icon: Sunrise, tint: 'var(--peach-light)', ink: 'var(--peach-deep)', color: '#ff9500', hint: 'Before 11 AM' },
  { id: 'lunch', label: 'Lunch', icon: Sun, tint: 'var(--blue-light)', ink: 'var(--blue-deep)', color: '#007aff', hint: '11 AM – 3 PM' },
  { id: 'snacks', label: 'Snacks', icon: Cookie, tint: 'var(--pink-light)', ink: 'var(--pink-deep)', color: '#ff2d55', hint: '3 PM – 6 PM' },
  { id: 'dinner', label: 'Dinner', icon: Moon, tint: 'var(--purple-light)', ink: 'var(--purple-deep)', color: '#af52de', hint: 'After 6 PM' },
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

/** The clock time a save is filed at when it is added to a meal other than the current one. */
export const MEAL_TIME: Record<MealId, [number, number]> = { breakfast: [8, 0], lunch: [12, 30], snacks: [16, 0], dinner: [19, 0] }
