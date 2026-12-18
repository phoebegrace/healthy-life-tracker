import { BarChart3, Camera, Home, ImagePlus, NotebookPen, Plus, Settings } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { InsightsView } from '@/components/app/insights-view'
import { JournalView } from '@/components/app/journal-view'
import { MonthGrid } from '@/components/app/month-grid'
import { AddSheet, DetailSheet, MealSheet, SettingsSheet, type AiState, type Draft, type PhotoState } from '@/components/app/sheets'
import { TodayView } from '@/components/app/today-view'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { BottomSheet } from '@/components/motion/bottom-sheet'
import { Toaster, toast } from '@/components/motion/animated-toast-stack'
import { foodById } from '@/lib/foods'
import { MEALS, groupByMeal, mealOf, type MealId } from '@/lib/meals'
import { aiErrorMessage, hasApiKey, readFood, setApiKey, type FoodReading } from '@/lib/ai'
import { makeSticker, preloadCutout } from '@/lib/cutout'
import { dateOf, keyOf, shrinkPhoto, useEntries, useWater, type Entry } from '@/lib/store'

type View = 'today' | 'journal' | 'insights'

const TABS: { id: View; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'journal', label: 'Journal', icon: NotebookPen },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
]

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function App() {
  const { entries, photos, add, remove, update } = useEntries()
  const { water, change: changeWater } = useWater()
  const todayKey = useMemo(() => keyOf(new Date()), [])
  const [view, setView] = useState<View>('today')
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [monthOpen, setMonthOpen] = useState(false)
  const [meal, setMeal] = useState<MealId | null>(null)
  const [detail, setDetail] = useState<Entry | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [keySet, setKeySet] = useState(hasApiKey)
  // The photo being added: the original, its cut-out sticker and Claude's reading.
  const [photo, setPhoto] = useState<PhotoState | null>(null)
  const [ai, setAi] = useState<AiState>({ status: 'off' })
  const job = useRef<{ id: number; blob: Blob; sticker: Promise<Blob | null>; reading: Promise<FoodReading | null> } | null>(null)
  const jobId = useRef(0)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const selLabel =
    selectedKey === todayKey ? 'Today' : dateOf(selectedKey).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  const mealItems = useMemo(() => (meal ? groupByMeal(entries.filter((e) => e.dateKey === selectedKey))[meal] : []), [entries, meal, selectedKey])

  // Warm up the cut-out model in the background so the first snap is quick.
  useEffect(() => {
    const t = setTimeout(() => void preloadCutout(), 2500)
    return () => clearTimeout(t)
  }, [])

  const clearPhoto = () => {
    job.current = null
    setPhoto(null)
    setAi({ status: 'off' })
  }

  const go = (v: View) => {
    setView(v)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onFile = async (file?: File | null) => {
    if (!file) return
    const blob = await shrinkPhoto(file)
    const id = ++jobId.current
    const isCurrent = () => jobId.current === id
    setPhoto({ url: URL.createObjectURL(blob) })
    setSheetOpen(true)

    const sticker = makeSticker(blob, (p) => isCurrent() && setPhoto((ph) => (ph && ph.sticker === undefined ? { ...ph, progress: p } : ph))).then((b) => {
      if (isCurrent()) setPhoto((ph) => (ph ? { ...ph, sticker: b ? URL.createObjectURL(b) : null } : ph))
      return b
    })

    let reading: Promise<FoodReading | null> = Promise.resolve(null)
    if (hasApiKey()) {
      setAi({ status: 'reading' })
      const eatenToday = entries.filter((e) => e.dateKey === todayKey).reduce((s, e) => s + e.kcal, 0)
      reading = readFood(blob, { eatenToday, time: new Date() }).then(
        (r) => {
          if (isCurrent()) setAi({ status: 'done', reading: r })
          return r
        },
        (err) => {
          if (isCurrent()) setAi({ status: 'error', message: aiErrorMessage(err) })
          return null
        },
      )
    } else {
      setAi({ status: 'nokey' })
    }
    job.current = { id, blob, sticker, reading }
  }

  const keep = async (d: Draft) => {
    const current = job.current
    const now = new Date()
    const day = dateOf(selectedKey)
    day.setHours(now.getHours(), now.getMinutes(), now.getSeconds())

    // Wait for the cut-out (it is quick); never wait for Claude.
    const [stickerBlob] = await Promise.all([current ? current.sticker : Promise.resolve(null), wait(650)])
    const done = ai.status === 'done' && ai.reading.is_food ? ai.reading : null
    const useAiFood = (r: FoodReading | null) => !!r && !d.foodTouched
    const f = foodById(useAiFood(done) ? done!.closest_food_id : d.foodId)
    const baseKcal = useAiFood(done) ? done!.total_kcal : f.kcal
    const entry: Entry = {
      id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      dateKey: selectedKey,
      createdAt: day.getTime(),
      name: d.name.trim() || done?.name || (d.foodTouched || !current ? f.name : `${MEALS.find((m) => m.id === mealOf(day.getTime()))!.label} plate`),
      note: d.note.trim(),
      foodId: f.id,
      portion: d.portion,
      kcal: Math.round(baseKcal * d.portion),
      hasPhoto: !!current,
      sticker: !!stickerBlob,
      ai: done ? { cuisine: done.cuisine, tags: done.tags, recommendation: done.recommendation, dishes: done.dishes } : undefined,
    }
    await add(entry, current ? (stickerBlob ?? current.blob) : null)

    // Claude finished after Keep: fill in what the person left blank.
    if (current && !done) {
      void current.reading.then((r) => {
        if (!r || !r.is_food) return
        update(entry.id, {
          ai: { cuisine: r.cuisine, tags: r.tags, recommendation: r.recommendation, dishes: r.dishes },
          ...(d.name.trim() ? {} : { name: r.name }),
          ...(d.foodTouched ? {} : { kcal: Math.round(r.total_kcal * d.portion), foodId: foodById(r.closest_food_id).id }),
        })
      })
    }

    void wait(550).then(() => {
      clearPhoto()
      setSheetOpen(false)
      toast.success(`Kept: ${entry.name}`, {
        description: `~${entry.kcal} kcal · ${selLabel}`,
        action: { label: 'Undo', onClick: () => remove(entry.id) },
      })
    })
  }

  const camera = () => cameraRef.current?.click()
  const gallery = () => galleryRef.current?.click()

  return (
    <div className="app-bg relative min-h-dvh overflow-x-clip">
      {/* Desktop sidebar, like a docs site */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col px-4 pt-6 pb-5 lg:flex">
        <div className="flex items-center gap-2.5 px-2">
          <span className="grid size-8 place-items-center rounded-full bg-[var(--ink)] text-white">
            <span className="size-3 rounded-full bg-white" />
          </span>
          <div className="leading-[1.05]">
            <p className="text-[14px] font-extrabold tracking-[-0.02em]">Healthy Life</p>
            <p className="text-[10.5px] font-medium text-[var(--muted)]">food tracker · v3</p>
          </div>
        </div>

        <p className="side-label mt-9">Track</p>
        <nav className="space-y-0.5">
          {TABS.map((t) => {
            const active = view === t.id
            return (
              <button key={t.id} onClick={() => go(t.id)} aria-current={active ? 'page' : undefined} className="side-link">
                {active && <motion.span layoutId="side-active" className="absolute inset-0 rounded-[10px] bg-[var(--card)]" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                <t.icon className="relative size-4" strokeWidth={2} />
                <span className="relative">{t.label}</span>
              </button>
            )
          })}
        </nav>

        <p className="side-label mt-7">Add food</p>
        <nav className="space-y-0.5">
          <button onClick={camera} className="side-link">
            <Camera className="size-4" strokeWidth={2} /> Snap food
          </button>
          <button onClick={gallery} className="side-link">
            <ImagePlus className="size-4" strokeWidth={2} /> From photos
          </button>
          <button onClick={() => setSheetOpen(true)} className="side-link">
            <Plus className="size-4" strokeWidth={2} /> Quick add
          </button>
        </nav>

        <p className="side-label mt-7">App</p>
        <nav className="space-y-0.5">
          <button onClick={() => setSettingsOpen(true)} className="side-link">
            <Settings className="size-4" strokeWidth={2} /> Settings
            <span className={`relative ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-bold ${keySet ? 'bg-[var(--card)] text-[var(--muted)]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`}>
              {keySet ? 'AI on' : 'Add AI'}
            </span>
          </button>
        </nav>

        <div className="mt-auto px-3 text-[12px] leading-relaxed text-[var(--muted)]">
          <p className="font-semibold text-[var(--ink)]">Phoebe</p>
          <p>Saves stay on this device. Calories are rough guides.</p>
        </div>
      </aside>

      <div className="relative mx-auto max-w-[560px] px-4 pt-[max(22px,env(safe-area-inset-top))] pb-40 lg:max-w-[1440px] lg:pt-10 lg:pr-10 lg:pb-16 lg:pl-[288px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={view}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            {view === 'today' && (
              <TodayView
                entries={entries}
                photos={photos}
                todayKey={todayKey}
                selectedKey={selectedKey}
                onSelect={setSelectedKey}
                onOpenMeal={setMeal}
                onCamera={camera}
                onGallery={gallery}
                onQuick={() => setSheetOpen(true)}
                onOpenMonth={() => setMonthOpen(true)}
                onInsights={() => go('insights')}
                onSettings={() => setSettingsOpen(true)}
                water={water}
                onWater={(delta) => changeWater(selectedKey, delta)}
              />
            )}
            {view === 'journal' && (
              <JournalView entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onSelect={setSelectedKey} onOpen={setDetail} onCamera={camera} />
            )}
            {view === 'insights' && (
              <InsightsView
                entries={entries}
                water={water}
                photos={photos}
                todayKey={todayKey}
                selectedKey={selectedKey}
                onSelect={(k) => {
                  setSelectedKey(k)
                  go('today')
                }}
              />
            )}
          </motion.main>
        </AnimatePresence>
      </div>

      {/* Phone tab bar: glass lens tabs plus the camera */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-2.5 px-4 pb-[max(16px,env(safe-area-inset-bottom))] lg:hidden">
        <GlassTabs
          aria-label="Main menu"
          size="lg"
          className="phone-tabs"
          value={view}
          onValueChange={go}
          options={TABS.map((t) => ({ value: t.id, label: view === t.id ? t.label : '', 'aria-label': t.label, icon: <t.icon /> }))}
        />
        <GlassButton material="tinted" size="lg" aria-label="Snap food" className="!size-12 !rounded-full bg-[var(--accent)] !px-0 text-white" onClick={camera}>
          <Camera className="size-5" />
        </GlassButton>
      </nav>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />

      <AddSheet
        open={sheetOpen}
        onOpenChange={(o) => {
          setSheetOpen(o)
          if (!o) clearPhoto()
        }}
        dayLabel={selLabel.toLowerCase() === 'today' ? 'today' : selLabel}
        photo={photo}
        ai={ai}
        onPickPhoto={(src) => (src === 'camera' ? camera() : gallery())}
        onKeep={keep}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        hasKey={keySet}
        onSaveKey={(k) => {
          setApiKey(k)
          setKeySet(!!k)
          toast.success(k ? 'Claude key saved on this device' : 'Claude key removed')
        }}
      />
      <MealSheet
        meal={meal}
        items={mealItems}
        photos={photos}
        dayLabel={selLabel}
        onClose={() => setMeal(null)}
        onOpen={(e) => {
          setMeal(null)
          setDetail(e)
        }}
      />
      <DetailSheet
        entry={detail}
        photoUrl={detail ? photos[detail.id] : undefined}
        onClose={() => setDetail(null)}
        onDelete={(e) => {
          remove(e.id)
          setDetail(null)
          toast(`Removed ${e.name}`)
        }}
      />
      <BottomSheet open={monthOpen} onOpenChange={setMonthOpen} snapPoints={['auto']} className="lg:max-w-[520px]" title="Pick a day" description="Each day wears its newest save.">
        <div className="pb-8">
          <MonthGrid
            entries={entries}
            photos={photos}
            todayKey={todayKey}
            selectedKey={selectedKey}
            onSelect={(k) => {
              setSelectedKey(k)
              setMonthOpen(false)
            }}
          />
        </div>
      </BottomSheet>
      <Toaster position="top-center" />
    </div>
  )
}
