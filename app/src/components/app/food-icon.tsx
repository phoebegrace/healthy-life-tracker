import {
  Apple,
  Banana,
  Bean,
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Drumstick,
  Egg,
  Fish,
  Leaf,
  Milk,
  Nut,
  Popcorn,
  Salad,
  Sandwich,
  Soup,
  UtensilsCrossed,
  Wheat,
  type LucideIcon,
} from 'lucide-react'

import { cn } from '@/lib/utils'

type Look = { icon: LucideIcon; tint: string; ink: string }

const PINK = { tint: 'var(--pink-light)', ink: 'var(--pink-deep)' }
const BLUE = { tint: 'var(--blue-light)', ink: 'var(--blue-deep)' }
const PURPLE = { tint: 'var(--purple-light)', ink: 'var(--purple-deep)' }
const PEACH = { tint: 'var(--peach-light)', ink: 'var(--peach-deep)' }
const MINT = { tint: 'var(--mint-light)', ink: 'var(--mint-deep)' }

const LOOKS: Record<string, Look> = {
  rice: { icon: Wheat, ...PEACH },
  egg: { icon: Egg, ...PEACH },
  chicken: { icon: Drumstick, ...PEACH },
  tinola: { icon: Soup, ...MINT },
  sinigang: { icon: Fish, ...BLUE },
  adobo: { icon: Drumstick, ...PURPLE },
  tuna: { icon: Fish, ...BLUE },
  tofu: { icon: Bean, ...MINT },
  oatmeal: { icon: Wheat, ...PEACH },
  banana: { icon: Banana, ...PEACH },
  yogurt: { icon: Milk, ...BLUE },
  pandesal: { icon: Croissant, ...PEACH },
  salad: { icon: Salad, ...MINT },
  gulay: { icon: Leaf, ...MINT },
  pancit: { icon: Soup, ...PEACH },
  sandwich: { icon: Sandwich, ...PEACH },
  nuts: { icon: Nut, ...PEACH },
  apple: { icon: Apple, ...PINK },
  milktea: { icon: CupSoda, ...PURPLE },
  coffee: { icon: Coffee, ...PEACH },
  soda: { icon: CupSoda, ...PINK },
  noodles: { icon: Soup, ...PINK },
  chips: { icon: Popcorn, ...PINK },
  cookie: { icon: Cookie, ...PINK },
  custom: { icon: UtensilsCrossed, ...PURPLE },
}

export const lookOf = (foodId: string): Look => LOOKS[foodId] ?? LOOKS.custom

/** A food's line icon on its soft colour tile. Fills its parent. */
export function FoodIcon({ foodId, className, iconClassName }: { foodId: string; className?: string; iconClassName?: string }) {
  const { icon: Icon, tint, ink } = lookOf(foodId)
  return (
    <span className={cn('grid place-items-center', className)} style={{ background: tint, color: ink }}>
      <Icon className={cn('size-[38%]', iconClassName)} strokeWidth={1.6} />
    </span>
  )
}
