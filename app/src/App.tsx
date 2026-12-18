import { BarChart3, Camera, Home, ImagePlus, Leaf, NotebookPen, Zap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { InsightsView } from '@/components/app/insights-view'
import { JournalView } from '@/components/app/journal-view'
import { MonthGrid } from '@/components/app/month-grid'
import { AddSheet, DetailSheet, type Draft } from '@/components/app/sheets'
import { TodayView } from '@/components/app/today-view'
import { BottomSheet } from '@/components/motion/bottom-sheet'
import { Toaster, toast } from '@/components/motion/animated-toast-stack'
import { foodById } from '@/lib/foods'
import { dateOf, keyOf, shrinkPhoto, useEntries, type Entry } from '@/lib/store'
import { cn } from '@/lib/utils'

type View = 'today' | 'journal' | 'insights'

const TABS: { id: View; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'journal', label: 'Journal', icon: NotebookPen },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
]

export default function App() {
  const { entries, photos, add, remove } = useEntries()
  const todayKey = useMemo(() => keyOf(new Date()), [])
  const [view, setView] = useState<View>('today')
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [monthOpen, setMonthOpen] = useState(false)
  const [detail, setDetail] = useState<Entry | null>(null)
  const [pending, setPending] = useState<{ blob: Blob; url: string } | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const selLabel =
    selectedKey === todayKey ? 'today' : dateOf(selectedKey).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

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
    await add(entry, pending?.blob ?? null)
    setPending(null)
    setSheetOpen(false)
    toast.success(`Kept: ${entry.name}`, {
      description: `~${entry.kcal} kcal · ${selLabel}`,
      action: { label: 'Undo', onClick: () => remove(entry.id) },
    })
  }

  const camera = () => cameraRef.current?.click()

  return (
    <div className="app-bg relative min-h-dvh overflow-x-clip">
      <div aria-hidden className="bg-blobs" />

      {/* Desktop sidebar */}
      <aside className="sidebar fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col px-4 py-6 lg:flex">
        <div className="flex items-center gap-3 px-2">
          <span className="grid size-9 place-items-center rounded-[11px] bg-[var(--ink)] text-white">
            <Leaf className="size-[18px]" strokeWidth={2} />
          </span>
          <div className="leading-tight">
            <p className="text-[15px] font-bold tracking-[-0.01em]">Healthy Life</p>
            <p className="label-mono">food tracker</p>
          </div>
        </div>

        <p className="label-mono mt-9 mb-2 px-3">menu</p>
        <nav className="space-y-1">
          {TABS.map((t) => {
            const active = view === t.id
            return (
              <button key={t.id} onClick={() => go(t.id)} aria-current={active ? 'page' : undefined} className="side-link">
                {active && (
                  <motion.span layoutId="side-active" className="absolute inset-0 rounded-[12px] border border-[var(--hairline)] bg-white shadow-[0_1px_2px_rgba(20,18,14,.05)]" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />
                )}
                <t.icon className="relative size-[18px]" strokeWidth={1.9} />
                <span className="relative">{t.label}</span>
              </button>
            )
          })}
        </nav>

        <p className="label-mono mt-8 mb-2 px-3">add food</p>
        <div className="space-y-2">
          <motion.button whileTap={{ scale: 0.97 }} onClick={camera} className="cta !min-h-11 !text-[14px]">
            <Camera className="size-[17px]" /> Snap food
          </motion.button>
          <button onClick={() => galleryRef.current?.click()} className="outline-btn">
            <ImagePlus className="size-[17px]" /> From photos
          </button>
          <button onClick={() => setSheetOpen(true)} className="outline-btn">
            <Zap className="size-[17px]" /> Quick add
          </button>
        </div>

        <div className="mt-auto rounded-2xl border border-[var(--hairline)] bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-linear-to-br from-[var(--pink)] to-[var(--purple)] text-[14px] font-bold text-white">P</span>
            <div className="leading-tight">
              <p className="text-[14px] font-semibold">Phoebe</p>
              <p className="text-[12px] text-[var(--muted)]">Saves stay on this device</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="relative mx-auto max-w-[560px] px-4 pt-[max(18px,env(safe-area-inset-top))] pb-40 lg:max-w-[1480px] lg:pt-10 lg:pr-10 lg:pb-16 lg:pl-[296px]">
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
                onOpen={setDetail}
                onCamera={camera}
                onGallery={() => galleryRef.current?.click()}
                onQuick={() => setSheetOpen(true)}
                onOpenMonth={() => setMonthOpen(true)}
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
        <p className="mt-10 text-center text-[12.5px] leading-relaxed text-[var(--muted-2)]">
          Saves stay on this device · calories are rough guides
        </p>
      </div>

      {/* Bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(14px,env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-[560px] items-center gap-2.5">
          <div className="navbar flex flex-1 items-center justify-between p-1.5">
            {TABS.map((t) => {
              const active = view === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => go(t.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn('relative flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold', active ? 'text-white' : 'text-[var(--muted)]')}
                >
                  {active && (
                    <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-[var(--ink)]" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />
                  )}
                  <t.icon className="relative size-[18px]" />
                  <span className={cn('relative', !active && 'sr-only sm:not-sr-only')}>{t.label}</span>
                </button>
              )
            })}
          </div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            whileHover={{ scale: 1.04 }}
            aria-label="Snap food"
            onClick={camera}
            className="fab grid size-[62px] shrink-0 place-items-center rounded-full text-white"
          >
            <Camera className="size-[26px]" strokeWidth={2.2} />
          </motion.button>
        </div>
      </nav>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />

      <AddSheet
        open={sheetOpen}
        onOpenChange={(o) => {
          setSheetOpen(o)
          if (!o) setPending(null)
        }}
        dayLabel={selLabel}
        photoUrl={pending?.url ?? null}
        onPickPhoto={(src) => (src === 'camera' ? cameraRef : galleryRef).current?.click()}
        onKeep={(d) => void keep(d)}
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
