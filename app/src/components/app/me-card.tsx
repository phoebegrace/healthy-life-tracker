import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { WEEKDAY_SHORT, ageOf, bmiOf, bmiRange, healthyBand, workDaysLabel, workHours, type Me } from '@/lib/me'
import { haptic } from './ios'
import { Glyph } from '@/components/app/glyph'

export type WeightPoint = { dateKey: string; kg: number }

/** "Me" card in Settings: basic details, BMI, weight trend and work schedule. */
export function MeCard({ me, weights, onSave, onLogWeight }: { me: Me | null; weights: WeightPoint[]; onSave: (m: Me) => void; onLogWeight: (kg: number) => void }) {
  const latest = weights.length ? weights[weights.length - 1].kg : null
  const [editing, setEditing] = useState(!me)
  const [d, setD] = useState<Me>(me ?? {})
  const [kg, setKg] = useState(latest ? String(latest) : '')
  useEffect(() => {
    if (!editing) {
      setD(me ?? {})
      setKg(latest ? String(latest) : '')
    }
  }, [me, latest]) // eslint-disable-line react-hooks/exhaustive-deps

  const age = ageOf(me?.birthday)
  const bmi = bmiOf(me?.height, latest ?? undefined)
  const range = bmi ? bmiRange(bmi) : null
  const work = d.work ?? { days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }

  const save = () => {
    haptic()
    const height = Number(d.height) || undefined
    onSave({ ...d, height, name: d.name?.trim() || undefined, goal: d.goal?.trim() || undefined })
    const w = Number(kg)
    if (w > 20 && w < 300 && w !== latest) onLogWeight(Math.round(w * 10) / 10)
    setEditing(false)
  }

  const field = 'w-full rounded-[10px] bg-black/[.05] px-3 py-2.5 text-[16px] outline-none focus:ring-2 focus:ring-[#007aff]/40'

  return (
    <section>
      <div className="mb-1.5 flex items-end justify-between px-1">
        <h3 className="text-[13px] font-semibold text-[var(--label-2)] uppercase">Me</h3>
        {!editing && (
          <button onClick={() => setEditing(true)} className="text-[15px] font-semibold text-[#007aff]">
            Edit
          </button>
        )}
      </div>
      <div className="rounded-[14px] bg-[var(--card)] p-4">
        {!editing ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="ios-avatar size-12 text-[20px]">{(me?.name ?? '?').slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0">
                <p className="truncate text-[18px] font-semibold">{me?.name || 'You'}</p>
                <p className="text-[14px] text-[var(--label-2)]">
                  {[age != null ? `${age} yrs` : null, me?.height ? `${me.height} cm` : null, latest ? `${latest} kg` : null].filter(Boolean).join(' · ') || 'Add your details'}
                </p>
              </div>
            </div>

            {bmi && range && me?.height && (
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[14px] text-[var(--label-2)]">BMI</span>
                  <span className="text-[14px] font-semibold" style={{ color: range.color }}>
                    {range.label}
                  </span>
                </div>
                <p className="text-[30px] leading-tight font-bold tabular-nums">{bmi}</p>
                <BmiBar bmi={bmi} />
                <p className="mt-1.5 text-[12.5px] text-[var(--label-2)]">
                  Healthy weight for {me.height} cm: {healthyBand(me.height)[0]}–{healthyBand(me.height)[1]} kg. BMI is a rough guide, not a diagnosis.
                </p>
              </div>
            )}

            {weights.length > 1 && <WeightTrend weights={weights} />}

            {me?.work && (
              <div className="flex items-center justify-between rounded-[12px] bg-black/[.04] px-3.5 py-3">
                <span className="text-[15px]"><Glyph e="💼" /> Work</span>
                <span className="text-right text-[15px] font-semibold">
                  {workDaysLabel(me.work.days)} · {workHours(me.work)}
                  {me.work.note && <span className="block text-[12.5px] font-normal text-[var(--label-2)]">{me.work.note}</span>}
                </span>
              </div>
            )}
            {me?.goal && <p className="text-[14px]"><Glyph e="🎯" /> {me.goal}</p>}
            <p className="text-[12.5px] text-[var(--label-2)]">AI uses these for your daily highlights on Home.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-[13px] text-[var(--label-2)]">Name</span>
              <input className={field} value={d.name ?? ''} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Your name" />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-3 block">
                <span className="mb-1 block text-[13px] text-[var(--label-2)]">Birthday</span>
                <input type="date" className={field} value={d.birthday ?? ''} onChange={(e) => setD({ ...d, birthday: e.target.value || undefined })} />
              </label>
              <label className="col-span-1 block">
                <span className="mb-1 block text-[13px] text-[var(--label-2)]">Height (cm)</span>
                <input inputMode="decimal" className={field} value={d.height ?? ''} onChange={(e) => setD({ ...d, height: (e.target.value.replace(/[^\d.]/g, '') as unknown as number) || undefined })} placeholder="e.g. 156" />
              </label>
              <label className="col-span-1 block">
                <span className="mb-1 block text-[13px] text-[var(--label-2)]">Weight (kg)</span>
                <input inputMode="decimal" className={field} value={kg} onChange={(e) => setKg(e.target.value.replace(/[^\d.]/g, ''))} placeholder="e.g. 49" />
              </label>
              <div className="col-span-1 flex flex-col justify-end">
                <span className="mb-1 block text-[13px] text-[var(--label-2)]">BMI</span>
                <span className="rounded-[10px] bg-black/[.03] px-3 py-2.5 text-[16px] font-semibold tabular-nums">{bmiOf(Number(d.height), Number(kg)) ?? '–'}</span>
              </div>
            </div>
            <label className="block">
              <span className="mb-1 block text-[13px] text-[var(--label-2)]">Goal (optional)</span>
              <input className={field} value={d.goal ?? ''} onChange={(e) => setD({ ...d, goal: e.target.value })} placeholder="e.g. toned tummy, better sleep" />
            </label>

            <div className="rounded-[12px] bg-black/[.03] p-3">
              <p className="mb-2 text-[15px] font-semibold"><Glyph e="💼" /> Work schedule</p>
              <div className="flex gap-1">
                {WEEKDAY_SHORT.map((w, i) => {
                  const on = work.days.includes(i)
                  return (
                    <button
                      key={w}
                      onClick={() => setD({ ...d, work: { ...work, days: on ? work.days.filter((x) => x !== i) : [...work.days, i] } })}
                      className={`flex-1 rounded-[8px] py-2 text-[13px] font-semibold ${on ? 'bg-[#007aff] text-white' : 'bg-black/[.05]'}`}
                      aria-pressed={on}
                    >
                      {w.slice(0, 2)}
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[13px] text-[var(--label-2)]">Starts</span>
                  <input type="time" className={field} value={work.start} onChange={(e) => e.target.value && setD({ ...d, work: { ...work, start: e.target.value } })} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[13px] text-[var(--label-2)]">Ends</span>
                  <input type="time" className={field} value={work.end} onChange={(e) => e.target.value && setD({ ...d, work: { ...work, end: e.target.value } })} />
                </label>
              </div>
              <label className="mt-2 flex items-center justify-between gap-3 rounded-[10px] bg-black/[.05] px-3 py-2">
                <span className="text-[15px]">
                  Flexible hours
                  <span className="block text-[12.5px] text-[var(--label-2)]">Extra hours you can do any time of day</span>
                </span>
                <input
                  inputMode="decimal"
                  aria-label="Flexible hours"
                  defaultValue={work.flex ?? ''}
                  onChange={(e) => {
                    e.target.value = e.target.value.replace(/,/g, '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
                    setD({ ...d, work: { ...work, flex: Number(e.target.value) || undefined } })
                  }}
                  placeholder="0"
                  className="w-[60px] rounded-[8px] bg-white px-2 py-1.5 text-center text-[16px] outline-none"
                />
              </label>
              <input className={`${field} mt-2`} value={work.note ?? ''} onChange={(e) => setD({ ...d, work: { ...work, note: e.target.value || undefined } })} placeholder="Note (e.g. WFH, night shift, Lunatik)" />
              {d.work && (
                <button onClick={() => setD({ ...d, work: undefined })} className="mt-2 text-[13px] text-[#ff3b30]">
                  Remove work schedule
                </button>
              )}
              {!d.work && <p className="mt-2 text-[12.5px] text-[var(--label-2)]">Tap a day or time to set it.</p>}
            </div>

            <div className="flex gap-2">
              {me && (
                <button onClick={() => setEditing(false)} className="flex-1 rounded-[12px] bg-black/[.05] py-3 text-[16px] font-semibold">
                  Cancel
                </button>
              )}
              <motion.button whileTap={{ scale: 0.97 }} onClick={save} className="flex-[2] rounded-[12px] bg-[#007aff] py-3 text-[16px] font-semibold text-white">
                Save
              </motion.button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function BmiBar({ bmi }: { bmi: number }) {
  // 15 to 35 across the bar.
  const pos = Math.min(100, Math.max(0, ((bmi - 15) / 20) * 100))
  const seg = (a: number, b: number) => `${((b - a) / 20) * 100}%`
  return (
    <div className="relative mt-2">
      <div className="flex h-2 overflow-hidden rounded-full">
        <span style={{ width: seg(15, 18.5), background: '#5ac8fa' }} />
        <span style={{ width: seg(18.5, 25), background: '#34c759' }} />
        <span style={{ width: seg(25, 30), background: '#ff9500' }} />
        <span style={{ width: seg(30, 35), background: '#ff3b30' }} />
      </div>
      <motion.span className="absolute -top-1 size-4 -translate-x-1/2 rounded-full border-[3px] border-white bg-black shadow" initial={{ left: '0%' }} animate={{ left: `${pos}%` }} />
      <div className="mt-1 flex justify-between text-[11px] text-[var(--label-2)] tabular-nums">
        <span>15</span>
        <span>18.5</span>
        <span>25</span>
        <span>30</span>
        <span>35</span>
      </div>
    </div>
  )
}

function WeightTrend({ weights }: { weights: WeightPoint[] }) {
  const pts = weights.slice(-12)
  const min = Math.min(...pts.map((p) => p.kg)) - 0.5
  const max = Math.max(...pts.map((p) => p.kg)) + 0.5
  const W = 300
  const H = 60
  const xy = pts.map((p, i) => [pts.length === 1 ? W / 2 : (i / (pts.length - 1)) * W, H - ((p.kg - min) / (max - min || 1)) * H] as const)
  const diff = Math.round((pts[pts.length - 1].kg - pts[0].kg) * 10) / 10
  const label = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[14px] text-[var(--label-2)]">Weight trend</span>
        <span className="text-[13px] font-semibold text-[var(--label-2)]">
          {diff === 0 ? 'Steady' : `${diff > 0 ? '+' : ''}${diff} kg`} since {label(pts[0].dateKey)}
        </span>
      </div>
      <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} className="mt-1 h-[64px] w-full" preserveAspectRatio="none" aria-label="Weight trend">
        <polyline points={xy.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="#007aff" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3" fill="#007aff" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </div>
  )
}
