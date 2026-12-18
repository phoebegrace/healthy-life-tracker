import { Camera } from 'lucide-react'
import { useMemo, useState } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { fmt, timeOf } from '@/lib/meals'
import { dateOf, type Entry } from '@/lib/store'
import { DieCut } from './die-cut'
import { Tile } from './tile'

type Scope = 'all' | 'photos' | 'day'
const TILTS = [-3, 2.5, -1.5, 3, -2.5, 1.5]

export function JournalView({
  entries,
  photos,
  todayKey,
  selectedKey,
  onOpen,
  onCamera,
}: {
  entries: Entry[]
  photos: Record<string, string>
  todayKey: string
  selectedKey: string
  onOpen: (entry: Entry) => void
  onCamera: () => void
}) {
  const [scope, setScope] = useState<Scope>('all')

  const groups = useMemo(() => {
    let list = entries
    if (scope === 'day') list = entries.filter((e) => e.dateKey === selectedKey)
    if (scope === 'photos') list = entries.filter((e) => photos[e.id])
    const out: { key: string; items: Entry[] }[] = []
    for (const e of list) {
      const last = out[out.length - 1]
      if (last && last.key === e.dateKey) last.items.push(e)
      else out.push({ key: e.dateKey, items: [e] })
    }
    return out
  }, [entries, photos, scope, selectedKey])

  const dayLabel = (k: string) =>
    k === todayKey ? 'Today' : dateOf(k).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })

  let index = 0
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[14px] font-medium text-[var(--muted)]">Every save, newest first</p>
          <h1 className="display mt-1">Food journal.</h1>
        </div>
        <GlassTabs
          size="lg"
          aria-label="Show"
          value={scope}
          onValueChange={setScope}
          options={[
            { value: 'all', label: 'All' },
            { value: 'photos', label: 'Photos' },
            { value: 'day', label: selectedKey === todayKey ? 'Today' : dateOf(selectedKey).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) },
          ]}
        />
      </header>

      {groups.length === 0 ? (
        <Tile className="min-h-[320px]" title="Nothing here yet" desc="Snap a meal and it lands here as a sticker.">
          <GlassButton material="tinted" size="lg" className="bg-[var(--accent)] text-white" icon={<Camera />} iconPosition="start" onClick={onCamera}>
            Snap your first food
          </GlassButton>
        </Tile>
      ) : (
        groups.map((g) => {
          const total = g.items.reduce((s, e) => s + e.kcal, 0)
          return (
            <section key={g.key + scope}>
              <div className="mb-3 flex items-baseline justify-between px-1">
                <h2 className="text-[18px] font-bold tracking-[-0.02em]">{dayLabel(g.key)}</h2>
                <span className="text-[13px] font-medium text-[var(--muted)] tabular-nums">
                  {g.items.length} {g.items.length === 1 ? 'save' : 'saves'} · ~{fmt(total)} kcal
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                {g.items.map((e) => {
                  const i = index++
                  return (
                    <Tile
                      key={e.id}
                      className="min-h-[230px] lg:min-h-[280px]"
                      bodyClassName="p-6"
                      title={<span className="block truncate">{e.name}</span>}
                      desc={`${timeOf(e.createdAt)} · ~${fmt(e.kcal)} kcal`}
                      onArrow={() => onOpen(e)}
                      arrowLabel={`Open ${e.name}`}
                      delay={Math.min(i, 10) * 0.03}
                    >
                      <button onClick={() => onOpen(e)} className="w-full max-w-[150px] transition-transform hover:-translate-y-1" aria-label={`Open ${e.name}`}>
                        <DieCut src={photos[e.id]} foodId={e.foodId} tilt={TILTS[i % TILTS.length]} alt={e.name} className="shadow-[0_12px_28px_rgba(0,0,0,.14)]" />
                      </button>
                    </Tile>
                  )
                })}
              </div>
            </section>
          )
        })
      )}
    </div>
  )
}
