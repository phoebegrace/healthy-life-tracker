import { Moon, Plus, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import { fmtClock, fmtMins, setSleepingSince, sleepingSince, type SleepSession } from '@/lib/sleep'
import { dateOf, keyOf } from '@/lib/store'
import { haptic } from './ios'
import { Glyph } from '@/components/app/glyph'

const NIGHT = '#5e5ce6'
const NAP = '#ffb340'

export function SleepCard({ sessions, todayKey, onAdd, onRemove, onLog, journal = {} }: { sessions: SleepSession[]; todayKey: string; onAdd: (start: number, end: number) => void; onRemove: (id: string) => void; onLog: () => void; journal?: Record<string, number> }) {
  const [since, setSince] = useState<number | null>(sleepingSince)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!since) return
    const t = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(t)
  }, [since])

  const byDay = (k: string) => sessions.filter((s) => s.dateKey === k)
  const today = byDay(todayKey)
  // Hours picked in the Journal count when the timer wasn't used that day.
  const fromJournal = !today.some((s) => !s.nap) ? journal[todayKey] ?? 0 : 0
  const total = today.reduce((a, s) => a + s.mins, 0) + fromJournal
  const naps = today.filter((s) => s.nap).reduce((a, s) => a + s.mins, 0)
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = dateOf(todayKey)
    d.setDate(d.getDate() - (6 - i))
    const list = byDay(keyOf(d))
    const timed = list.filter((s) => !s.nap).reduce((a, s) => a + s.mins, 0)
    return {
      k: keyOf(d),
      label: i === 6 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3),
      night: timed || (journal[keyOf(d)] ?? 0),
      nap: list.filter((s) => s.nap).reduce((a, s) => a + s.mins, 0),
    }
  })
  const logged = days.filter((d) => d.night + d.nap > 0)
  const avg = logged.length ? logged.reduce((a, d) => a + d.night + d.nap, 0) / logged.length : 0
  const max = Math.max(10 * 60, ...days.map((d) => d.night + d.nap))
  const H = 120

  const toggleSleep = () => {
    haptic()
    if (since) {
      const end = Date.now()
      if (end - since >= 5 * 60000) onAdd(since, end)
      setSleepingSince(null)
      setSince(null)
    } else {
      const now = Date.now()
      setSleepingSince(now)
      setSince(now)
    }
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white" style={{ background: NIGHT }}>
          <Moon className="size-[18px]" strokeWidth={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-tight">Sleep</span>
          <span className="mt-0.5 block text-[14px] text-[var(--label-2)]">{naps ? `Includes ${fmtMins(naps)} of naps` : avg ? `7-day average ${fmtMins(avg)}` : 'Nights and naps both count'}</span>
        </span>
        <span className="text-right">
          <span className="block text-[22px] leading-none font-bold tabular-nums" style={{ color: NIGHT }}>
            {total ? fmtMins(total) : '–'}
          </span>
          <span className="text-[12px] text-[var(--label-2)]">today</span>
        </span>
      </div>

      {since ? (
        <div className="mt-4 rounded-[14px] p-3.5 text-white" style={{ background: `linear-gradient(135deg, ${NIGHT}, #2c2a8a)` }}>
          <p className="text-[14px] opacity-80">Sleeping since {fmtClock(since)}</p>
          <p className="text-[26px] leading-tight font-bold tabular-nums">{fmtMins((Date.now() - since) / 60000)}</p>
          <motion.button whileTap={{ scale: 0.97 }} onClick={toggleSleep} className="mt-2.5 w-full rounded-[11px] bg-white py-2.5 text-[17px] font-semibold" style={{ color: NIGHT }}>
            <Glyph e="☀️" /> I’m awake
          </motion.button>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          <motion.button whileTap={{ scale: 0.97 }} onClick={toggleSleep} className="flex-1 rounded-[12px] py-2.5 text-[16px] font-semibold text-white" style={{ background: NIGHT }}>
            <Glyph e="😴" /> Going to sleep
          </motion.button>
          <motion.button whileTap={{ scale: 0.97 }} onClick={onLog} className="flex items-center gap-1 rounded-[12px] bg-black/[.05] px-4 py-2.5 text-[16px] font-semibold">
            <Plus className="size-4" strokeWidth={2.6} /> Log
          </motion.button>
        </div>
      )}

      {today.length > 0 && (
        <ul className="mt-3 divide-y divide-black/[.06]">
          {today.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2 text-[15px]">
              <span><Glyph e={s.nap ? '☀️' : '🌙'} /></span>
              <span className="flex-1">
                <span className="font-semibold">{s.nap ? 'Nap' : 'Night'}</span>{' '}
                <span className="text-[var(--label-2)]">
                  {fmtClock(s.start)} – {fmtClock(s.end)}
                </span>
              </span>
              <span className="tabular-nums">{fmtMins(s.mins)}</span>
              <button aria-label="Remove" onClick={() => onRemove(s.id)} className="grid size-7 place-items-center rounded-full text-[var(--label-2)] active:bg-black/[.06]">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {(
        <>
          <p className="mt-4 text-[13px] font-semibold text-[var(--label-2)]">Last 7 days</p>
          <div className="relative mt-1">
            {/* 7-hour goal line */}
            <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#34c759]" style={{ bottom: 22 + (420 / max) * H }}>
              <span className="absolute -top-[15px] right-0 text-[10px] font-semibold text-[#34c759]">7h goal</span>
            </div>
            <div className="flex items-end gap-2">
              {days.map((d) => {
                const tot = d.night + d.nap
                return (
                  <div key={d.k} className="flex flex-1 flex-col items-center">
                    <span className="mb-0.5 h-[14px] text-[11px] font-semibold tabular-nums" style={{ color: tot >= 420 ? '#248a3d' : 'var(--label-2)' }}>
                      {tot ? `${Math.floor(tot / 60)}h${tot % 60 ? Math.round(tot % 60) : ''}` : ''}
                    </span>
                    <div className="flex w-full flex-col justify-end overflow-hidden rounded-[7px]" style={{ height: H, background: tot ? undefined : 'rgba(94,92,230,.08)' }}>
                      <motion.div style={{ background: NAP }} initial={{ height: 0 }} animate={{ height: (d.nap / max) * H }} transition={{ duration: 0.5 }} />
                      <motion.div style={{ background: NIGHT }} initial={{ height: 0 }} animate={{ height: (d.night / max) * H }} transition={{ duration: 0.5 }} />
                    </div>
                    <span className={`mt-1 h-[16px] text-[11px] ${d.k === todayKey ? 'font-semibold' : 'text-[var(--label-2)]'}`}>{d.label}</span>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="mt-2 flex gap-3 text-[12px] text-[var(--label-2)]">
            <span>
              <span className="mr-1 inline-block size-2 rounded-full" style={{ background: NIGHT }} />
              Night
            </span>
            <span>
              <span className="mr-1 inline-block size-2 rounded-full" style={{ background: NAP }} />
              Nap
            </span>
          </div>
        </>
      )}
    </div>
  )
}

const toTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export function LogSleepSheet({ open, onOpenChange, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; onSave: (start: number, end: number, nap?: boolean) => void }) {
  const [from, setFrom] = useState('23:00')
  const [to, setTo] = useState('07:00')
  useEffect(() => {
    if (open) {
      const now = new Date()
      setTo(toTime(now))
      setFrom(now.getHours() >= 10 && now.getHours() < 20 ? toTime(new Date(now.getTime() - 60 * 60000)) : '23:00')
    }
  }, [open])

  // Woke up at the most recent "to" time; fell asleep at the "from" before it.
  const range = () => {
    const now = new Date()
    const [th, tm] = to.split(':').map(Number)
    const end = new Date(now)
    end.setHours(th, tm, 0, 0)
    if (end.getTime() > now.getTime() + 60000) end.setDate(end.getDate() - 1)
    const [fh, fm] = from.split(':').map(Number)
    const start = new Date(end)
    start.setHours(fh, fm, 0, 0)
    if (start >= end) start.setDate(start.getDate() - 1)
    return { start: start.getTime(), end: end.getTime() }
  }
  const r = range()
  const mins = (r.end - r.start) / 60000
  const quick = (m: number) => {
    const end = Date.now()
    onSave(end - m * 60000, end, true)
  }

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} snapPoints={['auto']} className="ios-sheet lg:max-w-[480px]" title="Log sleep" description="Nights and naps. Each one adds to the day you woke up.">
      <div className="space-y-5 pb-10">
        <div>
          <p className="mb-2 text-[15px] font-semibold">Just woke from a nap?</p>
          <div className="flex gap-2">
            {[20, 30, 60, 90, 120].map((m) => (
              <motion.button key={m} whileTap={{ scale: 0.94 }} onClick={() => quick(m)} className="flex-1 rounded-full py-2 text-[15px] font-semibold" style={{ background: `${NAP}2e`, color: '#a05a00' }}>
                {fmtMins(m)}
              </motion.button>
            ))}
          </div>
        </div>
        <div className="rounded-[14px] bg-black/[.04] p-3.5">
          <div className="flex gap-3">
            <label className="flex-1">
              <span className="block text-[13px] text-[var(--label-2)]">Fell asleep</span>
              <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 w-full rounded-[10px] bg-white px-3 py-2 text-[17px]" />
            </label>
            <label className="flex-1">
              <span className="block text-[13px] text-[var(--label-2)]">Woke up</span>
              <input type="time" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-[10px] bg-white px-3 py-2 text-[17px]" />
            </label>
          </div>
          <p className="mt-2.5 text-[14px] text-[var(--label-2)]">
            {new Date(r.start).toLocaleDateString('en-US', { weekday: 'short' })} {fmtClock(r.start)} → {new Date(r.end).toLocaleDateString('en-US', { weekday: 'short' })} {fmtClock(r.end)} · <span className="font-semibold text-[var(--label)]">{fmtMins(mins)}</span>
          </p>
        </div>
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={mins < 5}
          onClick={() => {
            haptic()
            onSave(r.start, r.end)
          }}
          className="w-full rounded-[12px] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40"
          style={{ background: NIGHT }}
        >
          Save sleep
        </motion.button>
      </div>
    </BottomSheet>
  )
}
