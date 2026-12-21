import { Check, Footprints, RefreshCw, SlidersHorizontal, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import { fmt } from '@/lib/meals'
import { dateOf, keyOf } from '@/lib/store'
import { DEFAULT_PROFILE, SURVEY, dayPlan, movesFor, picksFor, type Energy, type FitnessProfile } from '@/lib/workouts'
import { haptic } from './ios'
import { Glyph } from '@/components/app/glyph'

const STEPS_COLOR = '#ff9500'

/* ───────── steps ───────── */

function Ring({ value, goal, color }: { value: number; goal: number; color: string }) {
  const r = 30
  const c = 2 * Math.PI * r
  const pct = Math.min(1, goal ? value / goal : 0)
  return (
    <svg viewBox="0 0 76 76" className="size-[76px] shrink-0 -rotate-90">
      <circle cx="38" cy="38" r={r} fill="none" stroke={color} strokeOpacity={0.16} strokeWidth="9" />
      <motion.circle cx="38" cy="38" r={r} fill="none" stroke={pct >= 1 ? '#34c759' : color} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
    </svg>
  )
}

function syncedText(t: number | null, now = Date.now()) {
  if (!t) return { text: 'Not synced yet', fresh: false }
  const d = new Date(t)
  const today = new Date(now).toDateString() === d.toDateString()
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (today) return { text: `Synced today at ${time}`, fresh: true }
  const y = new Date(now)
  y.setDate(y.getDate() - 1)
  if (y.toDateString() === d.toDateString()) return { text: `Last synced yesterday at ${time}`, fresh: false }
  return { text: `Last synced ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`, fresh: false }
}

export function StepsCard({ steps, goal, todayKey, onSetup, syncedAt }: { steps: Record<string, number>; goal: number; todayKey: string; onSetup: () => void; syncedAt: number | null }) {
  const today = steps[todayKey] ?? 0
  const left = Math.max(0, goal - today)
  const sync = syncedText(syncedAt)
  const any = Object.values(steps).some((n) => n > 0)
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = dateOf(todayKey)
    d.setDate(d.getDate() - (6 - i))
    return { k: keyOf(d), label: i === 6 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'narrow' }), n: steps[keyOf(d)] ?? 0 }
  })
  const max = Math.max(goal, ...days.map((d) => d.n))
  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: STEPS_COLOR }}>
          <Footprints className="size-[18px]" strokeWidth={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-tight">Steps</span>
          <span className="mt-0.5 block text-[14px] text-[var(--label-2)]">{any ? `Goal ${fmt(goal)} a day` : 'From Apple Health on your iPhone'}</span>
        </span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <div className="relative">
          <Ring value={today} goal={goal} color={STEPS_COLOR} />
          <span className="absolute inset-0 grid place-items-center text-[13px] font-bold tabular-nums">{Math.min(100, Math.round((today / goal) * 100))}%</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[26px] leading-none font-bold tabular-nums" style={{ color: STEPS_COLOR }}>
            {fmt(today)}
          </p>
          <p className="mt-1 text-[15px]">{left ? `${fmt(left)} steps to go` : 'Goal reached '}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[var(--label-2)]">
            <span className="inline-block size-2 rounded-full" style={{ background: sync.fresh ? '#34c759' : '#ff9500' }} />
            {sync.text}
          </p>
        </div>
      </div>
      {any ? (
        <div className="mt-4 flex h-[86px] items-end gap-2">
          {days.map((d) => (
            <div key={d.k} className="flex flex-1 flex-col items-center gap-1">
              <motion.div
                className="w-full rounded-[6px]"
                style={{ background: d.n >= goal ? '#34c759' : STEPS_COLOR, opacity: d.n ? 1 : 0.18 }}
                initial={{ height: 4 }}
                animate={{ height: Math.max(4, (d.n / max) * 64) }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
              <span className={`text-[11px] ${d.k === todayKey ? 'font-semibold text-[var(--label)]' : 'text-[var(--label-2)]'}`}>{d.label}</span>
            </div>
          ))}
        </div>
      ) : null}
      <button onClick={onSetup} className="mt-3 text-[15px] text-[#007aff]">
        {any ? 'How step sync works' : 'Connect Apple Health steps'}
      </button>
    </div>
  )
}

