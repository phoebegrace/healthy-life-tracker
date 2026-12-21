import { AnimatePresence, motion } from 'motion/react'
import { useMemo } from 'react'

import { ACHIEVEMENTS, levelName, pointsSummary, type Achievement, type Ctx } from '@/lib/achievements'
import { haptic } from './ios'

const GOLD = '#ff9f0a'

/** Level, points and the badge wall for the Habits tab. */
export function AchievementsCard({ ctx }: { ctx: Ctx }) {
  const s = useMemo(() => pointsSummary(ctx), [ctx])
  return (
    <div className="p-4">
      <div className="flex items-center gap-4">
        <div className="relative size-[68px] shrink-0">
          <svg viewBox="0 0 68 68" className="size-full -rotate-90">
            <circle cx="34" cy="34" r="28" fill="none" stroke={GOLD} strokeOpacity={0.18} strokeWidth="8" />
            <motion.circle cx="34" cy="34" r="28" fill="none" stroke={GOLD} strokeWidth="8" strokeLinecap="round" strokeDasharray={176} initial={{ strokeDashoffset: 176 }} animate={{ strokeDashoffset: 176 * (1 - s.intoLevel / 250) }} transition={{ duration: 0.9 }} />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[13px] leading-none font-bold">
            Lv
            <br />
            {s.level}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[19px] leading-tight font-bold">{levelName(s.level)}</p>
          <p className="text-[14px] text-[var(--label-2)]">
            {s.total.toLocaleString()} points · {250 - s.intoLevel} to level {s.level + 1}
          </p>
          <p className="mt-1 text-[14px]">
            This week <span className="font-semibold text-[#34c759]">+{s.weekEarned}</span>
            {s.weekLost < 0 && <span className="font-semibold text-[#ff3b30]"> {s.weekLost}</span>}
          </p>
        </div>
      </div>

      {(s.yesterday.lost.length > 0 || s.overdue > 0) && (
        <div className="mt-3 rounded-[12px] bg-[#ff3b30]/[.07] px-3 py-2.5 text-[14px] leading-snug">
          <span className="font-semibold">Penalties: </span>
          {[...s.yesterday.lost.map((l) => `${l.label} yesterday ${l.pts}`), ...(s.overdue ? [`${s.overdue} overdue bill${s.overdue > 1 ? 's' : ''} −${s.overdue * 10}`] : [])].join(' · ')}
        </div>
      )}
      {s.today.earned.length > 0 && (
        <p className="mt-2.5 text-[13px] leading-snug text-[var(--label-2)]">
          Today so far: {s.today.earned.map((l) => `${l.label} +${l.pts}`).join(' · ')}
        </p>
      )}

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        {ACHIEVEMENTS.map((a) => (
          <Badge key={a.id} a={a} ctx={ctx} />
        ))}
      </div>
      <p className="mt-3 text-[12px] leading-snug text-[var(--label-2)]">
        Earn points for every habit you tick. Penalties: no sunscreen −5, no skincare −5, under 5h sleep −5, under 4 glasses of water −3, brushing less than twice −3, overdue bill −10. Each badge is +25.
      </p>
    </div>
  )
}

function Badge({ a, ctx }: { a: Achievement; ctx: Ctx }) {
  const [n, of] = a.progress(ctx)
  const done = n >= of
  return (
    <div className="flex flex-col items-center rounded-[14px] px-1.5 py-2.5 text-center" style={{ background: done ? `${GOLD}1f` : 'rgba(0,0,0,.035)' }}>
      <span className="text-[28px]" style={{ filter: done ? undefined : 'grayscale(1)', opacity: done ? 1 : 0.4 }}>
        {a.emoji}
      </span>
      <span className="mt-1 text-[12px] leading-tight font-semibold">{a.title}</span>
      <span className="mt-0.5 text-[11px] leading-tight text-[var(--label-2)]">{done ? 'Unlocked' : of > 1 ? `${of >= 1000 ? n.toLocaleString() : n}/${of >= 1000 ? of.toLocaleString() : of}` : a.desc}</span>
    </div>
  )
}

const CONFETTI = ['#ff2d55', '#ff9f0a', '#ffcc00', '#34c759', '#5ac8fa', '#af52de']

/** Full-screen celebration for a newly unlocked achievement. */
export function UnlockPopup({ a, onClose }: { a: Achievement | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {a && (
        <motion.div className="fixed inset-0 z-[100] grid place-items-center bg-black/45 p-6 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          {Array.from({ length: 36 }, (_, i) => (
            <motion.span
              key={i}
              className="pointer-events-none absolute top-1/3 left-1/2 size-2.5 rounded-[2px]"
              style={{ background: CONFETTI[i % CONFETTI.length] }}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
              animate={{ x: Math.cos((i / 36) * Math.PI * 2) * (120 + (i % 5) * 30), y: Math.sin((i / 36) * Math.PI * 2) * (120 + (i % 4) * 35) + 220, rotate: i * 40, opacity: 0 }}
              transition={{ duration: 1.6 + (i % 3) * 0.3, ease: 'easeOut' }}
            />
          ))}
          <motion.div
            role="dialog"
            aria-label="Achievement unlocked"
            className="relative w-full max-w-[340px] rounded-[28px] bg-white p-6 text-center shadow-2xl"
            initial={{ scale: 0.6, y: 40 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[13px] font-bold tracking-wider uppercase" style={{ color: GOLD }}>
              Achievement unlocked
            </p>
            <motion.p className="my-3 text-[72px] leading-none" initial={{ rotate: -20, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', delay: 0.15 }}>
              {a.emoji}
            </motion.p>
            <p className="text-[24px] leading-tight font-bold">Congratulations!</p>
            <p className="mt-1 text-[19px] font-semibold">{a.title}</p>
            <p className="mt-1.5 text-[15px] text-[var(--label-2)]">{a.desc}</p>
            <p className="mt-2 text-[15px] font-semibold text-[#34c759]">+25 points</p>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                haptic()
                onClose()
              }}
              className="mt-5 w-full rounded-[14px] py-3.5 text-[17px] font-semibold text-white"
              style={{ background: GOLD }}
            >
              Yay! 🎉
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
