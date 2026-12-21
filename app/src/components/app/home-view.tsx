import { RefreshCw, Settings } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'

import type { Highlights } from '@/lib/highlights'
import { LargeTitle, Section, haptic } from './ios'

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

export function HomeView({ stats, highlights, loading, onRefresh, signedIn, go, recap, checklist, skin, onSettings, work }: { work?: string; stats: HomeStats; highlights: Highlights | null; loading: boolean; onRefresh: () => void; signedIn: boolean; go: Go; recap: ReactNode; checklist: ReactNode; skin: ReactNode; onSettings: () => void }) {
  const h = new Date().getHours()
  const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  const tiles: { emoji: string; label: string; value: string; sub: string; go: Parameters<Go>[0]; pct?: number; color: string }[] = [
    { emoji: '🍽', label: 'Food', value: `${stats.kcal.toLocaleString()} kcal`, sub: `${stats.meals} meal${stats.meals === 1 ? '' : 's'} · 💧 ${stats.glasses}/${stats.waterGoal}`, go: 'today', pct: stats.kcal / stats.kcalGoal, color: '#ff2d55' },
    { emoji: '🧴', label: 'Skin', value: `${Number(stats.skinAm) + Number(stats.skinPm)}/2`, sub: `☀️ ${stats.skinAm ? '✓' : '–'}  🌙 ${stats.skinPm ? '✓' : '–'}`, go: 'skin', pct: (Number(stats.skinAm) + Number(stats.skinPm)) / 2, color: '#af52de' },
    { emoji: '💰', label: 'Money', value: stats.have, sub: stats.after ? `After dues ${stats.after}` : stats.nextDue ?? 'Tap to set up', go: 'money', color: '#34c759' },
    { emoji: '😴', label: 'Sleep', value: stats.sleep, sub: 'last night', go: 'habits', color: '#5e5ce6' },
    { emoji: '👟', label: 'Steps', value: stats.steps.toLocaleString(), sub: `goal ${stats.stepGoal.toLocaleString()}`, go: 'habits', pct: stats.steps / stats.stepGoal, color: '#ff9500' },
    { emoji: '🏆', label: `Level ${stats.level}`, value: stats.levelName, sub: `${stats.points.toLocaleString()} points`, go: 'achievements', color: '#ff9f0a' },
  ]
  return (
    <div className="space-y-6">
      <LargeTitle
        eyebrow={`${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${work ? ` · 💼 ${work}` : ''}`}
        title={hello}
        trailing={
          <motion.button whileTap={{ scale: 0.9 }} onClick={onSettings} className="ios-icon-btn" aria-label="Settings">
            <Settings className="size-[20px]" />
          </motion.button>
        }
      />

      <Section
        title="✨ Today’s highlights"
        action={
          highlights && signedIn ? (
            <button onClick={onRefresh} disabled={loading} aria-label="Refresh highlights" className="flex items-center gap-1 text-[15px] text-[#007aff] disabled:opacity-40">
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          ) : undefined
        }
        footer={highlights?.at ? `By AI · ${new Date(highlights.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}. General guidance, not medical or financial advice.` : undefined}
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
              {highlights.areas.map((a) => (
                <button key={a.area} onClick={() => go(AREA[a.area].go)} className="flex w-full gap-3 px-4 py-3 text-left active:bg-black/[.04]">
                  <span className="relative grid size-[38px] shrink-0 place-items-center rounded-[10px] bg-black/[.04] text-[20px]">
                    {AREA[a.area].emoji}
                    <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-white" style={{ background: STATUS[a.status] }} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-semibold tracking-wide text-[var(--label-2)] uppercase">{AREA[a.area].label}</span>
                    <span className="block text-[16px] leading-snug font-semibold">{a.title}</span>
                    <span className="mt-0.5 block text-[14px] leading-snug text-[var(--label-2)]">{a.detail}</span>
                    {a.tip && <span className="mt-1 block text-[14px] leading-snug">👉 {a.tip}</span>}
                  </span>
                </button>
              ))}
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
              ✨ Get today’s highlights
            </motion.button>
            {!signedIn && <p className="mt-2 text-[13px] text-[var(--label-2)]">Sign in (Settings) to use this.</p>}
          </div>
        )}
      </Section>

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
            <p className="text-[13px] font-semibold text-[var(--label-2)]">
              {t.emoji} {t.label}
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

      <Section title="This week" footer="Monday to today. Resets every Monday.">
        {recap}
      </Section>

      <Section title="Checklist">{checklist}</Section>

      {skin}
    </div>
  )
}
