import { Droplet, Minus, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { GlassCounter } from '@/components/liquid-glass'
import { WATER_GOAL } from '@/lib/store'
import { burst } from '@/lib/motion'
import { haptic } from './ios'

const ML = 250

/** Water for the day, iOS style: a small glass that fills with a wave, drops that fall in, and a stepper. */
export function WaterCard({ glasses, onChange }: { glasses: number; onChange: (delta: number) => void }) {
  const pct = Math.min(1, glasses / WATER_GOAL)
  const [drops, setDrops] = useState<number[]>([])
  const dropId = useRef(0)
  const prev = useRef(glasses)
  const [celebrate, setCelebrate] = useState(false)
  const glassRef = useRef<HTMLDivElement>(null)
  const reached = glasses >= WATER_GOAL

  useEffect(() => {
    if (prev.current < WATER_GOAL && glasses >= WATER_GOAL) {
      setCelebrate(true)
      if (glassRef.current) burst(glassRef.current)
      const t = setTimeout(() => setCelebrate(false), 1800)
      prev.current = glasses
      return () => clearTimeout(t)
    }
    prev.current = glasses
  }, [glasses])

  const addGlass = () => {
    haptic()
    onChange(1)
    const id = ++dropId.current
    setDrops((d) => [...d, id])
    setTimeout(() => setDrops((d) => d.filter((x) => x !== id)), 900)
  }

  return (
    <div className="flex items-center gap-4 p-4">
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
          <GlassCounter value={glasses} follow className="text-[34px] leading-none font-bold tracking-[-0.02em] text-[#007aff]" />
          <span className="text-[15px] font-semibold text-[var(--label-2)]">of {WATER_GOAL} glasses</span>
        </div>
        <p className="mt-1 text-[14px] text-[var(--label-2)] tabular-nums">
          {glasses * ML} ml · {reached ? 'goal reached' : `${WATER_GOAL - glasses} to go`}
        </p>
      </div>

      <div className="ios-stepper" role="group" aria-label="Glasses of water">
        <button onClick={() => { haptic(); onChange(-1) }} disabled={!glasses} aria-label="Remove a glass">
          <Minus className="size-[18px]" strokeWidth={2.4} />
        </button>
        <span className="ios-stepper-sep" />
        <button onClick={addGlass} aria-label="Add a glass">
          <Plus className="size-[18px]" strokeWidth={2.4} />
        </button>
      </div>
    </div>
  )
}
