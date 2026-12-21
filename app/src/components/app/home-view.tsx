import { ChevronDown, Church, Dumbbell, Eye, EyeOff, Moon, RefreshCw, Settings, Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'

import type { Area, Highlights } from '@/lib/highlights'
import type { Nudge } from '@/lib/nudges'
import { LargeTitle, Section, haptic } from './ios'
import { Glyph } from '@/components/app/glyph'

type Go = (v: 'today' | 'journal' | 'habits' | 'skin' | 'money' | 'achievements') => void

export type HomeStats = {
  kcal: number
  kcalGoal: number
  meals: number
  glasses: number
  waterGoal: number
  skinAm: boolean
  skinPm: boolean
  have: string
  after: string | null
  nextDue: string | null
  sleep: string
  steps: number
  stepGoal: number
  level: number
  levelName: string
  points: number
}

const AREA: Record<Highlights['areas'][number]['area'], { emoji: string; label: string; go: Parameters<Go>[0] }> = {
  food: { emoji: '🍽', label: 'Food', go: 'today' },
  skin: { emoji: '🧴', label: 'Skin', go: 'skin' },
  money: { emoji: '💰', label: 'Money', go: 'money' },
  fitness: { emoji: '💪', label: 'Fitness', go: 'habits' },
  sleep: { emoji: '😴', label: 'Sleep', go: 'habits' },
  habits: { emoji: '✅', label: 'Habits', go: 'habits' },
}
const STATUS = { good: '#34c759', okay: '#ff9f0a', watch: '#ff3b30' }

export function HomeView({ stats, highlights, loading, onRefresh, signedIn, go, recap, checklist, skin, onSettings, work, updating = [], nudges = [], workTasks, onAsk, habits }: { habits?: ReactNode; onAsk?: () => void; workTasks?: ReactNode; nudges?: Nudge[]; work?: string; updating?: Area[]; stats: HomeStats; highlights: Highlights | null; loading: boolean; onRefresh: () => void; signedIn: boolean; go: Go; recap: ReactNode; checklist: ReactNode; skin: ReactNode; onSettings: () => void }) {
  const h = new Date().getHours()
  const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  const [range, setRange] = useState<'day' | 'week'>('day')
  // Same setting as the eye on the Money card.
  const [hideMoney, setHideMoney] = useState(() => {
    try {
      return localStorage.getItem('money-hide') === '1'
    } catch {
      return false
    }
  })
  const toggleMoney = () =>
    setHideMoney((h) => {
      try {
        localStorage.setItem('money-hide', h ? '0' : '1')
      } catch {
        /* private mode */
      }
      return !h
    })
  const [openArea, setOpenArea] = useState<Area | null>(null)
  const tiles: { emoji: string; label: string; value: string; sub: string; go: Parameters<Go>[0]; pct?: number; color: string }[] = [
    { emoji: '🍽', label: 'Food', value: `${stats.kcal.toLocaleString()} kcal`, sub: `${stats.meals} meal${stats.meals === 1 ? '' : 's'} · ${stats.glasses}/${stats.waterGoal}`, go: 'today', pct: stats.kcal / stats.kcalGoal, color: '#ff2d55' },
    { emoji: '🧴', label: 'Skin', value: `${Number(stats.skinAm) + Number(stats.skinPm)}/2`, sub: `${stats.skinAm ? '✓' : '–'}  ${stats.skinPm ? '✓' : '–'}`, go: 'skin', pct: (Number(stats.skinAm) + Number(stats.skinPm)) / 2, color: '#af52de' },
    { emoji: '💰', label: 'Money', value: hideMoney && stats.have !== '—' ? '₱ •••••' : stats.have, sub: hideMoney ? (stats.have !== '—' ? 'Amounts hidden' : 'Tap to set up') : stats.after ? `After dues ${stats.after}` : stats.nextDue ?? 'Tap to set up', go: 'money', color: '#34c759' },
    { emoji: '😴', label: 'Sleep', value: stats.sleep, sub: 'last night', go: 'habits', color: '#5e5ce6' },
    { emoji: '👟', label: 'Steps', value: stats.steps.toLocaleString(), sub: `goal ${stats.stepGoal.toLocaleString()}`, go: 'habits', pct: stats.steps / stats.stepGoal, color: '#ff9500' },
    { emoji: '🏆', label: `Level ${stats.level}`, value: stats.levelName, sub: `${stats.points.toLocaleString()} points`, go: 'achievements', color: '#ff9f0a' },
  ]
  const busy = updating.length > 0
  const [ni, setNi] = useState(0)
  const nudge = nudges.length ? nudges[ni % nudges.length] : null
  // The note changes on its own every few seconds.
  useEffect(() => {
    if (nudges.length < 2) return
    const id = setTimeout(() => setNi((i) => i + 1), 7000)
    return () => clearTimeout(id)
  }, [nudges.length, ni])
  return (
    <div className="space-y-6">
      <LargeTitle
        eyebrow={`${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${work ? ` · ${work}` : ''}`}
        title={hello}
        trailing={
          <>
            {onAsk && (
              <motion.button whileTap={{ scale: 0.9 }} onClick={onAsk} className="ios-icon-btn" aria-label="Ask AI" style={{ color: '#af52de' }}>
                <Sparkles className="size-[20px]" />
              </motion.button>
            )}
            <motion.button whileTap={{ scale: 0.9 }} onClick={onSettings} className="ios-icon-btn" aria-label="Settings">
              <Settings className="size-[20px]" />
            </motion.button>
          </>
        }
      />

      {nudge && (
        <motion.div
          aria-live="polite"
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.35}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) < 50) return
            haptic(5)
            setNi((i) => (info.offset.x < 0 ? i + 1 : i - 1 + nudges.length))
          }}
          className="mx-4 flex touch-pan-y w-[calc(100%-2rem)] items-start gap-3 rounded-[18px] p-3.5 text-left"
          style={{ background: nudge.tone === 'season' ? 'linear-gradient(135deg,#fff1f0,#fff8e6)' : nudge.tone === 'money' ? 'linear-gradient(135deg,#eafaf0,#f3fff6)' : nudge.tone === 'body' ? 'linear-gradient(135deg,#eef4ff,#f4f0ff)' : 'linear-gradient(135deg,#f6f0ff,#fff0f6)' }}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/80 text-[18px]">
            <Glyph e={nudge.icon} />
          </span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={nudge.text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="min-w-0 flex-1">
              <span className="block text-[15px] leading-snug">{nudge.text}</span>
              {nudges.length > 1 && (
                <span className="mt-2 flex gap-1" aria-hidden>
                  {nudges.map((_, i) => (
                    <span key={i} className={`h-1 rounded-full transition-all ${i === ni % nudges.length ? 'w-4 bg-black/40' : 'w-1 bg-black/15'}`} />
                  ))}
                </span>
              )}
            </motion.span>
          </AnimatePresence>
        </motion.div>
      )}

      <div>
        <div className="mx-4 mb-2.5 flex rounded-[10px] bg-black/[.06] p-[3px]" role="tablist">
          {(
            [
              ['day', 'Today'],
              ['week', 'This week'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={range === id} onClick={() => { haptic(5); setRange(id) }} className={`relative flex-1 rounded-[8px] py-1.5 text-[15px] font-semibold ${range === id ? '' : 'text-[var(--label-2)]'}`}>
              {range === id && <motion.span layoutId="home-seg" className="absolute inset-0 rounded-[8px] bg-white shadow-[0_2px_6px_rgba(0,0,0,.12)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        {range === 'day' ? (
          <div className="mx-4 grid grid-cols-2 gap-2.5">
            {tiles.map((t) => (
              <motion.button
                key={t.label}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  haptic(5)
                  go(t.go)
                }}
                className="ios-card rounded-[16px] p-3.5 text-left"
              >
                <p className="flex items-center justify-between text-[13px] font-semibold text-[var(--label-2)]">
                  <span>
                    <Glyph e={t.emoji} /> {t.label}
                  </span>
                  {t.label === 'Money' && stats.have !== '—' && (
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={hideMoney ? 'Show amounts' : 'Hide amounts'}
                      onClick={(e) => {
                        e.stopPropagation()
                        haptic(5)
                        toggleMoney()
                      }}
                      className="-my-1 grid size-6 shrink-0 place-items-center rounded-full active:bg-black/[.06]"
                    >
                      {hideMoney ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </span>
                  )}
                </p>
                <p className="mt-1 truncate text-[20px] leading-tight font-bold tabular-nums">{t.value}</p>
                <p className="mt-0.5 truncate text-[12px] text-[var(--label-2)]">{t.sub}</p>
                {t.pct != null && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[.07]">
                    <motion.div className="h-full rounded-full" style={{ background: t.color }} initial={{ width: 0 }} animate={{ width: `${Math.min(1, t.pct) * 100}%` }} />
                  </div>
                )}
              </motion.button>
            ))}
          </div>
        ) : (
          <Section footer="Monday to today. Resets every Monday.">{recap}</Section>
        )}
      </div>

      <Section title="Checklist">{checklist}</Section>

      {skin}

      {habits}

      {workTasks}

      <Section
        title="Highlights"
        action={
          highlights && signedIn ? (
            <button onClick={onRefresh} disabled={loading || busy} aria-label="Refresh all highlights" className="flex items-center gap-1 text-[15px] text-[#007aff] disabled:opacity-40">
              <RefreshCw className={`size-4 ${loading || busy ? 'animate-spin' : ''}`} /> {busy ? 'Updating' : 'Refresh all'}
            </button>
          ) : undefined
        }
        footer={highlights?.at ? 'Updates on its own a few seconds after you log something, only for the part that changed. General guidance, not medical or financial advice.' : undefined}
      >
        {loading && !highlights ? (
          <div className="flex items-center gap-3 p-4">
            <span className="size-5 animate-spin rounded-full border-2 border-[#5856d6] border-t-transparent" />
            <span className="text-[16px]">AI is looking at your day…</span>
          </div>
        ) : highlights ? (
          <div>
            <p className="px-4 pt-4 text-[17px] leading-snug font-semibold">{highlights.headline}</p>
            {highlights.focus.length > 0 && (
              <div className="mx-4 mt-3 rounded-[14px] bg-[#5856d6]/[.07] p-3">
                <p className="mb-1 text-[12px] font-bold tracking-wide text-[#5856d6] uppercase">Focus today</p>
                <ol className="space-y-1">
                  {highlights.focus.map((f, i) => (
                    <li key={f} className="flex gap-2 text-[15px] leading-snug">
                      <span className="font-bold text-[#5856d6]">{i + 1}.</span>
                      {f}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <div className="mt-2 divide-y divide-black/[.06]">
              {highlights.areas.map((a) => {
                const open = openArea === a.area
                const at = highlights.areaAt?.[a.area] ?? highlights.at
                return (
                  <div key={a.area}>
                    <button onClick={() => setOpenArea(open ? null : a.area)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
                      <span className="relative grid size-[36px] shrink-0 place-items-center rounded-[10px] bg-black/[.04] text-[19px]">
                        <Glyph e={AREA[a.area].emoji} />
                        <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-white" style={{ background: STATUS[a.status] }} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-[var(--label-2)] uppercase">
                          {AREA[a.area].label}
                          {updating.includes(a.area) && <RefreshCw className="size-3 animate-spin text-[#5856d6]" aria-label="Updating" />}
                        </span>
                        <span className="block text-[15.5px] leading-snug font-semibold">{a.title}</span>
                      </span>
                      <ChevronDown className={`size-4 shrink-0 text-[var(--label-2)] transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                          <div className="space-y-1 pr-4 pb-3 pl-[64px]">
                            <p className="text-[14px] leading-snug text-[var(--label-2)]">{a.detail}</p>
                            {a.tip && <p className="text-[14px] leading-snug"><Glyph e="👉" /> {a.tip}</p>}
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-[12px] text-[var(--label-2)]">{at ? `Updated ${new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : ''}</span>
                              <button onClick={() => go(AREA[a.area].go)} className="text-[14px] font-semibold text-[#007aff]">
                                Open {AREA[a.area].label} →
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="p-4">
            <p className="text-[16px] leading-snug">AI looks at your food, skin, money, sleep, steps and habits and tells you what’s going well and what to focus on today.</p>
            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={!signedIn || loading}
              onClick={() => {
                haptic()
                onRefresh()
              }}
              className="mt-3 w-full rounded-[12px] bg-[#5856d6] py-3 text-[17px] font-semibold text-white disabled:opacity-40"
            >
              <Glyph e="✨" /> Get today’s highlights
            </motion.button>
            {!signedIn && <p className="mt-2 text-[13px] text-[var(--label-2)]">Sign in (Settings) to use this.</p>}
          </div>
        )}
      </Section>
    </div>
  )
}

/** Home: a small Habits card — sleep, Simbang Gabi (Dec 16–24) and workout, each with one quick action. */
export function HabitsMini({ sleepMins, simbang, workoutDone, onLogSleep, onToggleSimbang, onToggleWorkout, onOpen }: { sleepMins: number; simbang: { done: number; tonight: boolean } | null; workoutDone: boolean; onLogSleep: () => void; onToggleSimbang: () => void; onToggleWorkout: () => void; onOpen: () => void }) {
  const row = (icon: ReactNode, color: string, title: string, sub: string, cta: ReactNode) => (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-[9px] text-white" style={{ background: color }}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block truncate text-[13px] text-[var(--label-2)]">{sub}</span>
      </span>
      {cta}
    </div>
  )
  const btn = (done: boolean, label: string, onClick: () => void, color: string) => (
    <motion.button whileTap={{ scale: 0.93 }} onClick={() => { haptic(5); onClick() }} className={`shrink-0 rounded-full px-3 py-1.5 text-[14px] font-semibold ${done ? 'text-white' : 'bg-black/[.05]'}`} style={done ? { background: color } : { color }}>
      {label}
    </motion.button>
  )
  return (
    <Section
      title="Habits"
      action={
        <button onClick={onOpen} className="text-[15px] text-[#007aff]">
          Open →
        </button>
      }
    >
      <div className="divide-y divide-black/[.06]">
        {row(<Moon className="size-4" />, '#5856d6', 'Sleep', sleepMins ? `${Math.floor(sleepMins / 60)}h ${sleepMins % 60}m today, naps included` : 'Not logged yet today', btn(false, sleepMins ? '+ Nap' : 'Log', onLogSleep, '#5856d6'))}
        {simbang && row(<Church className="size-4" />, '#f09a37', 'Simbang Gabi', `${simbang.done} of 9 nights`, btn(simbang.tonight, simbang.tonight ? 'Went ✓' : 'I went', onToggleSimbang, '#f09a37'))}
        {row(<Dumbbell className="size-4" />, '#ff2d55', 'Workout', workoutDone ? 'Done today, nice' : 'Move your body today', btn(workoutDone, workoutDone ? 'Done ✓' : 'Mark done', onToggleWorkout, '#ff2d55'))}
      </div>
    </Section>
  )
}
