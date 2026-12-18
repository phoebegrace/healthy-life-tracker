import { Calendar, Camera, LayoutGrid } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { AnimatedCounter } from '@/components/arc/animated-counter/animated-counter'
import { BoardView } from '@/components/app/board-view'
import { CalendarView } from '@/components/app/calendar-view'
import { AddSheet, DetailSheet, type Draft } from '@/components/app/sheets'
import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Toaster, toast } from '@/components/motion/animated-toast-stack'
import { GUIDE_KCAL, foodById } from '@/lib/foods'
import { dateOf, keyOf, shrinkPhoto, useEntries, type Entry } from '@/lib/store'

type View = 'calendar' | 'board'

export default function App() {
  const { entries, photos, add, remove } = useEntries()
  const todayKey = useMemo(() => keyOf(new Date()), [])
  const [view, setView] = useState<View>('calendar')
  const [selectedKey, setSelectedKey] = useState(todayKey)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [detail, setDetail] = useState<Entry | null>(null)
  const [pending, setPending] = useState<{ blob: Blob; url: string } | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const todayKcal = entries.filter((e) => e.dateKey === todayKey).reduce((s, e) => s + e.kcal, 0)
  const selLabel =
    selectedKey === todayKey ? 'today' : dateOf(selectedKey).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  useEffect(() => () => void (pending && URL.revokeObjectURL(pending.url)), [pending])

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
      emoji: f.emoji,
      portion: d.portion,
      kcal: Math.round(f.kcal * d.portion),
      hasPhoto: !!pending,
    }
    await add(entry, pending?.blob ?? null)
    setPending(null)
    setSheetOpen(false)
    setView('board')
    toast.success(`Kept: ${entry.name}`, {
      description: `~${entry.kcal} kcal · ${selLabel}`,
      action: { label: 'Undo', onClick: () => remove(entry.id) },
    })
  }

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <div aria-hidden className="bg-blobs" />
      <div className="relative mx-auto max-w-[720px] px-4 pt-[max(20px,env(safe-area-inset-top))] pb-36 sm:px-6">
        <motion.header initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
          <span className="date-pill">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
          <div className="mt-4 flex items-end justify-between gap-4">
            <h1 className="text-[34px] leading-[1.05] font-extrabold tracking-[-0.035em]">
              Your food,
              <br />
              <span className="font-normal text-[var(--muted)]">as a board.</span>
            </h1>
            <div className="today-kcal shrink-0 text-right">
              <AnimatedCounter value={todayKcal} prefix="~" label="kcal today" />
              <p className="mt-1 text-[12px] text-[var(--muted)]">guide ~{GUIDE_KCAL.toLocaleString('en-US')}</p>
            </div>
          </div>
        </motion.header>

        <main className="mt-7">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              {view === 'calendar' ? (
                <CalendarView
                  entries={entries}
                  photos={photos}
                  todayKey={todayKey}
                  selectedKey={selectedKey}
                  onSelect={setSelectedKey}
                  onOpen={setDetail}
                  onAdd={() => setSheetOpen(true)}
                />
              ) : (
                <BoardView entries={entries} photos={photos} todayKey={todayKey} selectedKey={selectedKey} onOpen={setDetail} />
              )}
            </motion.div>
          </AnimatePresence>

          <p className="mt-12 text-center text-[13px] leading-relaxed text-[var(--muted-2)]">
            For Phoebe · a little board of your days.
            <br />
            Saves stay on this phone. Calories are rough guides.
          </p>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <GlassTabs
          aria-label="Main menu"
          size="lg"
          value={view}
          onValueChange={(v) => {
            setView(v)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          options={[
            { value: 'calendar', label: 'Calendar', icon: <Calendar /> },
            { value: 'board', label: 'Board', icon: <LayoutGrid /> },
          ]}
        />
        <GlassButton
          material="tinted"
          size="xl"
          aria-label="Capture food"
          className="!h-14 w-14 !rounded-full bg-linear-to-br from-[var(--pink)] to-[var(--purple)] !px-0 text-white"
          onClick={() => cameraRef.current?.click()}
        >
          <Camera className="size-6" />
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
      <Toaster position="top-center" />
    </div>
  )
}
