import { BarChart3, Camera, Home, ImagePlus, NotebookPen, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { InsightsView } from '@/components/app/insights-view'
import { JournalView } from '@/components/app/journal-view'
import { MonthGrid } from '@/components/app/month-grid'
import { AddSheet, DetailSheet, MealSheet, type Draft } from '@/components/app/sheets'
import { TodayView } from '@/components/app/today-view'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { BottomSheet } from '@/components/motion/bottom-sheet'
import { Toaster, toast } from '@/components/motion/animated-toast-stack'
import { foodById } from '@/lib/foods'
import { groupByMeal, type MealId } from '@/lib/meals'
import { dateOf, keyOf, shrinkPhoto, useEntries, type Entry } from '@/lib/store'

type View = 'today' | 'journal' | 'insights'

const TABS: { id: View; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'journal', label: 'Journal', icon: NotebookPen },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
]

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function App() {
  const { entries, photos, add, remove } = useEntries()
  const todayKey = useMemo(() => keyOf(new Date()), [])
  const [view, setView] = useState<View>('today')
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [monthOpen, setMonthOpen] = useState(false)
  const [meal, setMeal] = useState<MealId | null>(null)
  const [detail, setDetail] = useState<Entry | null>(null)
  const [pending, setPending] = useState<{ blob: Blob; url: string } | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const selLabel =
    selectedKey === todayKey ? 'Today' : dateOf(selectedKey).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  const mealItems = useMemo(() => (meal ? groupByMeal(entries.filter((e) => e.dateKey === selectedKey))[meal] : []), [entries, meal, selectedKey])

  useEffect(() => () => void (pending && URL.revokeObjectURL(pending.url)), [pending])

  const go = (v: View) => {
    setView(v)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onFile = async (file?: File | null) => {
    if (!file) return
    const blob = await shrinkPhoto(file)
    setPending({ blob, url: URL.createObjectURL(blob) })
    setSheetOpen(true)
  }

  const keep = async (d: Draft) => {
    const f = foodById(d.foodId)
    const now = new Date()
    const day = dateOf(selectedKey)
    day.setHours(now.getHours(), now.getMinutes(), now.getSeconds())
    const entry: Entry = {
      id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      dateKey: selectedKey,
      createdAt: day.getTime(),
      name: d.name.trim() || f.name,
      note: d.note.trim(),
      foodId: f.id,
      portion: d.portion,
      kcal: Math.round(f.kcal * d.portion),
      hasPhoto: !!pending,
    }
    await Promise.all([add(entry, pending?.blob ?? null), wait(650)])
    // Let the button show "Kept" for a beat before the sheet drops.
    void wait(550).then(() => {
      setPending(null)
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
            <span className="relative ml-auto rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--accent)]">New</span>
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
              />
            )}
            {view === 'journal' && (
              <JournalView entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onOpen={setDetail} onCamera={camera} />
            )}
            {view === 'insights' && (
              <InsightsView
                entries={entries}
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
          if (!o) setPending(null)
        }}
        dayLabel={selLabel.toLowerCase() === 'today' ? 'today' : selLabel}
        photoUrl={pending?.url ?? null}
        onPickPhoto={(src) => (src === 'camera' ? camera() : gallery())}
        onKeep={keep}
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
