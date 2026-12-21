import { Camera, Cloud, ImagePlus, KeyRound, Loader2, Minus, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import type { FoodReading } from '@/lib/ai'
import { FOODS, QUICK, foodById } from '@/lib/foods'
import { MEALS, MEAL_TIME, mealOf, timeOf, type MealId } from '@/lib/meals'
import { dateOf, type Entry, type SyncState } from '@/lib/store'
import { DEFAULT_REMINDERS, type PushState, type ReminderPrefs } from '@/lib/reminders'
import { DieCut } from './die-cut'
import { FoodIcon } from './food-icon'
import { IOSButton } from './ios'
import { SkeletonReveal } from './fx'

const fmt = (n: number) => Math.round(n).toLocaleString('en-US')

/** What the person chose in the sheet. `foodTouched` means they picked a food themselves. */
export type Draft = { name: string; note: string; foodId: string; portion: number; foodTouched: boolean; meal: MealId; kcal: number | null }

export type AiState =
  | { status: 'off' }
  | { status: 'nokey' }
  | { status: 'reading' }
  | { status: 'done'; reading: FoodReading }
  | { status: 'error'; message: string }

export type PhotoState = {
  url: string
  /** The cut-out sticker once ready; null when cutting failed, undefined while cutting. */
  sticker?: string | null
  progress?: number
}

export function AddSheet({
  open,
  onOpenChange,
  dayLabel,
  meal: startMeal,
  photo,
  ai,
  onPickPhoto,
  onKeep,
  onOpenSettings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  dayLabel: string
  /** The meal the save goes into; the person can change it. */
  meal: MealId
  photo: PhotoState | null
  ai: AiState
  onPickPhoto: (source: 'camera' | 'gallery') => void
  onKeep: (draft: Draft) => Promise<void>
  onOpenSettings: () => void
}) {
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [foodId, setFoodId] = useState('custom')
  const [foodTouched, setFoodTouched] = useState(false)
  const [portion, setPortion] = useState(1)
  const [meal, setMeal] = useState<MealId>(startMeal)
  const [kcalText, setKcalText] = useState('')
  const [resetKey, setResetKey] = useState(0)

  const reading = ai.status === 'done' && ai.reading.is_food ? ai.reading : null
  // AI closest food fills the picker until the person picks one themselves.
  useEffect(() => {
    if (reading && !foodTouched && FOODS.some((f) => f.id === reading.closest_food_id)) setFoodId(reading.closest_food_id)
  }, [reading, foodTouched])

  useEffect(() => {
    if (open) {
      setResetKey((k) => k + 1)
      setMeal(startMeal)
    } else {
      setKcalText('')
      setName('')
      setNote('')
      setPortion(1)
      setFoodId('custom')
      setFoodTouched(false)
    }
  }, [open])

  const base = reading && !foodTouched ? reading.total_kcal : foodById(foodId).kcal
  const manualKcal = kcalText.trim() && Number(kcalText) >= 0 ? Math.round(Number(kcalText)) : null
  const kcal = manualKcal ?? base * portion
  const keep = (overrideFood?: string) =>
    onKeep(
      overrideFood
        ? { name: '', note: '', foodId: overrideFood, portion: 1, foodTouched: true, meal, kcal: null }
        : { name, note, foodId, portion, foodTouched, meal, kcal: manualKcal },
    )

  const cutting = photo && photo.sticker === undefined
  const shownSrc = photo ? (photo.sticker ?? photo.url) : null
  const isSticker = !!photo?.sticker

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      snapPoints={[0.9]}
      className="ios-sheet lg:max-w-[540px]"
      title={photo ? 'New save' : 'Add food'}
      description={`For ${dayLabel}. Snap or type it, keep, done. Everything else is optional.`}
    >
      <div className="space-y-5 pb-10">
        <MealPicker value={meal} onChange={setMeal} />

        {photo && (
          <div className="relative mx-auto grid h-60 w-60 place-items-center">
            <AnimatePresence mode="popLayout">
              <motion.div
                key={isSticker ? 'sticker' : 'photo'}
                initial={isSticker ? { opacity: 0, scale: 0.6, rotate: -8, y: 10 } : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1, rotate: isSticker ? -3 : -1.5, y: 0 }}
                exit={{ opacity: 0, scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                className="w-full"
                data-fly="source"
              >
                <DieCut src={shownSrc ?? undefined} sticker={isSticker} foodId={foodId} size="lg" alt="Your food" className="shadow-[0_18px_40px_rgba(0,0,0,.14)]" />
              </motion.div>
            </AnimatePresence>
            {cutting && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="cut-scan absolute inset-[10px] rounded-[26%]" />
                <span className="relative flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[12.5px] font-semibold shadow-sm backdrop-blur">
                  <Loader2 className="size-3.5 animate-spin" />
                  {photo.progress && photo.progress < 100 ? `Getting cutter ready ${photo.progress}%` : 'Cutting out'}
                </span>
              </div>
            )}
            {(name || reading?.name) && !cutting && (
              <motion.span
                initial={{ opacity: 0, y: 6, rotate: 0 }}
                animate={{ opacity: 1, y: 0, rotate: 2 }}
                className="label-tag absolute -bottom-2 left-1/2 -translate-x-1/2"
              >
                {name || reading?.name}
              </motion.span>
            )}
          </div>
        )}

        {photo && <AiCard ai={ai} onOpenSettings={onOpenSettings} />}

        <div className="grid grid-cols-2 gap-2.5">
          <button className="pill-btn" onClick={() => onPickPhoto('camera')}>
            <Camera className="size-4" /> {photo ? 'Retake' : 'Take photo'}
          </button>
          <button className="pill-btn" onClick={() => onPickPhoto('gallery')}>
            <ImagePlus className="size-4" /> {photo ? 'Pick another' : 'From photos'}
          </button>
        </div>

        <label className="block">
          <span className="field-label">Name <em>· optional{reading ? ', AI suggests one' : ''}</em></span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={reading?.name || 'e.g. Tinola, or leave blank'} autoComplete="off" />
        </label>
        <label className="block">
          <span className="field-label">Note <em>· how it felt, who you were with</em></span>
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note…" autoComplete="off" />
        </label>

        <div className="grid grid-cols-[1fr_auto] gap-3">
          <label className="block min-w-0">
            <span className="field-label">Closest food <em>· for rough kcal</em></span>
            <select
              className="field"
              value={foodId}
              onChange={(e) => {
                setFoodId(e.target.value)
                setFoodTouched(true)
              }}
            >
              {FOODS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · ~{f.kcal} kcal
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="field-label">Portion</span>
            <div className="flex h-[50px] items-center rounded-2xl bg-[var(--card)]">
              <button className="grid size-11 place-items-center" aria-label="Less" onClick={() => setPortion((p) => Math.max(0.25, p - 0.25))}>
                <Minus className="size-4" />
              </button>
              <span className="w-10 text-center font-semibold tabular-nums">×{portion}</span>
              <button className="grid size-11 place-items-center" aria-label="More" onClick={() => setPortion((p) => Math.min(5, p + 0.25))}>
                <Plus className="size-4" />
              </button>
            </div>
          </div>
        </div>

        <label className="block">
          <span className="field-label">Calories <em>· optional, if you know them</em></span>
          <input
            className="field"
            type="number"
            inputMode="numeric"
            min={0}
            max={5000}
            value={kcalText}
            onChange={(e) => setKcalText(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
            placeholder={`~${fmt(base * portion)} (estimate)`}
            autoComplete="off"
          />
        </label>

        <p className="text-center text-[15px] font-semibold">
          {manualKcal != null ? 'Calories' : 'Rough calories'}:{' '}
          <span className="font-normal text-[var(--muted)]">
            {manualKcal != null ? '' : '~'}
            {fmt(kcal)} kcal{manualKcal != null ? ' · yours' : reading && !foodTouched ? ' · AI estimate' : ''}
          </span>
        </p>

        <IOSButton action={() => keep()} doneLabel="Kept" className="w-full">
          {cutting ? 'Keep (finishing cut-out)' : `Add to ${MEALS.find((m) => m.id === meal)!.label}`}
        </IOSButton>

        {!photo && (
          <div>
            <p className="field-label">Quick saves</p>
            <div className="flex flex-wrap gap-2">
              {QUICK.map((id) => {
                const f = foodById(id)
                return (
                  <motion.button key={id} whileTap={{ scale: 0.9 }} className="chip" onClick={() => void keep(id)}>
                    <FoodIcon foodId={id} className="size-6 rounded-full" iconClassName="size-3.5" />
                    {f.name.split(',')[0]}
                  </motion.button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  )
}

/** Breakfast / Lunch / Snacks / Dinner chooser. */
function MealPicker({ value, onChange }: { value: MealId; onChange: (m: MealId) => void }) {
  return (
    <div>
      <span className="field-label">Meal</span>
      <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Meal">
        {MEALS.map((m) => {
          const on = value === m.id
          const Icon = m.icon
          return (
            <motion.button
              key={m.id}
              role="radio"
              aria-checked={on}
              whileTap={{ scale: 0.94 }}
              onClick={() => onChange(m.id)}
              className="flex flex-col items-center gap-1 rounded-[12px] py-2 text-[12.5px] font-semibold transition-colors"
              style={on ? { background: m.color, color: '#fff' } : { background: 'var(--card)', color: 'var(--label-2)' }}
            >
              <Icon className="size-[18px]" style={on ? undefined : { color: m.color }} />
              {m.label}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

function PortionStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <span className="field-label">Portion</span>
      <div className="flex h-[50px] items-center rounded-2xl bg-[var(--card)]">
        <button className="grid size-11 place-items-center" aria-label="Less" onClick={() => onChange(Math.max(0.25, value - 0.25))}>
          <Minus className="size-4" />
        </button>
        <span className="w-10 text-center font-semibold tabular-nums">×{value}</span>
        <button className="grid size-11 place-items-center" aria-label="More" onClick={() => onChange(Math.min(5, value + 0.25))}>
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  )
}

/** AI reading of the photo: name, cuisine, tags, calories and a recommendation. */
function AiCard({ ai, onOpenSettings }: { ai: AiState; onOpenSettings: () => void }) {
  if (ai.status === 'off') return null
  return (
    <motion.div layout className="rounded-[22px] bg-[var(--card)] p-4">
      <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]">
        <Sparkles className="size-3.5 text-[var(--accent)]" /> AI
      </p>
      {ai.status === 'nokey' && (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-[14px] text-[var(--muted)]">Sign in and AI names your food and gives a tip.</p>
          <button onClick={onOpenSettings} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold">
            Sign In
          </button>
        </div>
      )}
      {ai.status === 'error' && <p className="mt-2 text-[14px] text-[var(--muted)]">{ai.message}</p>}
      {ai.status === 'done' && !ai.reading.is_food && <p className="mt-2 text-[14px] text-[var(--muted)]">This doesn’t look like food. You can still keep it.</p>}
      {(ai.status === 'reading' || (ai.status === 'done' && ai.reading.is_food)) && (
        <div className="mt-2" aria-live="polite">
          <SkeletonReveal
            loading={ai.status === 'reading'}
            skeleton={
              <div className="space-y-2">
                <p className="flex items-center gap-2 text-[14px] font-medium">
                  <Loader2 className="size-4 animate-spin" /> Reading your plate…
                </p>
                <div className="shimmer h-3 w-3/4 rounded-full" />
                <div className="shimmer h-3 w-1/2 rounded-full" />
              </div>
            }
          >
            {ai.status === 'done' && (
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-[17px] leading-tight font-bold tracking-[-0.01em]">{ai.reading.name}</p>
                  <p className="shrink-0 text-[15px] font-bold tabular-nums">~{fmt(ai.reading.total_kcal)} kcal</p>
                </div>
                <p className="mt-1 text-[13px] text-[var(--muted)]">{[ai.reading.cuisine, ...ai.reading.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')}</p>
                {ai.reading.dishes.length > 1 && (
                  <ul className="mt-2 space-y-0.5 text-[13px]">
                    {ai.reading.dishes.map((d, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span className="truncate">{d.name}</span>
                        <span className="text-[var(--muted)] tabular-nums">~{fmt(d.kcal)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 rounded-2xl bg-white p-3 text-[14px] leading-snug">{ai.reading.recommendation}</p>
              </div>
            )}
          </SkeletonReveal>
        </div>
      )}
    </motion.div>
  )
}

export function DetailSheet({
  entry,
  photoUrl,
  onClose,
  onDelete,
  onSave,
}: {
  entry: Entry | null
  photoUrl?: string
  onClose: () => void
  onDelete: (entry: Entry) => void
  onSave: (entry: Entry, patch: Partial<Entry>) => void
}) {
  // Keep the last entry while the sheet animates closed.
  const last = useRef<Entry | null>(null)
  if (entry) last.current = entry
  const e = entry ?? last.current
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [meal, setMeal] = useState<MealId>('breakfast')
  const [portion, setPortion] = useState(1)
  const [kcalText, setKcalText] = useState('')
  const perPortion = useRef(0)
  useEffect(() => {
    setEditing(false)
  }, [entry?.id, !!entry])
  const startEdit = () => {
    if (!e) return
    setName(e.name)
    setNote(e.note)
    setMeal(mealOf(e.createdAt))
    setPortion(e.portion)
    setKcalText(String(e.kcal))
    perPortion.current = e.portion > 0 ? e.kcal / e.portion : e.kcal
    setEditing(true)
  }
  // Changing the portion scales the calories along with it.
  const changePortion = (p: number) => {
    if (kcalText) setKcalText(String(Math.round(perPortion.current * p)))
    setPortion(p)
  }
  const save = () => {
    if (!e) return
    const patch: Partial<Entry> = { name: name.trim() || e.name, note: note.trim(), portion, kcal: Math.max(0, Math.round(Number(kcalText) || 0)) }
    if (meal !== mealOf(e.createdAt)) {
      const d = dateOf(e.dateKey)
      const [h, m] = MEAL_TIME[meal]
      d.setHours(h, m, new Date(e.createdAt).getSeconds())
      patch.createdAt = d.getTime()
    }
    onSave(e, patch)
    setEditing(false)
  }
  const when = useMemo(
    () => (e ? `${dateOf(e.dateKey).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · ${timeOf(e.createdAt)}` : ''),
    [e],
  )
  return (
    <BottomSheet open={!!entry} onOpenChange={(o) => !o && onClose()} snapPoints={['auto']} className="ios-sheet lg:max-w-[540px]" title={e?.name ?? 'Save'} description={when}>
      {e && editing && (
        <div className="space-y-5 pb-10">
          <MealPicker value={meal} onChange={setMeal} />
          <label className="block">
            <span className="field-label">Name</span>
            <input className="field" value={name} onChange={(ev) => setName(ev.target.value)} autoComplete="off" />
          </label>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <label className="block min-w-0">
              <span className="field-label">Calories</span>
              <input
                className="field"
                type="number"
                inputMode="numeric"
                value={kcalText}
                onChange={(ev) => {
                  const v = ev.target.value.replace(/[^\d]/g, '').slice(0, 4)
                  setKcalText(v)
                  perPortion.current = portion > 0 ? Number(v) / portion : Number(v)
                }}
                autoComplete="off"
              />
            </label>
            <PortionStepper value={portion} onChange={changePortion} />
          </div>
          <label className="block">
            <span className="field-label">Note</span>
            <input className="field" value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="Optional note…" autoComplete="off" />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <IOSButton variant="tinted" className="w-full" onClick={() => setEditing(false)}>
              Cancel
            </IOSButton>
            <IOSButton className="w-full" onClick={save}>
              Save
            </IOSButton>
          </div>
        </div>
      )}
      {e && !editing && (
        <div className="space-y-4 pb-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.85, rotate: 4 }}
            animate={{ opacity: 1, scale: 1, rotate: 1.5 }}
            transition={{ type: 'spring', stiffness: 280, damping: 18 }}
            className="mx-auto w-56"
          >
            <DieCut src={photoUrl} sticker={e.sticker} foodId={e.foodId} size="lg" alt={e.name} className="shadow-[0_18px_40px_rgba(0,0,0,.14)]" />
          </motion.div>
          <dl className="grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-2xl bg-[var(--card)] p-3">
              <dt className="text-[12px] font-semibold text-[var(--muted)]">Rough kcal</dt>
              <dd className="text-xl font-bold tabular-nums">~{fmt(e.kcal)}</dd>
            </div>
            <div className="rounded-2xl bg-[var(--card)] p-3">
              <dt className="text-[12px] font-semibold text-[var(--muted)]">Portion</dt>
              <dd className="text-xl font-bold tabular-nums">×{e.portion}</dd>
            </div>
          </dl>
          {e.ai && (
            <div className="rounded-[22px] bg-[var(--card)] p-4">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]">
                <Sparkles className="size-3.5 text-[var(--accent)]" /> AI
              </p>
              <p className="mt-1 text-[13px] text-[var(--muted)]">{[e.ai.cuisine, ...e.ai.tags.map((t) => `#${t}`)].filter(Boolean).join(' · ')}</p>
              <p className="mt-2 text-[14px] leading-snug">{e.ai.recommendation}</p>
            </div>
          )}
          {e.note && <p className="rounded-2xl bg-[var(--card)] p-4 text-[15px]">{e.note}</p>}
          <IOSButton variant="tinted" icon={<Pencil className="size-[17px]" />} className="w-full" onClick={startEdit}>
            Edit
          </IOSButton>
          <button className="pill-btn w-full !text-[#c2255c]" onClick={() => onDelete(e)}>
            <Trash2 className="size-4" /> Remove this save
          </button>
        </div>
      )}
    </BottomSheet>
  )
}

export function MealSheet({
  meal,
  items,
  photos,
  dayLabel,
  onClose,
  onOpen,
  onAdd,
}: {
  meal: MealId | null
  items: Entry[]
  photos: Record<string, string>
  dayLabel: string
  onClose: () => void
  onOpen: (entry: Entry) => void
  onAdd: (meal: MealId) => void
}) {
  const lastMeal = useRef<MealId | null>(null)
  if (meal) lastMeal.current = meal
  const m = MEALS.find((x) => x.id === (meal ?? lastMeal.current)) ?? MEALS[0]
  const total = items.reduce((s, e) => s + e.kcal, 0)
  return (
    <BottomSheet
      open={!!meal}
      onOpenChange={(o) => !o && onClose()}
      snapPoints={['auto']}
      className="ios-sheet lg:max-w-[540px]"
      title={m.label}
      description={`${dayLabel} · ${items.length} ${items.length === 1 ? 'save' : 'saves'} · ~${fmt(total)} kcal`}
    >
      <div className="pb-8">
        {items.length === 0 ? (
          <p className="rounded-2xl bg-[var(--card)] px-4 py-8 text-center text-[14px] text-[var(--muted)]">Nothing saved for {m.label.toLowerCase()} yet.</p>
        ) : (
          <ul className="space-y-1">
            {items.map((e) => (
              <li key={e.id}>
                <motion.button whileTap={{ scale: 0.98 }} onClick={() => onOpen(e)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-[var(--card)]">
                  <DieCut src={photos[e.id]} sticker={e.sticker} foodId={e.foodId} size="sm" className="w-14 shrink-0 shadow-[0_4px_12px_rgba(0,0,0,.12)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15.5px] font-semibold">{e.name}</span>
                    <span className="block truncate text-[13px] text-[var(--muted)]">
                      {timeOf(e.createdAt)}
                      {e.note ? ` · ${e.note}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-[14px] font-semibold tabular-nums">~{fmt(e.kcal)}</span>
                </motion.button>
              </li>
            ))}
          </ul>
        )}
        <IOSButton variant="tinted" icon={<Plus className="size-[18px]" />} className="mt-4 w-full" onClick={() => onAdd(m.id)}>
          {items.length ? 'Add Another Food' : `Add Food to ${m.label}`}
        </IOSButton>
      </div>
    </BottomSheet>
  )
}

/** Settings: account and sync. */
export function SettingsSheet({
  open,
  onOpenChange,
  account,
  reminders,
  meCard,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  account: AccountProps
  reminders: RemindersProps
  meCard?: import('react').ReactNode
}) {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} snapPoints={[0.9]} className="ios-sheet lg:max-w-[540px]" title="Settings" description="You, your account and sync">
      <div className="space-y-6 pb-10">
        {meCard}
        <AccountSection {...account} />
        <RemindersSection {...reminders} signedIn={!!account.email} />
        <p className="px-1 text-[13px] leading-snug text-[var(--label-2)]">
          <Sparkles className="mr-1 inline size-3.5 text-[#af52de]" />
          Once you’re signed in, AI names your food and gives a small tip for each photo.
        </p>
      </div>
    </BottomSheet>
  )
}

export type RemindersProps = {
  push: PushState
  prefs: ReminderPrefs
  onEnable: () => Promise<void>
  onDisable: () => Promise<void>
  onChange: (prefs: ReminderPrefs) => void
}

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} className="ios-switch" onClick={() => onChange(!on)} />
}

function TimeField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <input type="time" aria-label={label} className="ios-time" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
}

/** Phone notifications: turn on for this device, then pick what to be reminded of. */
function RemindersSection({ push, prefs, onEnable, onDisable, onChange, signedIn }: RemindersProps & { signedIn: boolean }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const on = push === 'on'
  const set = <K extends keyof ReminderPrefs>(k: K, patch: Partial<ReminderPrefs[K]>) => onChange({ ...prefs, [k]: { ...prefs[k], ...patch } })
  const row = 'flex items-center justify-between gap-3 border-t border-[var(--separator)] px-4 py-3 text-[17px]'
  const sub = 'flex items-center justify-between gap-3 px-4 pb-3 -mt-1 text-[15px] text-[var(--label-2)]'

  const note =
    push === 'needs-home-screen'
      ? 'On iPhone, notifications work in the home-screen app. Open Life Journal from your home screen, then turn them on here.'
      : push === 'unsupported'
        ? 'This browser can’t show notifications.'
        : push === 'blocked'
          ? 'Notifications are blocked. Turn them on in iPhone Settings → Notifications → Life Journal.'
          : !signedIn
            ? 'Sign in first, so reminders know what you’ve already done today.'
            : ''

  return (
    <div>
      <p className="field-label mb-1.5">Reminders</p>
      <div className="overflow-hidden rounded-[12px] bg-white">
        <div className="flex items-center justify-between gap-3 px-4 py-3 text-[17px]">
          <span>
            <span className="block">Notifications</span>
            <span className="block text-[14px] text-[var(--label-2)]">{on ? 'On for this device' : 'Off on this device'}</span>
          </span>
          <Switch
            label="Notifications"
            on={on}
            disabled={busy || !signedIn || (push !== 'on' && push !== 'off')}
            onChange={async (next) => {
              setError('')
              setBusy(true)
              try {
                await (next ? onEnable() : onDisable())
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Couldn’t change notifications')
              } finally {
                setBusy(false)
              }
            }}
          />
        </div>

        <div className={row}>
          Water
          <Switch label="Water reminders" on={prefs.water.on} onChange={(v) => set('water', { on: v })} />
        </div>
        {prefs.water.on && (
          <div className="-mt-1 flex flex-wrap items-center gap-2 px-4 pb-3 text-[15px] text-[var(--label-2)]">
            <select className="ios-time" aria-label="How often" value={prefs.water.every} onChange={(e) => set('water', { every: Number(e.target.value) })}>
              <option value={60}>Every hour</option>
              <option value={90}>Every 1½ hours</option>
              <option value={120}>Every 2 hours</option>
              <option value={180}>Every 3 hours</option>
            </select>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              from
              <TimeField label="Water from" value={prefs.water.start} onChange={(v) => set('water', { start: v })} />
              to
              <TimeField label="Water until" value={prefs.water.end} onChange={(v) => set('water', { end: v })} />
            </span>
          </div>
        )}

        <div className={row}>
          Probiotics
          <span className="flex items-center gap-2.5">
            {prefs.probiotics.on && <TimeField label="Probiotics time" value={prefs.probiotics.time} onChange={(v) => set('probiotics', { time: v })} />}
            <Switch label="Probiotics reminder" on={prefs.probiotics.on} onChange={(v) => set('probiotics', { on: v })} />
          </span>
        </div>
        <div className={row}>
          Bath
          <span className="flex items-center gap-2.5">
            {prefs.bath.on && <TimeField label="Bath time" value={prefs.bath.time} onChange={(v) => set('bath', { time: v })} />}
            <Switch label="Bath reminder" on={prefs.bath.on} onChange={(v) => set('bath', { on: v })} />
          </span>
        </div>

        <div className={row}>
          <span>
            <span className="block">Toothbrush</span>
            <span className="block text-[14px] text-[var(--label-2)]">After breakfast, lunch and dinner</span>
          </span>
          <span className="flex items-center gap-2.5">
            {prefs.toothbrush.on && (
              <select className="ios-time" aria-label="How long after eating" value={prefs.toothbrush.after} onChange={(e) => set('toothbrush', { after: Number(e.target.value) })}>
                <option value={10}>10 min after</option>
                <option value={20}>20 min after</option>
                <option value={30}>30 min after</option>
              </select>
            )}
            <Switch label="Toothbrush reminder" on={prefs.toothbrush.on} onChange={(v) => set('toothbrush', { on: v })} />
          </span>
        </div>

        {(
          [
            ['skinAm', 'Morning skincare', 'If no morning step is ticked'],
            ['skinPm', 'Night skincare', 'If no night step is ticked'],
            ['workout', 'Workout', 'If not ticked yet'],
            ['journal', 'Journal', 'If you haven’t written today'],
            ['work', 'Work tasks due', 'Only if something is due today'],
          ] as const
        ).map(([k, label, hint]) => {
          const p = prefs[k] ?? DEFAULT_REMINDERS[k]
          return (
            <div key={k} className={row}>
              <span>
                <span className="block">{label}</span>
                <span className="block text-[14px] text-[var(--label-2)]">{hint}</span>
              </span>
              <span className="flex items-center gap-2.5">
                {p.on && <TimeField label={`${label} time`} value={p.time} onChange={(v) => onChange({ ...prefs, [k]: { ...p, time: v } })} />}
                <Switch label={`${label} reminder`} on={p.on} onChange={(v) => onChange({ ...prefs, [k]: { ...p, on: v } })} />
              </span>
            </div>
          )
        })}

        <div className={row}>
          <span>
            <span className="block">Unlogged meals</span>
            <span className="block text-[14px] text-[var(--label-2)]">Only if nothing’s saved yet</span>
          </span>
          <Switch label="Meal reminders" on={prefs.meals.on} onChange={(v) => set('meals', { on: v })} />
        </div>
        {prefs.meals.on && (
          <div className="grid grid-cols-3 gap-2 px-4 pb-3 text-[13px] text-[var(--label-2)]">
            {(['breakfast', 'lunch', 'dinner'] as const).map((m) => (
              <label key={m} className="flex flex-col gap-1">
                {m[0].toUpperCase() + m.slice(1)}
                <TimeField label={`${m} reminder`} value={prefs.meals[m]} onChange={(v) => set('meals', { [m]: v })} />
              </label>
            ))}
          </div>
        )}
      </div>
      {(error || note) && <p className={`mt-1.5 px-1 text-[13px] ${error ? 'text-[#ff3b30]' : 'text-[var(--muted)]'}`}>{error || note}</p>}
      {!error && !note && <p className="mt-1.5 px-1 text-[13px] text-[var(--muted)]">Reminders skip anything you’ve already done today.</p>}
    </div>
  )
}

export type AccountProps = {
  available: boolean
  email: string | null
  sync: SyncState
  onSignIn: (email: string, password: string) => Promise<void>
  /** Resolves true when the email must be confirmed before signing in. */
  onSignUp: (email: string, password: string) => Promise<boolean>
  onSignOut: () => Promise<void>
  onSyncNow: () => Promise<void> | void
}

/** Sign in with email and password, then see sync status. */
const friendly = (e: unknown, fallback: string) => {
  const m = e instanceof Error ? e.message : ''
  if (/fetch|network|load failed/i.test(m)) return 'Couldn’t reach the sync service. Check your connection and try again.'
  if (/invalid login|invalid credentials/i.test(m)) return 'Wrong email or password.'
  if (/not confirmed/i.test(m)) return 'Confirm your email first: open the link Supabase sent you, then sign in here.'
  if (/already registered|already exists/i.test(m)) return 'That email already has an account. Sign in instead.'
  if (/signups? not allowed|disabled/i.test(m)) return 'New accounts are switched off.'
  if (/password should be|at least/i.test(m)) return 'Use a password of at least 6 characters.'
  if (/rate|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.'
  return m || fallback
}

function AccountSection({ available, email, sync, onSignIn, onSignUp, onSignOut, onSyncNow }: AccountProps) {
  const [addr, setAddr] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  if (!available) {
    return (
      <div>
        <p className="field-label mb-1.5">Account</p>
        <div className="rounded-[12px] bg-white p-4 text-[15px] leading-relaxed text-[var(--muted)]">
          Sign-in isn’t switched on in this build yet. Once the cloud project is connected, you can sign in here to see your saves on every device.
        </div>
      </div>
    )
  }

  if (email) {
    const status =
      sync.status === 'syncing' ? 'Syncing…' : sync.status === 'error' ? `Sync paused: ${sync.message ?? 'will retry'}` : sync.at ? `Synced ${new Date(sync.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : 'Ready to sync'
    return (
      <div>
        <p className="field-label mb-1.5">Account</p>
        <div className="overflow-hidden rounded-[12px] bg-white">
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="ios-avatar">{email[0]?.toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold">{email}</p>
              <p className="flex items-center gap-1.5 text-[14px] text-[var(--muted)]">
                {sync.status === 'syncing' ? <Loader2 className="size-3.5 animate-spin" /> : <Cloud className="size-3.5" />}
                {status}
              </p>
            </div>
          </div>
          <button onClick={() => void onSyncNow()} className="w-full border-t border-[var(--separator)] px-4 py-3 text-left text-[17px] text-[#007aff]">
            Sync Now
          </button>
          <button onClick={() => void onSignOut()} className="w-full border-t border-[var(--separator)] px-4 py-3 text-left text-[17px] text-[#ff3b30]">
            Sign Out
          </button>
        </div>
        <p className="mt-1.5 px-1 text-[13px] text-[var(--muted)]">Food, photos, water and your checklist sync between your phone and computer.</p>
      </div>
    )
  }

  const valid = /^\S+@\S+\.\S+$/.test(addr) && password.length >= 6
  return (
    <div>
      <p className="field-label mb-1.5">Account</p>
      <div className="space-y-3 rounded-[12px] bg-white p-4">
        <p className="text-[15px] leading-relaxed text-[var(--muted)]">
          {mode === 'signin' ? 'Sign in to see your saves on your phone and computer.' : 'Create your account. Everything already on this device uploads to it.'}
        </p>
        <input className="field !bg-[var(--page)]" type="email" inputMode="email" autoComplete="email" value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="you@example.com" />
        <input
          className="field !bg-[var(--page)]"
          type="password"
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === 'signin' ? 'Password' : 'Choose a password (6+ characters)'}
        />
        {error && <p className="text-[14px] text-[#ff3b30]">{error}</p>}
        {notice && <p className="text-[14px] text-[#34c759]">{notice}</p>}
        <IOSButton
          key={mode}
          className="w-full"
          disabled={!valid}
          doneLabel={mode === 'signin' ? 'Signed in' : 'Account created'}
          action={async () => {
            setError('')
            setNotice('')
            try {
              if (mode === 'signin') await onSignIn(addr.trim(), password)
              else {
                const needsConfirm = await onSignUp(addr.trim(), password)
                if (needsConfirm) {
                  setNotice('Check your email and tap the confirm link, then sign in here.')
                  setMode('signin')
                }
              }
            } catch (e) {
              setError(friendly(e, mode === 'signin' ? 'Could not sign in' : 'Could not create the account'))
              throw e
            }
          }}
        >
          {mode === 'signin' ? 'Sign In' : 'Create Account'}
        </IOSButton>
        <button
          className="w-full text-center text-[15px] text-[#007aff]"
          onClick={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin')
            setError('')
            setNotice('')
          }}
        >
          {mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
      </div>
    </div>
  )
}
