import { Droplet, GlassWater, Undo2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'

import { GlassCounter } from '@/components/liquid-glass'
import { WATER_GOAL } from '@/lib/store'
import { burst } from '@/lib/motion'
import { haptic } from './ios'

const ML = 250

/** 2.5 → "2½", 3 → "3". */
export const glassesText = (n: number) => `${Math.floor(n) || (n % 1 ? '' : '0')}${n % 1 ? '½' : ''}`

/** Water for the day, iOS style: a small glass that fills with a wave, drops that fall in, and a stepper. */
export function WaterCard({ glasses, onChange }: { glasses: number; onChange: (delta: number) => void }) {
  const pct = Math.min(1, glasses / WATER_GOAL)
  const [drops, setDrops] = useState<number[]>([])
  const dropId = useRef(0)
  const [celebrate, setCelebrate] = useState(false)
  const glassRef = useRef<HTMLDivElement>(null)
  const reached = glasses >= WATER_GOAL

  const addGlass = (amount = 1) => {
    haptic()
    onChange(amount)
    // Celebrate only when this tap reaches the goal (not when saved water loads).
    if (glasses < WATER_GOAL && glasses + amount >= WATER_GOAL) {
      setCelebrate(true)
      setTimeout(() => glassRef.current && burst(glassRef.current), 250)
      setTimeout(() => setCelebrate(false), 1800)
    }
    const id = ++dropId.current
    setDrops((d) => [...d, id])
    setTimeout(() => setDrops((d) => d.filter((x) => x !== id)), 900)
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
      <div className="relative shrink-0">
        <AnimatePresence>
          {drops.map((id) => (
            <motion.span
              key={id}
              className="absolute left-1/2 z-10 text-[#007aff]"
              initial={{ y: -34, x: '-50%', opacity: 0, scale: 0.6 }}
              animate={{ y: 40, opacity: [0, 1, 1, 0], scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.65, ease: [0.5, 0, 0.75, 0] }}
            >
              <Droplet className="size-4 fill-current" />
            </motion.span>
          ))}
        </AnimatePresence>
        <div ref={glassRef} className="water-glass water-glass-sm">
          <motion.div className="water-fill" initial={false} animate={{ height: `${Math.max(pct * 100, glasses ? 8 : 0)}%`, opacity: glasses ? 1 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
            <span className="water-wave" />
            <span className="water-wave water-wave-2" />
            <span className="water-bubble" style={{ left: '30%', animationDelay: '0s' }} />
            <span className="water-bubble" style={{ left: '60%', animationDelay: '1.4s' }} />
          </motion.div>
        </div>
        <AnimatePresence>
          {celebrate && (
            <motion.span initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, y: -10 }} exit={{ opacity: 0, y: -20 }} className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-full bg-[#007aff] px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-white">
              Goal!
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1">
          <span className="flex items-baseline text-[#007aff]">
            <GlassCounter value={Math.floor(glasses)} follow className="text-[34px] leading-none font-bold tracking-[-0.02em]" />
            {glasses % 1 !== 0 && <span className="text-[26px] leading-none font-bold">½</span>}
          </span>
          <span className="text-[15px] font-semibold whitespace-nowrap text-[var(--label-2)]">of {WATER_GOAL}</span>
        </div>
        <p className="mt-1 text-[13.5px] whitespace-nowrap text-[var(--label-2)] tabular-nums">
          {Math.round(glasses * ML)} ml · {reached ? 'goal!' : `${glassesText(WATER_GOAL - glasses)} to go`}
        </p>
      </div>

        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={() => { haptic(); onChange(glasses % 1 !== 0 ? -0.5 : -1) }}
          disabled={!glasses}
          aria-label="Undo last water"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-[rgba(118,118,128,0.12)] text-[var(--label-2)] disabled:opacity-40"
        >
          <Undo2 className="size-[17px]" strokeWidth={2.3} />
        </motion.button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => addGlass(0.5)} className="water-add">
          <span className="relative grid size-6 place-items-center">
            <GlassWater className="size-[20px] opacity-40" strokeWidth={2.2} />
            <span className="absolute inset-x-[5px] bottom-[3px] h-[7px] rounded-b-[3px] bg-current" />
          </span>
          Half glass
        </motion.button>
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => addGlass(1)} className="water-add is-full">
          <GlassWater className="size-[20px]" strokeWidth={2.2} />
          Full glass
        </motion.button>
      </div>
    </div>
  )
}