export function StepsSetupSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const url = 'https://phoebegrace.github.io/healthy-life-tracker/?steps='
  const steps = [
    ['Open the Shortcuts app', 'Tap + to make a new shortcut and name it “Send Steps”.'],
    ['Add “Find Health Samples”', 'Type: Steps. Filter: Start Date is Today. Then add “Calculate Statistics” → Sum.'],
    ['Add “Open URLs”', `Set the URL to ${url} and right after it insert the Statistics result.`],
    ['Run it once', 'Allow Health access. Life Journal opens and shows “Steps synced”.'],
    ['Make it automatic', 'Automation tab → + → Time of Day (e.g. 9:00 PM, daily) → Run Immediately → Send Steps.'],
  ]
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} snapPoints={[0.9]} className="ios-sheet lg:max-w-[540px]" title="Steps from Apple Health" description="Web apps can't read Health directly, so a tiny Shortcut sends today's steps in.">
      <ol className="space-y-3 pb-10">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3 rounded-[14px] bg-black/[.04] p-3.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#ff9500] text-[14px] font-bold text-white">{i + 1}</span>
            <span>
              <span className="block text-[16px] font-semibold">{t}</span>
              <span className="block text-[14px] leading-snug break-words text-[var(--label-2)]">{d}</span>
            </span>
          </li>
        ))}
        <li className="px-1 text-[13px] leading-snug text-[var(--label-2)]">Steps are saved to your account and show here, in the Journal, and on your widget. Running it again later in the day just updates the number.</li>
      </ol>
    </BottomSheet>
  )
}

/* ───────── today's workout ───────── */

