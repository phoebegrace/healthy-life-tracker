import { Check } from 'lucide-react'
import { motion } from 'motion/react'

import { FITNESS_ITEMS, SIMBANG_GABI, dateOf, keyOf } from '@/lib/store'
import type { Energy, FitnessProfile } from '@/lib/workouts'
import { StepsCard, WorkoutPick } from './fitness'
import { SleepCard } from './sleep'
import { WeeklyRecap } from './weekly-recap'
import type { SleepSession } from '@/lib/sleep'
import { CHECK_LOOK, ChecklistCard } from './checklist-card'
import { LargeTitle, Section, haptic } from './ios'

type Checks = {
  isDone: (dateKey: string, item: string) => boolean
  streak: (dateKey: string, item: string) => number
  toggle: (dateKey: string, item: string) => void
}

/** One tappable day: a round tick with the date under it. Future days are locked. */
function DayDot({ label, sub, done, today, future, color, onTap }: { label: string; sub: string; done: boolean; today: boolean; future: boolean; color: string; onTap: () => void }) {
  return (
    <motion.button
      whileTap={future ? undefined : { scale: 0.9 }}
      disabled={future}
      role="checkbox"
      aria-checked={done}
      aria-label={`${sub} ${label}`}
      onClick={() => {
        haptic()
        onTap()
      }}
      className="flex min-w-0 flex-1 flex-col items-center gap-1 disabled:opacity-35"
    >
      <motion.span
        className="grid size-[34px] place-items-center rounded-full border-2 text-[13px] font-bold"
        animate={{ backgroundColor: done ? color : 'rgba(0,0,0,0)', borderColor: done ? color : today ? color : 'rgba(60,60,67,.25)', scale: done ? [1, 1.15, 1] : 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        style={{ color: done ? '#fff' : today ? color : 'var(--label)' }}
      >
        {done ? <Check className="size-4" strokeWidth={3.2} /> : label}
      </motion.span>
      <span className={`text-[11px] ${today ? 'font-semibold' : ''}`} style={{ color: today ? color : 'var(--label-2)' }}>
        {sub}
      </span>
    </motion.button>
  )
}

/** Simbang Gabi: the nine dawn Masses from December 16 to 24, ticked night by night. */
function SimbangGabiCard({ checks, todayKey }: { checks: Checks; todayKey: string }) {
  const today = dateOf(todayKey)
  // January still shows the Christmas just past; the rest of the year shows the coming one.
  const year = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear()
  const nights = Array.from({ length: 9 }, (_, i) => keyOf(new Date(year, 11, 16 + i)))
  const done = nights.filter((k) => checks.isDone(k, SIMBANG_GABI)).length
  const color = CHECK_LOOK[SIMBANG_GABI].color
  const Icon = CHECK_LOOK[SIMBANG_GABI].icon
  const started = todayKey >= nights[0]
  const status = done === 9 ? 'All nine Masses complete. Maligayang Pasko!' : !started ? `Starts December 16` : todayKey > nights[8] ? `${done} of 9 nights` : `${done} of 9 nights · tap tonight's after Mass`

  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: color }}>
          <Icon className="size-[18px]" strokeWidth={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-tight">Simbang Gabi</span>
          <span className="mt-0.5 block text-[14px] text-[var(--label-2)]">{status}</span>
        </span>
        <span className="text-[22px] font-bold tabular-nums" style={{ color }}>
          {done}/9
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/[.06]">
        <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${(done / 9) * 100}%` }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
      </div>
      <div className="mt-4 flex gap-1">
        {nights.map((k, i) => (
          <DayDot key={k} label={String(16 + i)} sub={new Date(year, 11, 16 + i).toLocaleDateString('en-US', { weekday: 'short' })} done={checks.isDone(k, SIMBANG_GABI)} today={k === todayKey} future={k > todayKey} color={color} onTap={() => checks.toggle(k, SIMBANG_GABI)} />
        ))}
      </div>
    </div>
  )
}

/** The last seven days for one habit, so a missed tick can be filled in later. */
function WeekStrip({ checks, todayKey, item }: { checks: Checks; todayKey: string; item: string }) {
  const today = dateOf(todayKey)
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today)
    d.setDate(d.getDate() - (6 - i))
    return d
  })
  const count = days.filter((d) => checks.isDone(keyOf(d), item)).length
  const color = CHECK_LOOK[item]?.color ?? '#34c759'
  return (
    <div className="px-4 pt-1 pb-4">
      <p className="mb-2.5 text-[13px] text-[var(--label-2)]">
        Last 7 days · <span className="font-semibold text-[var(--label)]">{count} of 7</span>
      </p>
      <div className="flex gap-1">
        {days.map((d) => {
          const k = keyOf(d)
          return (
            <DayDot
              key={k}
              label={String(d.getDate())}
              sub={k === todayKey ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' })}
              done={checks.isDone(k, item)}
              today={k === todayKey}
              future={false}
              color={color}
              onTap={() => checks.toggle(k, item)}
            />
          )
        })}
      </div>
    </div>
  )
}

/** Habits: faith and fitness, one tick a day. */
export function HabitsView({
  checks,
  todayKey,
  steps,
  profile,
  onSurvey,
  onStepsSetup,
  sleep,
  onAddSleep,
  onRemoveSleep,
  onLogSleep,
  syncedAt,
  achievements,
  journalSleep,
}: {
  journalSleep?: Record<string, number>
  achievements?: React.ReactNode
  syncedAt: number | null
  sleep: SleepSession[]
  onAddSleep: (start: number, end: number) => void
  onRemoveSleep: (id: string) => void
  onLogSleep: () => void
  checks: Checks
  todayKey: string
  steps: Record<string, number>
  profile: FitnessProfile | null
  onSurvey: () => void
  onStepsSetup: () => void
}) {
  const row = {
    isDone: (id: string) => checks.isDone(todayKey, id),
    streak: (id: string) => checks.streak(todayKey, id),
    onToggle: (id: string) => checks.toggle(todayKey, id),
  }
  const ENERGIES: Energy[] = ['low', 'ok', 'high']
  const energy = ENERGIES.find((e) => checks.isDone(todayKey, `energy:${e}`))
  const setEnergy = (e: Energy) => {
    for (const x of ENERGIES) if (checks.isDone(todayKey, `energy:${x}`) !== (x === e)) checks.toggle(todayKey, `energy:${x}`)
  }
  return (
    <div className="space-y-6">
      <LargeTitle eyebrow="Rest, faith and fitness, one day at a time" title="Habits" />

      <Section title="This week" footer="Monday to today. Resets every Monday.">
        <WeeklyRecap checks={checks} todayKey={todayKey} steps={steps} stepGoal={profile?.stepGoal ?? 8000} workoutTarget={profile?.days ?? 3} sleep={sleep} journalSleep={journalSleep} />
      </Section>

      {achievements && <Section title="Achievements">{achievements}</Section>}

      <Section title="Sleep" footer="Tap “Going to sleep” in bed and “I’m awake” when you get up, or log it after. Naps count too.">
        <SleepCard sessions={sleep} todayKey={todayKey} onAdd={onAddSleep} onRemove={onRemoveSleep} onLog={onLogSleep} journal={journalSleep} />
      </Section>

      <Section title="Spiritual" footer="Tap a night after you've heard Mass. Missed a tick? You can fill in earlier nights.">
        <SimbangGabiCard checks={checks} todayKey={todayKey} />
      </Section>

      <Section title="Today's Workout" footer={profile ? 'Picked from your survey. A new pick every day, with easier days for recovery.' : undefined}>
        <WorkoutPick profile={profile} todayKey={todayKey} onSurvey={onSurvey} energy={energy} onEnergy={setEnergy} isDone={(id) => checks.isDone(todayKey, id)} toggle={(id) => checks.toggle(todayKey, id)} />
      </Section>

      <Section title="Fitness" footer="Any workout counts: a video, a walk, a class, a home routine.">
        <ChecklistCard items={FITNESS_ITEMS} {...row} />
        <WeekStrip checks={checks} todayKey={todayKey} item="workout" />
        <StepsCard steps={steps} goal={profile?.stepGoal ?? 8000} todayKey={todayKey} onSetup={onStepsSetup} syncedAt={syncedAt} />
      </Section>
    </div>
  )
}
