import { CalendarDays, Camera, Flame, ImagePlus, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, type ReactNode } from 'react'

import { GlassCounter } from '@/components/liquid-glass'
import { GUIDE_KCAL } from '@/lib/foods'
import { MEALS, fmt, groupByMeal, timeOf, type MealId } from '@/lib/meals'
import { CHECK_ITEMS, FITNESS_ITEMS, WATER_GOAL, dateOf, keyOf, type CheckItem, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'
import { DieCut } from './die-cut'
import { IOS, IOSButton, IconSquare, LargeTitle, Rings, Row, Section, haptic } from './ios'
import { WaterCard, glassesText } from './water-card'
import { ChecklistCard } from './checklist-card'
import { TiltCard } from './fx'

export function TodayView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onSelect,
  onOpenMeal,
  onOpen,
  onCamera,
  onGallery,
  onQuick,
  onOpenMonth,
  onSettings,
  water,
  onWater,
  checks,
  signedIn,
  skin,
}: {
  skin?: ReactNode
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onSelect: (key: string) => void
  onOpenMeal: (meal: MealId) => void
  onOpen: (entry: Entry) => void
  onCamera: () => void
  onGallery: () => void
  onQuick: () => void
  onOpenMonth: () => void
  onSettings: () => void
  water: Record<string, number>
  onWater: (delta: number) => void
  /** Signed out shows a Sign In row so the account is easy to find. */
  signedIn: boolean
  checks: { isDone: (dateKey: string, item: string) => boolean; streak: (dateKey: string, item: string) => number; toggle: (dateKey: string, item: string) => void }
}) {
  const sel = dateOf(selectedKey)
  const isToday = selectedKey === todayKey
  const byDay = useMemo(() => {
    const m: Record<string, Entry[]> = {}
    for (const e of entries) (m[e.dateKey] ??= []).push(e)
    return m
  }, [entries])
  const dayEntries = byDay[selectedKey] ?? []
  const meals = useMemo(() => groupByMeal(dayEntries), [dayEntries])
  const kcal = dayEntries.reduce((s, e) => s + e.kcal, 0)
  const glasses = water[selectedKey] ?? 0
  const latestTip = dayEntries.find((e) => e.ai?.recommendation)

  // Week, Sunday to Saturday, around the selected day.
  const week = Array.from({ length: 7 }, (_, i) => new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - sel.getDay() + i))

  return (
    <div className="space-y-7">
      <LargeTitle
        eyebrow={sel.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
        title={isToday ? 'Today' : sel.toLocaleDateString('en-US', { weekday: 'long' })}
        trailing={
          <>
            <motion.button whileTap={{ scale: 0.9 }} onClick={onOpenMonth} className="ios-icon-btn" aria-label="Open month calendar">
              <CalendarDays className="size-[20px]" />
            </motion.button>
            <motion.button whileTap={{ scale: 0.9 }} onClick={onSettings} className="ios-avatar" aria-label="Settings">
              P
            </motion.button>
          </>
        }
      />

      {/* Week strip, like the Fitness and Calendar apps */}
      <div className="grid grid-cols-7 px-1">
        {week.map((d) => {
          const k = keyOf(d)
          const active = k === selectedKey
          const today = k === todayKey
          const has = (byDay[k] ?? []).length > 0 || (water[k] ?? 0) > 0
          return (
            <button
              key={k}
              onClick={() => {
                haptic(5)
                onSelect(k)
              }}
              className="flex flex-col items-center gap-1.5"
              aria-label={d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              aria-pressed={active}
            >
              <span className="text-[11px] font-semibold text-[var(--label-2)]">{d.toLocaleDateString('en-US', { weekday: 'narrow' })}</span>
              <span className="relative grid size-9 place-items-center">
                {active && <motion.span layoutId="day-dot" className="absolute inset-0 rounded-full" style={{ background: today ? IOS.red : 'var(--label)' }} transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
                <span className={cn('relative text-[17px] tabular-nums', active ? 'font-semibold text-white' : today ? 'font-semibold text-[#ff3b30]' : 'font-normal')}>{d.getDate()}</span>
              </span>
              <span className={cn('size-1 rounded-full', has ? 'bg-[var(--label-3)]' : 'bg-transparent')} />
            </button>
          )
        })}
      </div>

      <div className="space-y-7 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6 lg:gap-y-7 lg:space-y-0">
        {/* Rings summary */}
        <Section title="Summary">
          <div className="flex items-center gap-5 p-4">
            <Rings
              rings={[
                { value: kcal / GUIDE_KCAL, color: IOS.pink, label: 'Calories' },
                { value: glasses / WATER_GOAL, color: IOS.blue, label: 'Water' },
              ]}
            />
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <p className="text-[15px] font-semibold">Calories</p>
                <p className="flex items-baseline gap-1 text-[#ff2d55]">
                  <GlassCounter value={Math.round(kcal)} className="text-[26px] leading-none font-bold tracking-[-0.02em]" />
                  <span className="text-[15px] font-semibold">/{fmt(GUIDE_KCAL)} KCAL</span>
                </p>
              </div>
              <div>
                <p className="text-[15px] font-semibold">Water</p>
                <p className="flex items-baseline gap-1 text-[#007aff]">
                  <span className="text-[26px] leading-none font-bold tracking-[-0.02em] tabular-nums">{glassesText(glasses)}</span>
                  <span className="text-[15px] font-semibold">/{WATER_GOAL} GLASSES</span>
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* Add food */}
        {!signedIn && (
          <Section footer="Save on your phone, see it on your computer.">
            <Row
              onClick={onSettings}
              leading={<IconSquare icon={RefreshCw} color="#007aff" />}
              title="Sign In"
              subtitle="Sync across your devices"
              chevron
            />
          </Section>
        )}

        <Section title="Add Food" footer="Photos are cut out into stickers on your phone. Claude names the food once you’re signed in.">
          <div className="p-4">
            <IOSButton icon={<Camera className="size-[19px]" />} onClick={onCamera} className="w-full">
              Snap Food
            </IOSButton>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <IOSButton variant="tinted" icon={<ImagePlus className="size-[18px]" />} onClick={onGallery}>
                Photos
              </IOSButton>
              <IOSButton variant="tinted" icon={<Plus className="size-[18px]" />} onClick={onQuick}>
                Quick Add
              </IOSButton>
            </div>
          </div>
        </Section>

        {/* Water */}
        <Section title="Water">
          <WaterCard glasses={glasses} onChange={onWater} />
        </Section>

        <Section title="Checklist">
          <ChecklistCard
            items={[...(CHECK_ITEMS as unknown as CheckItem[]), ...FITNESS_ITEMS]}
            isDone={(item) => checks.isDone(selectedKey, item)}
            streak={(item) => checks.streak(selectedKey, item)}
            onToggle={(item) => checks.toggle(selectedKey, item)}
            teeth
          />
        </Section>

        {skin && <Section title="Skincare">{skin}</Section>}

        {/* Meals list */}
        <Section title="Meals" action={<button onClick={onQuick} className="text-[17px] text-[#007aff]">Add</button>}>
          {MEALS.map((m) => {
            const items = meals[m.id]
            const total = items.reduce((s, e) => s + e.kcal, 0)
            return (
              <Row
                key={m.id}
                onClick={() => onOpenMeal(m.id)}
                leading={<IconSquare icon={m.icon} color={m.color} />}
                title={m.label}
                subtitle={items.length ? `${items.length} ${items.length === 1 ? 'save' : 'saves'} · ${timeOf(items[items.length - 1].createdAt)}` : m.hint}
                trailing={
                  items.length ? (
                    <span className="flex items-center gap-2">
                      <span className="flex -space-x-3">
                        {items.slice(-3).map((e) => (
                          <DieCut key={e.id} src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} size="xs" className="w-8" />
                        ))}
                      </span>
                      <span className="tabular-nums">{fmt(total)}</span>
                    </span>
                  ) : (
                    '—'
                  )
                }
                chevron
              />
            )
          })}
        </Section>

        {/* Highlights: Claude's latest tip */}
        {latestTip?.ai && (
          <Section title="Highlights">
            <button onClick={() => onOpen(latestTip)} className="block w-full p-4 text-left">
              <p className="flex items-center gap-1.5 text-[15px] font-semibold text-[#af52de]">
                <Sparkles className="size-4" /> Claude
              </p>
              <p className="mt-1.5 text-[17px] leading-snug">{latestTip.ai.recommendation}</p>
              <p className="mt-2 text-[14px] text-[var(--label-2)]">About {latestTip.name} · {timeOf(latestTip.createdAt)}</p>
            </button>
          </Section>
        )}

        {/* Latest saves, photo first */}
        {dayEntries.length > 0 && (
          <section className="lg:col-span-2" data-reveal>
            <div className="mb-1.5 flex items-end justify-between px-4">
              <h2 className="text-[20px] font-bold tracking-[-0.01em]">{isToday ? 'Today’s Plates' : 'Plates'}</h2>
              <span className="flex items-center gap-1 text-[15px] text-[var(--label-2)]">
                <Flame className="size-4 text-[#ff2d55]" /> {fmt(kcal)} kcal
              </span>
            </div>
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none]">
              {[...dayEntries].sort((a, b) => b.createdAt - a.createdAt).map((e, i) => (
                <TiltCard key={e.id} className="w-[150px] shrink-0 snap-start">
                <motion.button
                  data-entry={e.id}
                  onClick={() => onOpen(e)}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 22, delay: i * 0.04 }}
                  whileTap={{ scale: 0.95 }}
                  className="ios-card w-full p-3 text-left"
                >
                  <DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} tilt={i % 2 ? 2 : -2} alt={e.name} className="shadow-[0_6px_16px_rgba(0,0,0,.12)]" />
                  <span className="mt-2 block truncate text-[15px] font-semibold">{e.name}</span>
                  <span className="block text-[13px] text-[var(--label-2)]">
                    {timeOf(e.createdAt)} · {fmt(e.kcal)} kcal
                  </span>
                </motion.button>
                </TiltCard>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