const moveId = (name: string) => `move:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

const ENERGY_OPTS: { v: Energy; label: string }[] = [
  { v: 'low', label: 'Low' },
  { v: 'ok', label: 'Okay' },
  { v: 'high', label: 'High' },
]

export function WorkoutPick({ profile, todayKey, onSurvey, energy, onEnergy, isDone, toggle }: { profile: FitnessProfile | null; todayKey: string; onSurvey: () => void; energy?: Energy; onEnergy: (e: Energy) => void; isDone: (id: string) => boolean; toggle: (id: string) => void }) {
  const [offset, setOffset] = useState(0)
  useEffect(() => setOffset(0), [energy])
  if (!profile) {
    return (
      <div className="p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-[#5856d6] text-white">
            <Sparkles className="size-[18px]" strokeWidth={2.2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] leading-tight font-semibold">Workouts picked for you</span>
            <span className="mt-1 block text-[14px] leading-snug text-[var(--label-2)]">Answer 8 quick questions and get a follow-along video every day, matched to your goals, time and gear.</span>
          </span>
        </div>
        <motion.button whileTap={{ scale: 0.97 }} onClick={onSurvey} className="mt-4 w-full rounded-[12px] bg-[#5856d6] py-3 text-[17px] font-semibold text-white">
          Take the 1-minute survey
        </motion.button>
      </div>
    )
  }
  const date = dateOf(todayKey)
  const plan = dayPlan(profile, date, energy)
  const picks = picksFor(profile, date, energy)
  const pick = picks[offset % picks.length]
  const moves = movesFor(profile, date, energy)
  if (!pick) return <p className="p-4 text-[15px] text-[var(--label-2)]">No video fits those answers. Try changing your survey.</p>
  const v = pick.video
  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5">
        <span className="rounded-full bg-[#5856d6]/12 px-2.5 py-1 text-[13px] font-semibold text-[#5856d6]">{plan.label}</span>
        <button onClick={onSurvey} className="flex items-center gap-1 text-[14px] text-[#007aff]">
          <SlidersHorizontal className="size-4" /> Edit survey
        </button>
      </div>
      <div className="mx-4 mb-3 flex flex-wrap items-center gap-2">
        <span className="w-full text-[13px] text-[var(--label-2)]">How’s your energy today? Picks change with it.</span>
        {ENERGY_OPTS.map((o) => (
          <motion.button
            key={o.v}
            whileTap={{ scale: 0.94 }}
            role="radio"
            aria-checked={energy === o.v}
            onClick={() => {
              haptic(5)
              onEnergy(o.v)
            }}
            className={`rounded-full px-3.5 py-1.5 text-[15px] whitespace-nowrap ${energy === o.v ? 'bg-[#5856d6] font-semibold text-white' : 'bg-black/[.05]'}`}
          >
            {o.label}
          </motion.button>
        ))}
      </div>
      <div className="relative mx-4 aspect-video overflow-hidden rounded-[14px] bg-black">
        <iframe
          key={v.id}
          src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0&modestbranding=1&playsinline=1`}
          title={v.title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="absolute inset-0 size-full"
        />
      </div>
      <div className="px-4 pt-3 pb-1">
        <p className="text-[17px] leading-snug font-semibold">{v.title}</p>
        <p className="mt-0.5 text-[14px] text-[var(--label-2)]">
          {v.channel} · {v.mins} min · {v.equip === 'none' ? 'no equipment' : v.equip === 'band' ? 'resistance band' : v.equip === 'rope' ? 'jump rope' : 'dumbbells'}
          {v.lowImpact ? ' · low impact' : ''}
        </p>
        <p className="mt-2 text-[15px] leading-snug">{pick.why}</p>
        <button
          onClick={() => {
            haptic()
            setOffset((o) => o + 1)
          }}
          className="mt-2.5 flex items-center gap-1.5 text-[15px] text-[#007aff]"
        >
          <RefreshCw className="size-4" /> Show me another ({(offset % picks.length) + 1} of {picks.length})
        </button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          role="checkbox"
          aria-checked={isDone('workout')}
          onClick={() => {
            haptic()
            toggle('workout')
          }}
          className={`mt-3 flex w-full items-center justify-center gap-2 rounded-[12px] py-3 text-[17px] font-semibold ${isDone('workout') ? 'bg-[#34c759] text-white' : 'bg-[#5856d6]/10 text-[#5856d6]'}`}
        >
          {isDone('workout') ? 'Workout done today' : 'I did this workout'}
        </motion.button>
      </div>
      {moves.length > 0 && (
        <div className="mx-4 mt-3 mb-4 rounded-[14px] bg-black/[.035] p-3.5">
          <p className="mb-2 text-[13px] font-semibold tracking-wide text-[var(--label-2)] uppercase">
            No video? Do these moves · {moves.filter((m) => isDone(moveId(m.name))).length}/{moves.length}
          </p>
          <ul className="space-y-1">
            {moves.map((m) => {
              const done = isDone(moveId(m.name))
              return (
                <li key={m.name}>
                  <button
                    role="checkbox"
                    aria-checked={done}
                    onClick={() => {
                      haptic(5)
                      toggle(moveId(m.name))
                      // Finishing every move counts as today's workout.
                      const after = moves.filter((x) => (x.name === m.name ? !done : isDone(moveId(x.name)))).length
                      if (after === moves.length && !isDone('workout')) toggle('workout')
                    }}
                    className="flex w-full items-start gap-2.5 py-1.5 text-left"
                  >
                    <motion.span className="mt-0.5 grid size-[22px] shrink-0 place-items-center rounded-full border-2" animate={{ backgroundColor: done ? '#5856d6' : 'rgba(0,0,0,0)', borderColor: done ? '#5856d6' : 'rgba(60,60,67,.3)' }}>
                      {done && <Check className="size-3 text-white" strokeWidth={3.6} />}
                    </motion.span>
                    <span className="text-[15px] leading-snug">
                      <span className={`font-semibold ${done ? 'text-[var(--label-2)] line-through' : ''}`}>{m.name}</span> <span className="text-[var(--label-2)]">· {m.dose}</span>
                      <span className="block text-[13px] text-[var(--label-2)]">{m.tip}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

/* ───────── survey ───────── */

export function Q<T extends string | number>({ n, title, hint, options, value, multi, onChange, accent = '#5856d6' }: { accent?: string; n: number; title: string; hint?: string; options: readonly { v: T; label: string; emoji?: string }[]; value: T | T[]; multi?: boolean; onChange: (v: T | T[]) => void }) {
  const has = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v)
  return (
    <div>
      <p className="text-[17px] font-semibold">
        <span className="mr-1.5" style={{ color: accent }}>{n}.</span>
        {title}
      </p>
      {hint && <p className="mt-0.5 text-[14px] text-[var(--label-2)]">{hint}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((o) => (
          <motion.button
            key={String(o.v)}
            whileTap={{ scale: 0.94 }}
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={has(o.v)}
            onClick={() => {
              haptic(5)
              if (!multi) return onChange(o.v)
              const arr = value as T[]
              onChange(arr.includes(o.v) ? arr.filter((x) => x !== o.v) : [...arr, o.v])
            }}
            className={`rounded-full px-3.5 py-2 text-[15px] transition-colors ${has(o.v) ? 'font-semibold text-white' : 'bg-black/[.05]'}`}
            style={has(o.v) ? { background: accent } : undefined}
          >
            <Glyph e={o.emoji} className="mr-1" />
            {o.label}
          </motion.button>
        ))}
      </div>
    </div>
  )
}

export function SurveySheet({ open, onOpenChange, profile, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; profile: FitnessProfile | null; onSave: (p: FitnessProfile) => void }) {
  const [p, setP] = useState<FitnessProfile>(profile ?? DEFAULT_PROFILE)
  useEffect(() => {
    if (open) setP(profile ?? DEFAULT_PROFILE)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof FitnessProfile>(k: K) => (v: unknown) => setP((cur) => ({ ...cur, [k]: v }))
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} snapPoints={[0.92]} className="ios-sheet lg:max-w-[560px]" title="Your workout survey" description="So every pick fits you. Change it anytime.">
      <div className="space-y-6 pb-10">
        <Q n={1} title="What are you working towards?" hint="Pick up to three" options={SURVEY.goals} value={p.goals} multi onChange={(v) => set('goals')((v as FitnessProfile['goals']).slice(-3))} />
        <Q n={2} title="How active are you right now?" options={SURVEY.level} value={p.level} onChange={set('level')} />
        <Q n={3} title="How long can you work out?" options={SURVEY.minutes} value={p.minutes} onChange={set('minutes')} />
        <Q n={4} title="What do you have at home?" hint="Pick all that apply" options={SURVEY.equipment} value={p.equipment} multi onChange={(v) => set('equipment')((v as string[]).length ? v : ['none'])} />
        <Q n={5} title="What do you enjoy?" hint="Pick all that apply" options={SURVEY.styles} value={p.styles} multi onChange={set('styles')} />
        <Q n={6} title="Anything to go easy on?" hint="Skip if nothing" options={SURVEY.easy} value={p.easy} multi onChange={set('easy')} />
        <Q n={7} title="How many days a week?" options={SURVEY.days} value={p.days} onChange={set('days')} />
        <Q n={8} title="Daily step goal" options={SURVEY.stepGoal} value={p.stepGoal} onChange={set('stepGoal')} />
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            haptic()
            onSave(p)
          }}
          className="w-full rounded-[12px] bg-[#5856d6] py-3.5 text-[17px] font-semibold text-white"
        >
          Save and show my workout
        </motion.button>
      </div>
    </BottomSheet>
  )
}
