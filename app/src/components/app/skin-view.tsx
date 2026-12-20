import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import {
  ADVICE,
  AM_ROUTINE,
  CONCERNS,
  DEFAULT_SKIN,
  NIGHTS,
  PRODUCTS,
  RULES,
  SKIN_SURVEY,
  concernItem,
  shelfTips,
  tonight,
  weekPlan,
  type Concern,
  type SkinProfile,
  type Step,
} from '@/lib/skincare'
import { dateOf } from '@/lib/store'
import { Q } from './fitness'
import { LargeTitle, Section, haptic } from './ios'

const PINK = '#ff2d55'

type Checks = {
  isDone: (dateKey: string, item: string) => boolean
  streak: (dateKey: string, item: string) => number
  toggle: (dateKey: string, item: string) => void
}

/** A routine as a tickable list. When the last step is ticked, the whole routine counts as done. */
function Routine({ steps, slot, checks, todayKey, color }: { steps: Step[]; slot: 'am' | 'pm'; checks: Checks; todayKey: string; color: string }) {
  const row = `skin-${slot}`
  const id = (s: Step) => `${row}:${s.product}`
  const doneCount = steps.filter((s) => checks.isDone(todayKey, id(s))).length
  const streak = checks.streak(todayKey, row)
  const tap = (s: Step) => {
    haptic()
    const willBe = !checks.isDone(todayKey, id(s))
    checks.toggle(todayKey, id(s))
    const all = doneCount + (willBe ? 1 : -1) === steps.length
    if (all !== checks.isDone(todayKey, row)) checks.toggle(todayKey, row)
  }
  return (
    <div>
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <span className="text-[14px] font-semibold tabular-nums" style={{ color: doneCount === steps.length ? '#34c759' : 'var(--label-2)' }}>
          {doneCount === steps.length ? 'All done ✓' : `${doneCount} of ${steps.length} steps`}
        </span>
        {streak > 1 && <span className="text-[13px] text-[var(--label-2)]">🔥 {streak}-day streak</span>}
      </div>
      <ol>
        {steps.map((s, i) => {
          const p = PRODUCTS[s.product]
          const done = checks.isDone(todayKey, id(s))
          return (
            <li key={s.product}>
              <button role="checkbox" aria-checked={done} onClick={() => tap(s)} className="flex w-full items-start gap-3 px-4 py-2.5 text-left active:bg-black/[.04]">
                <motion.span
                  className="mt-0.5 grid size-[26px] shrink-0 place-items-center rounded-full border-2"
                  animate={{ backgroundColor: done ? color : 'rgba(0,0,0,0)', borderColor: done ? color : 'rgba(60,60,67,.3)', scale: done ? [1, 1.15, 1] : 1 }}
                  transition={{ duration: 0.28 }}
                >
                  {done ? <Check className="size-3.5 text-white" strokeWidth={3.4} /> : <span className="text-[12px] font-bold text-[var(--label-2)]">{i + 1}</span>}
                </motion.span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[16px] leading-snug ${done ? 'text-[var(--label-2)] line-through' : ''}`}>
                    {p.emoji} {p.brand} {p.name}
                  </span>
                  <span className="block text-[14px] leading-snug text-[var(--label-2)]">{s.how}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function ShelfItem({ id }: { id: keyof typeof PRODUCTS }) {
  const [open, setOpen] = useState(false)
  const p = PRODUCTS[id]
  return (
    <div>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
        <span className="grid size-[34px] shrink-0 place-items-center rounded-[9px] text-[18px]" style={{ background: `${p.color}26` }}>
          {p.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] leading-tight">
            <span className="text-[var(--label-2)]">{p.brand}</span> {p.name}
          </span>
          <span className="mt-0.5 block text-[13px] leading-tight" style={{ color: p.color === '#ffcc00' ? '#b38f00' : p.color }}>
            {p.when}
          </span>
        </span>
        <ChevronDown className={`size-4 shrink-0 text-[var(--label-3,#c7c7cc)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-1.5 px-4 pb-3.5 pl-[62px] text-[14px] leading-snug">
              <p>{p.does}</p>
              {p.careful && <p className="text-[#c93400]">⚠️ {p.careful}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function SkinView({ checks, todayKey, profile, onSurvey }: { checks: Checks; todayKey: string; profile: SkinProfile | null; onSurvey: () => void }) {
  const p = profile ?? DEFAULT_SKIN
  const date = dateOf(todayKey)
  const concerns = CONCERNS.filter((c) => checks.isDone(todayKey, concernItem(c.v))).map((c) => c.v)
  const night = tonight(p, date, concerns)
  const n = NIGHTS[night.kind]
  const week = weekPlan(p)
  const setConcern = (c: Concern) => {
    haptic(5)
    const on = concerns.includes(c)
    checks.toggle(todayKey, concernItem(c))
    // "Feeling good" and a problem can't both be true.
    if (!on && c === 'calm') concerns.filter((x) => x !== 'calm').forEach((x) => checks.toggle(todayKey, concernItem(x)))
    if (!on && c !== 'calm' && concerns.includes('calm')) checks.toggle(todayKey, concernItem('calm'))
  }

  return (
    <div className="space-y-6">
      <LargeTitle eyebrow="Your routine, built from your shelf" title="Skin" />

      <Section title="How’s your skin today?" footer="Tap all that fit. Tonight’s routine and tips change with your answer.">
        <div className="flex flex-wrap gap-2 p-4">
          {CONCERNS.map((c) => {
            const on = concerns.includes(c.v)
            return (
              <motion.button
                key={c.v}
                whileTap={{ scale: 0.94 }}
                role="checkbox"
                aria-checked={on}
                onClick={() => setConcern(c.v)}
                className={`rounded-full px-3.5 py-2 text-[15px] transition-colors ${on ? 'font-semibold text-white' : 'bg-black/[.05]'}`}
                style={on ? { background: PINK } : undefined}
              >
                {c.emoji} {c.label}
              </motion.button>
            )
          })}
        </div>
        <AnimatePresence initial={false}>
          {concerns.map((c) => (
            <motion.div key={c} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="mx-4 mb-3 rounded-[14px] bg-[#ff2d55]/[.07] p-3.5">
                <p className="mb-1.5 text-[16px] font-semibold">{ADVICE[c].title}</p>
                <ul className="space-y-1.5">
                  {ADVICE[c].tips.map((t) => (
                    <li key={t} className="flex gap-2 text-[14px] leading-snug">
                      <span className="text-[#ff2d55]">•</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </Section>

      <Section title="☀️ Morning" footer="Every day. Sunscreen is the step that makes the rest worth it.">
        <Routine steps={AM_ROUTINE} slot="am" checks={checks} todayKey={todayKey} color="#ff9500" />
      </Section>

      <Section title={`🌙 Tonight · ${n.label}`} footer={n.skip}>
        <div className="px-4 pt-3.5">
          <p className="text-[15px] leading-snug">{n.blurb}</p>
          {night.reason && (
            <p className="mt-2 rounded-[10px] bg-[#34c759]/12 px-3 py-2 text-[14px] leading-snug">
              🔄 {night.reason} <span className="text-[var(--label-2)]">(Planned: {NIGHTS[night.planned].label.toLowerCase()}.)</span>
            </p>
          )}
        </div>
        <Routine steps={n.steps} slot="pm" checks={checks} todayKey={todayKey} color={n.color} />
      </Section>

      <Section title="This week’s nights">
        <div className="flex gap-1.5 p-4">
          {week.map((k, i) => {
            const isToday = i === date.getDay()
            return (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className={`text-[11px] ${isToday ? 'font-bold' : 'text-[var(--label-2)]'}`}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'][i]}</span>
                <span className="grid size-[36px] place-items-center rounded-full text-[17px]" style={{ background: `${NIGHTS[k].color}${isToday ? '40' : '1c'}`, outline: isToday ? `2px solid ${NIGHTS[k].color}` : undefined }}>
                  {NIGHTS[k].emoji}
                </span>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 px-4 pb-3.5 text-[12px] text-[var(--label-2)]">
          {(['exfoliate', 'brighten', 'clear', 'recovery'] as const).filter((k) => week.includes(k)).map((k) => (
            <span key={k}>
              {NIGHTS[k].emoji} {NIGHTS[k].label.replace(' night', '')}
            </span>
          ))}
        </div>
      </Section>

      <Section
        title="Picked for you"
        action={
          profile ? (
            <button onClick={onSurvey} className="flex items-center gap-1 text-[15px] text-[#007aff]">
              <SlidersHorizontal className="size-4" /> Edit
            </button>
          ) : undefined
        }
      >
        {profile ? (
          <ul className="divide-y divide-black/[.06]">
            {shelfTips(profile).map((t) => (
              <li key={t.title} className="px-4 py-3">
                <p className="text-[16px] font-semibold">{t.title}</p>
                <p className="mt-0.5 text-[14px] leading-snug text-[var(--label-2)]">{t.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-4">
            <p className="text-[17px] font-semibold">Tailor this to your skin</p>
            <p className="mt-1 text-[14px] leading-snug text-[var(--label-2)]">5 quick questions about your skin type, sensitivity and goals. Your night plan and tips adjust to the answers.</p>
            <motion.button whileTap={{ scale: 0.97 }} onClick={onSurvey} className="mt-3.5 w-full rounded-[12px] py-3 text-[17px] font-semibold text-white" style={{ background: PINK }}>
              Take the skin survey
            </motion.button>
          </div>
        )}
      </Section>

      <Section title="Your shelf" footer="Tap a product to see what it does and what to watch out for.">
        <div className="divide-y divide-black/[.06]">
          {(Object.keys(PRODUCTS) as (keyof typeof PRODUCTS)[]).map((id) => (
            <ShelfItem key={id} id={id} />
          ))}
        </div>
      </Section>

      <Section title="Golden rules" footer="General skincare guidance, not medical advice. For painful, cystic or long-lasting breakouts, see a dermatologist.">
        <ul className="space-y-2 p-4">
          {RULES.map((r) => (
            <li key={r} className="flex gap-2.5 text-[15px] leading-snug">
              <span style={{ color: PINK }}>✦</span>
              {r}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

export function SkinSurveySheet({ open, onOpenChange, profile, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; profile: SkinProfile | null; onSave: (p: SkinProfile) => void }) {
  const [p, setP] = useState<SkinProfile>(profile ?? DEFAULT_SKIN)
  useEffect(() => {
    if (open) setP(profile ?? DEFAULT_SKIN)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof SkinProfile>(k: K) => (v: unknown) => setP((cur) => ({ ...cur, [k]: v }))
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} snapPoints={[0.92]} className="ios-sheet lg:max-w-[560px]" title="Your skin survey" description="So your routine fits your skin. Change it anytime.">
      <div className="space-y-6 pb-10">
        <Q accent={PINK} n={1} title="What’s your skin like by midday?" options={SKIN_SURVEY.type} value={p.type} onChange={set('type')} />
        <Q accent={PINK} n={2} title="Does your skin sting or redden easily?" options={SKIN_SURVEY.sensitive} value={p.sensitive} onChange={set('sensitive')} />
        <Q accent={PINK} n={3} title="What do you want most?" hint="Pick up to three" options={SKIN_SURVEY.goals} value={p.goals} multi onChange={(v) => set('goals')((v as SkinProfile['goals']).slice(-3))} />
        <Q accent={PINK} n={4} title="How much sun do you get?" options={SKIN_SURVEY.sun} value={p.sun} onChange={set('sun')} />
        <Q accent={PINK} n={5} title="How often do pimples show up?" options={SKIN_SURVEY.breakouts} value={p.breakouts} onChange={set('breakouts')} />
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            haptic()
            onSave(p)
          }}
          className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white"
          style={{ background: PINK }}
        >
          Save and update my routine
        </motion.button>
      </div>
    </BottomSheet>
  )
}
