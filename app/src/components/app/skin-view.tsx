import { Camera, Check, ChevronDown, Loader2, SlidersHorizontal } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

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
  BODY_AREAS,
  BODY_RULES,
  bodyDue,
  bodyItem,
  concernItem,
  shelfTips,
  tonight,
  weekPlan,
  type Concern,
  type SkinProfile,
  type SkinReading,
  type Step,
} from '@/lib/skincare'
import { dateOf } from '@/lib/store'
import { Q } from './fitness'
import { LargeTitle, Section, haptic } from './ios'
import { Glyph } from '@/components/app/glyph'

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
          {doneCount === steps.length ? 'All done ' : `${doneCount} of ${steps.length} steps`}
        </span>
        {streak > 1 && <span className="text-[13px] text-[var(--label-2)]"><Glyph e="🔥" /> {streak}-day streak</span>}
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
                    <Glyph e={p.emoji} /> {p.brand} {p.name}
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
          <Glyph e={p.emoji} />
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
              {p.careful && <p className="text-[#c93400]"><Glyph e="⚠️" /> {p.careful}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function SkinView({ checks, todayKey, profile, onSurvey, scan, scanning, onScan, signedIn }: { checks: Checks; todayKey: string; profile: SkinProfile | null; onSurvey: () => void; scan: SkinReading | null; scanning: boolean; onScan: (f: File) => void; signedIn: boolean }) {
  const p = profile ?? DEFAULT_SKIN
  const date = dateOf(todayKey)
  const concerns = CONCERNS.filter((c) => checks.isDone(todayKey, concernItem(c.v))).map((c) => c.v)
  const night = tonight(p, date, concerns, scan?.is_face ? scan.tonight : undefined)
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

  const [tab, setTab] = useState<'today' | 'plan' | 'shelf'>('today')
  const [tipsOpen, setTipsOpen] = useState(false)
  const problems = concerns.filter((c) => c !== 'calm')

  return (
    <div className="space-y-5">
      <LargeTitle eyebrow="Your routine, built from your shelf" title="Skin" />
      <div className="mx-4 flex rounded-[10px] bg-black/[.06] p-[3px]" role="tablist">
        {(
          [
            ['today', 'Today'],
            ['plan', 'Plan'],
            ['shelf', 'Shelf'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => { haptic(5); setTab(id) }} className={`relative flex-1 rounded-[8px] py-1.5 text-[15px] font-semibold ${tab === id ? '' : 'text-[var(--label-2)]'}`}>
            {tab === id && <motion.span layoutId="skin-seg" className="absolute inset-0 rounded-[8px] bg-white shadow-[0_2px_6px_rgba(0,0,0,.12)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      {tab === 'today' && (
        <>
          <Section title="Face scan">
            <FaceScan scan={scan} scanning={scanning} onScan={onScan} signedIn={signedIn} checks={checks} dateKey={todayKey} />
          </Section>

          <Section title="How’s your skin today?">
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3.5">
              {CONCERNS.map((c) => {
                const on = concerns.includes(c.v)
                return (
                  <motion.button
                    key={c.v}
                    whileTap={{ scale: 0.94 }}
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => setConcern(c.v)}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-[15px] whitespace-nowrap transition-colors ${on ? 'font-semibold text-white' : 'bg-black/[.05]'}`}
                    style={on ? { background: PINK } : undefined}
                  >
                    <Glyph e={c.emoji} /> {c.label}
                  </motion.button>
                )
              })}
            </div>
            {problems.length > 0 && (
              <div className="border-t border-black/[.06]">
                <button onClick={() => setTipsOpen((o) => !o)} aria-expanded={tipsOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
                  <span className="flex-1 text-[15px]"><Glyph e="💡" /> Tips for {problems.map((c) => CONCERNS.find((x) => x.v === c)?.label.toLowerCase()).join(', ')}</span>
                  <ChevronDown className={`size-4 text-[var(--label-2)] transition-transform ${tipsOpen ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {tipsOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      {problems.map((c) => (
                        <div key={c} className="mx-4 mb-3 rounded-[14px] bg-[#ff2d55]/[.07] p-3.5">
                          <p className="mb-1.5 text-[15px] font-semibold">{ADVICE[c].title}</p>
                          <ul className="space-y-1.5">
                            {ADVICE[c].tips.map((tp) => (
                              <li key={tp} className="flex gap-2 text-[14px] leading-snug">
                                <span className="text-[#ff2d55]">•</span>
                                {tp}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </Section>

          <Section title="Routine" footer={night.reason ? `${night.reason} (Planned: ${NIGHTS[night.planned].label.toLowerCase()}.)` : `Tonight is ${n.label.toLowerCase()}: ${n.blurb}`}>
            <SkinToday checks={checks} dateKey={todayKey} profile={profile} scan={scan} />
          </Section>
        </>
      )}

      {tab === 'plan' && (
        <>
          <Section title="This week’s nights">
            <div className="flex gap-1.5 p-4">
              {week.map((k, i) => {
                const isToday = i === date.getDay()
                return (
                  <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                    <span className={`text-[11px] ${isToday ? 'font-bold' : 'text-[var(--label-2)]'}`}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'][i]}</span>
                    <span className="grid size-[36px] place-items-center rounded-full text-[17px]" style={{ background: `${NIGHTS[k].color}${isToday ? '40' : '1c'}`, outline: isToday ? `2px solid ${NIGHTS[k].color}` : undefined }}>
                      <Glyph e={NIGHTS[k].emoji} />
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 px-4 pb-3.5 text-[12px] text-[var(--label-2)]">
              {(['exfoliate', 'brighten', 'clear', 'recovery'] as const).filter((k) => week.includes(k)).map((k) => (
                <span key={k}>
                  <Glyph e={NIGHTS[k].emoji} /> {NIGHTS[k].label.replace(' night', '')}
                </span>
              ))}
            </div>
          </Section>

          <Section title="Body care" footer="Glycolic for the body, a few nights a week.">
            <BodyCare checks={checks} dateKey={todayKey} />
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
                {shelfTips(profile).map((tp) => (
                  <li key={tp.title} className="px-4 py-3">
                    <p className="text-[16px] font-semibold">{tp.title}</p>
                    <p className="mt-0.5 text-[14px] leading-snug text-[var(--label-2)]">{tp.body}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4">
                <p className="text-[14px] leading-snug text-[var(--label-2)]">5 quick questions about your skin type, sensitivity and goals. Your night plan and tips adjust to the answers.</p>
                <motion.button whileTap={{ scale: 0.97 }} onClick={onSurvey} className="mt-3 w-full rounded-[12px] py-3 text-[17px] font-semibold text-white" style={{ background: PINK }}>
                  Take the skin survey
                </motion.button>
              </div>
            )}
          </Section>

          <Section title="Golden rules" footer="General skincare guidance, not medical advice. For painful, cystic or long-lasting breakouts, see a dermatologist.">
            <ul className="space-y-2 p-4">
              {RULES.map((r) => (
                <li key={r} className="flex gap-2.5 text-[15px] leading-snug">
                  <span style={{ color: PINK }}><Glyph e="✦" /></span>
                  {r}
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}

      {tab === 'shelf' && (
        <Section title="Your shelf" footer="Tap a product to see what it does and what to watch out for.">
          <div className="divide-y divide-black/[.06]">
            {(Object.keys(PRODUCTS) as (keyof typeof PRODUCTS)[]).map((id) => (
              <ShelfItem key={id} id={id} />
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}

function ScanTips({ tips, checks, dateKey }: { tips: string[]; checks: Checks; dateKey: string }) {
  return (
    <ul>
      {tips.map((tip, i) => {
        const id = `scan-tip:${i}`
        const done = checks.isDone(dateKey, id)
        return (
          <li key={i}>
            <button
              role="checkbox"
              aria-checked={done}
              onClick={() => {
                haptic(5)
                checks.toggle(dateKey, id)
              }}
              className="flex w-full items-start gap-2.5 py-1.5 text-left"
            >
              <motion.span className="mt-0.5 grid size-[20px] shrink-0 place-items-center rounded-full border-2" animate={{ backgroundColor: done ? PINK : 'rgba(0,0,0,0)', borderColor: done ? PINK : 'rgba(60,60,67,.3)' }}>
                {done && <Check className="size-3 text-white" strokeWidth={3.6} />}
              </motion.span>
              <span className={`text-[14px] leading-snug ${done ? 'text-[var(--label-2)] line-through' : ''}`}>{tip}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function FaceScan({ scan, scanning, onScan, signedIn, checks, dateKey }: { scan: SkinReading | null; scanning: boolean; onScan: (f: File) => void; signedIn: boolean; checks: Checks; dateKey: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [more, setMore] = useState(false)
  const pick = () => input.current?.click()
  return (
    <div className="p-4">
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onScan(f)
          e.target.value = ''
        }}
      />
      {scanning ? (
        <div className="flex items-center gap-3 py-3">
          <Loader2 className="size-6 animate-spin" style={{ color: PINK }} />
          <span className="text-[16px]">Looking at your skin…</span>
        </div>
      ) : scan && scan.is_face ? (
        <div>
          <button onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex w-full items-start gap-3 text-left">
            <span className="grid size-[40px] shrink-0 place-items-center rounded-[12px] text-[20px]" style={{ background: `${NIGHTS[scan.tonight].color}22` }}>
              <Glyph e={NIGHTS[scan.tonight].emoji} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-[var(--label-2)]">Tonight: {NIGHTS[scan.tonight].label.toLowerCase()}</span>
              <span className={`block text-[15px] leading-snug ${more ? '' : 'line-clamp-2'}`}>{scan.summary}</span>
            </span>
            <ChevronDown className={`mt-1 size-4 shrink-0 text-[var(--label-2)] transition-transform ${more ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence initial={false}>
            {more && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                {!scan.photo_ok && <p className="mt-3 rounded-[10px] bg-[#ff9500]/12 px-3 py-2 text-[14px]"><Glyph e="📸" /> The photo was hard to read, so take this lightly. Try daylight facing a window, no makeup.</p>}
                {scan.observations.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {scan.observations.map((o, i) => (
                      <li key={i} className="text-[14px] leading-snug">
                        <span className="font-semibold">{o.area}:</span> <span className="text-[var(--label-2)]">{o.note}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 rounded-[14px] bg-[#ff2d55]/[.07] p-3">
                  <p className="mb-1 text-[13px] text-[var(--label-2)]">Tips from the scan. Your night checklist follows it.</p>
                  <ScanTips tips={scan.tips} checks={checks} dateKey={dateKey} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {scan.see_derm && <p className="mt-3 rounded-[10px] bg-[#ff3b30]/10 px-3 py-2 text-[14px] leading-snug"><Glyph e="🩺" /> Something here is worth showing a dermatologist, especially if it hurts, spreads or doesn’t settle in a couple of weeks.</p>}
          <button onClick={pick} className="mt-2.5 flex items-center gap-1.5 text-[15px] text-[#007aff]">
            <Camera className="size-4" /> Scan again
          </button>
        </div>
      ) : (
        <div>
          <p className="text-[15px] leading-snug">{scan && !scan.is_face ? 'Couldn’t find a face in that photo. Try a front-facing selfie.' : 'A selfie, and AI picks tonight’s routine from your own products.'}</p>
          <motion.button whileTap={{ scale: 0.97 }} onClick={pick} disabled={!signedIn} className="mt-3 flex w-full items-center justify-center gap-2 rounded-[12px] py-3 text-[17px] font-semibold text-white disabled:opacity-40" style={{ background: PINK }}>
            <Camera className="size-5" /> Scan my face
          </motion.button>
          {!signedIn && <p className="mt-2 text-[13px] text-[var(--label-2)]">Sign in (Settings) to use the face scan.</p>}
        </div>
      )}
    </div>
  )
}

function BodyCare({ checks, dateKey }: { checks: Checks; dateKey: string }) {
  const date = dateOf(dateKey)
  const due = bodyDue(date)
  const [rules, setRules] = useState(false)
  return (
    <div>
      {BODY_AREAS.map((a) => {
        const isDue = due.includes(a)
        const done = checks.isDone(dateKey, bodyItem(a.id))
        return (
          <button
            key={a.id}
            role="checkbox"
            aria-checked={done}
            onClick={() => {
              haptic()
              checks.toggle(dateKey, bodyItem(a.id))
            }}
            className="flex w-full items-start gap-3 border-b border-black/[.06] px-4 py-3 text-left active:bg-black/[.04]"
          >
            <motion.span
              className="mt-0.5 grid size-[26px] shrink-0 place-items-center rounded-full border-2"
              animate={{ backgroundColor: done ? '#ff9f0a' : 'rgba(0,0,0,0)', borderColor: done ? '#ff9f0a' : 'rgba(60,60,67,.3)' }}
            >
              {done && <Check className="size-3.5 text-white" strokeWidth={3.4} />}
            </motion.span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-[16px]">
                <Glyph e={a.emoji} /> {a.label}
                <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${isDue ? 'bg-[#ff9f0a]/15 text-[#c45f00]' : 'bg-black/[.05] text-[var(--label-2)]'}`}>
                  {isDue ? 'Tonight' : a.days.map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(' · ')}
                </span>
              </span>
              <span className="mt-0.5 block text-[14px] leading-snug text-[var(--label-2)]">{a.how}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-[var(--label-2)]"><Glyph e="✨" /> {a.does}</span>
            </span>
          </button>
        )
      })}
      <button onClick={() => setRules((r) => !r)} className="flex w-full items-center justify-between px-4 py-3 text-left text-[15px] text-[#007aff]">
        Safety rules for body glycolic
        <ChevronDown className={`size-4 transition-transform ${rules ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {rules && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-1.5 overflow-hidden px-4 pb-3.5">
            {BODY_RULES.map((r) => (
              <li key={r} className="flex gap-2 text-[14px] leading-snug">
                <span className="text-[#c93400]"><Glyph e="⚠️" /></span>
                {r}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Compact morning and night skincare checklist for the Today tab. */
export function SkinToday({ checks, dateKey, profile, onOpenSkin, scan }: { checks: Checks; dateKey: string; profile: SkinProfile | null; onOpenSkin?: () => void; scan?: SkinReading | null }) {
  const date = dateOf(dateKey)
  const concerns = CONCERNS.filter((c) => checks.isDone(dateKey, concernItem(c.v))).map((c) => c.v)
  const fromScan = scan?.is_face ? scan : null
  const n = NIGHTS[tonight(profile ?? DEFAULT_SKIN, date, concerns, fromScan?.tonight).kind]
  const [open, setOpen] = useState<'am' | 'pm' | 'scan' | null>(() => (new Date().getHours() < 14 ? 'am' : 'pm'))
  const rows = [
    { slot: 'am' as const, icon: '☀️', title: 'Morning', steps: AM_ROUTINE, color: '#ff9500' },
    { slot: 'pm' as const, icon: '🌙', title: `Night · ${n.label.replace(' night', '')}`, steps: n.steps, color: n.color },
  ]
  return (
    <div>
      {rows.map((r, i) => {
        const done = r.steps.filter((s) => checks.isDone(dateKey, `skin-${r.slot}:${s.product}`)).length
        const all = done === r.steps.length
        return (
          <div key={r.slot} className={i ? 'border-t border-black/[.06]' : ''}>
            <button onClick={() => setOpen(open === r.slot ? null : r.slot)} aria-expanded={open === r.slot} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
              <span className="flex flex-1 items-center gap-2 text-[17px]"><Glyph e={r.icon} /> {r.title}</span>
              <span className="text-[15px] font-semibold tabular-nums" style={{ color: all ? '#34c759' : 'var(--label-2)' }}>
                {all ? 'Done ' : `${done}/${r.steps.length}`}
              </span>
              <ChevronDown className={`size-4 text-[var(--label-2)] transition-transform ${open === r.slot ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence initial={false}>
              {open === r.slot && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="-mt-2">
                    <Routine steps={r.steps} slot={r.slot} checks={checks} todayKey={dateKey} color={r.color} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
      {fromScan && fromScan.tips.length > 0 && (
        <div className="border-t border-black/[.06]">
          <button onClick={() => setOpen(open === 'scan' ? null : 'scan')} aria-expanded={open === 'scan'} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
            <span className="flex-1 text-[17px]"><Glyph e="📸" /> Face scan tips</span>
            <span className="text-[15px] font-semibold text-[var(--label-2)] tabular-nums">
              {fromScan.tips.filter((_, i) => checks.isDone(dateKey, `scan-tip:${i}`)).length}/{fromScan.tips.length}
            </span>
            <ChevronDown className={`size-4 text-[var(--label-2)] transition-transform ${open === 'scan' ? 'rotate-180' : ''}`} />
          </button>
          <AnimatePresence initial={false}>
            {open === 'scan' && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="px-4 pb-3">
                  <p className="mb-1 text-[13px] leading-snug text-[var(--label-2)]">{fromScan.summary}</p>
                  <ScanTips tips={fromScan.tips} checks={checks} dateKey={dateKey} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {bodyDue(date).length > 0 && (
        <div className="border-t border-black/[.06] px-4 py-3">
          <p className="text-[17px]"><Glyph e="🧴" /> Body tonight</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {bodyDue(date).map((a) => {
              const done = checks.isDone(dateKey, bodyItem(a.id))
              return (
                <motion.button
                  key={a.id}
                  whileTap={{ scale: 0.94 }}
                  role="checkbox"
                  aria-checked={done}
                  onClick={() => {
                    haptic()
                    checks.toggle(dateKey, bodyItem(a.id))
                  }}
                  className={`rounded-full px-3.5 py-2 text-[15px] ${done ? 'bg-[#ff9f0a] font-semibold text-white' : 'bg-black/[.05]'}`}
                >
                  {done ? '' : ''}
                  <Glyph e={a.emoji} /> {a.label} glycolic
                </motion.button>
              )
            })}
          </div>
        </div>
      )}
      {onOpenSkin && (
        <button onClick={onOpenSkin} className="w-full border-t border-black/[.06] px-4 py-3 text-left text-[15px] text-[#007aff]">
          Skin check, face scan and tips →
        </button>
      )}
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
