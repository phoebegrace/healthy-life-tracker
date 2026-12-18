import { Camera, ImagePlus, Minus, Plus, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { GlassActionButton } from '@/components/liquid-glass'
import { BottomSheet } from '@/components/motion/bottom-sheet'
import { FOODS, QUICK, foodById } from '@/lib/foods'
import { dateOf, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'
import { MEALS, timeOf, type MealId } from '@/lib/meals'
import { DieCut } from './die-cut'
import { FoodIcon } from './food-icon'

const fmt = (n: number) => Math.round(n).toLocaleString('en-US')

export type Draft = { name: string; note: string; foodId: string; portion: number }

export function AddSheet({
  open,
  onOpenChange,
  dayLabel,
  photoUrl,
  onPickPhoto,
  onKeep,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  dayLabel: string
  photoUrl: string | null
  onPickPhoto: (source: 'camera' | 'gallery') => void
  onKeep: (draft: Draft) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [foodId, setFoodId] = useState('chicken')
  const [portion, setPortion] = useState(1)
  const food = foodById(foodId)
  const kcal = food.kcal * portion

  useEffect(() => {
    if (!open) {
      setName('')
      setNote('')
      setPortion(1)
    }
  }, [open])

  const keep = (overrideFood?: string) => onKeep({ name, note, foodId: overrideFood ?? foodId, portion: overrideFood ? 1 : portion })
  const [resetKey, setResetKey] = useState(0)
  useEffect(() => { if (open) setResetKey((k) => k + 1) }, [open])

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} snapPoints={[0.92]} className="lg:max-w-[520px]" title="New save" description={`For ${dayLabel}. Snap, keep, done. Nothing else is required.`}>
      <div className="space-y-5 pb-8">
        {photoUrl ? (
          <motion.div
            key={photoUrl}
            initial={{ opacity: 0, scale: 0.85, rotate: -5 }}
            animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className="mx-auto w-52"
          >
            <DieCut src={photoUrl} foodId={food.id} size="lg" className="shadow-[0_18px_40px_rgba(25,24,29,.16)]" alt="Your food photo" />
          </motion.div>
        ) : null}
        <div className="grid grid-cols-2 gap-2.5">
          <button className="pill-btn" onClick={() => onPickPhoto('camera')}>
            <Camera className="size-4" /> {photoUrl ? 'Retake' : 'Take photo'}
          </button>
          <button className="pill-btn" onClick={() => onPickPhoto('gallery')}>
            <ImagePlus className="size-4" /> {photoUrl ? 'Pick another' : 'From photos'}
          </button>
        </div>

        <label className="block">
          <span className="field-label">Name <em>· optional</em></span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tinola, or leave blank" autoComplete="off" />
        </label>
        <label className="block">
          <span className="field-label">Note <em>· place, who you were with, how it felt</em></span>
          <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note…" autoComplete="off" />
        </label>

        <div className="grid grid-cols-[1fr_auto] gap-3">
          <label className="block min-w-0">
            <span className="field-label">Closest food <em>· for rough kcal</em></span>
            <select className="field" value={foodId} onChange={(e) => setFoodId(e.target.value)}>
              {FOODS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} · ~{f.kcal} kcal
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="field-label">Portion</span>
            <div className="flex h-[50px] items-center rounded-2xl border border-[var(--line-strong)] bg-white">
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

        <p className="text-center text-[15px] font-semibold">
          Rough calories: <span className="font-normal text-[var(--muted)]">~{fmt(kcal)} kcal</span>
        </p>

        <div className="flex justify-center">
          <GlassActionButton
            material="tinted"
            size="lg"
            className="bg-[var(--accent)] text-white"
            resetKey={resetKey}
            pendingLabel="Keeping"
            successLabel="Kept"
            onAction={() => keep()}
          >
            Keep this save
          </GlassActionButton>
        </div>

        {!photoUrl && (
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

export function DetailSheet({
  entry,
  photoUrl,
  onClose,
  onDelete,
}: {
  entry: Entry | null
  photoUrl?: string
  onClose: () => void
  onDelete: (entry: Entry) => void
}) {
  // Keep the last entry while the sheet animates closed.
  const last = useRef<Entry | null>(null)
  if (entry) last.current = entry
  const e = entry ?? last.current
  const when = useMemo(
    () => (e ? `${dateOf(e.dateKey).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} · ${timeOf(e.createdAt)}` : ''),
    [e],
  )
  return (
    <BottomSheet open={!!entry} onOpenChange={(o) => !o && onClose()} snapPoints={['auto']} className="lg:max-w-[520px]" title={e?.name ?? 'Save'} description={when}>
      {e && (
        <div className="space-y-5 pb-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, rotate: 3 }}
            animate={{ opacity: 1, scale: 1, rotate: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            className="mx-auto w-60"
          >
            <DieCut src={photoUrl} foodId={e.foodId} size="lg" alt={e.name} className="shadow-[0_18px_40px_rgba(25,24,29,.16)]" />
          </motion.div>
          <dl className="grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-2xl bg-[var(--card)] p-3">
              <dt className="eyebrow">Rough kcal</dt>
              <dd className="text-xl font-bold tabular-nums">~{fmt(e.kcal)}</dd>
            </div>
            <div className="rounded-2xl bg-[var(--card)] p-3">
              <dt className="eyebrow">Portion</dt>
              <dd className="text-xl font-bold tabular-nums">×{e.portion}</dd>
            </div>
          </dl>
          {e.note && <p className={cn('rounded-2xl bg-[var(--card)] p-4 text-[15px]')}>{e.note}</p>}
          <p className="text-center text-sm text-[var(--muted)]">Counted as: {foodById(e.foodId).name}</p>
          <button className="pill-btn w-full !text-[var(--pink-deep)]" onClick={() => onDelete(e)}>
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
}: {
  meal: MealId | null
  items: Entry[]
  photos: Record<string, string>
  dayLabel: string
  onClose: () => void
  onOpen: (entry: Entry) => void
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
      className="lg:max-w-[520px]"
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
                  <DieCut src={photos[e.id]} foodId={e.foodId} size="sm" className="w-14 shrink-0 shadow-[0_4px_12px_rgba(0,0,0,.12)]" />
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
      </div>
    </BottomSheet>
  )
}
