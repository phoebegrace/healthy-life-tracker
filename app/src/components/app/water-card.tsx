import { Droplet, Minus, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { GlassButton, GlassCounter } from '@/components/liquid-glass'
import { WATER_GOAL } from '@/lib/store'
import { Tile } from './tile'

const ML = 250

/** Glasses of water for the day: a glass that fills with a moving wave, drops that fall in, and a rolling count. */
export function WaterCard({ glasses, onChange, className, delay }: { glasses: number; onChange: (delta: number) => void; className?: string; delay?: number }) {
  const pct = Math.min(1, glasses / WATER_GOAL)
  const [drops, setDrops] = useState<number[]>([])
  const dropId = useRef(0)
  const reached = glasses >= WATER_GOAL
  const prev = useRef(glasses)
  const [celebrate, setCelebrate] = useState(false)

  useEffect(() => {
    if (prev.current < WATER_GOAL && glasses >= WATER_GOAL) {
      setCelebrate(true)
      const t = setTimeout(() => setCelebrate(false), 1600)
      prev.current = glasses
      return () => clearTimeout(t)
    }
    prev.current = glasses
  }, [glasses])

  const addGlass = () => {
    onChange(1)
    const id = ++dropId.current
    setDrops((d) => [...d, id])
    setTimeout(() => setDrops((d) => d.filter((x) => x !== id)), 900)
  }

  return (
    <Tile
      className={className}
      title="Water"
      desc={reached ? `Goal reached · ${(glasses * ML) / 1000} L today` : `${WATER_GOAL - glasses} more ${WATER_GOAL - glasses === 1 ? 'glass' : 'glasses'} to ${(WATER_GOAL * ML) / 1000} L`}
      delay={delay}
    >
      <div className="flex w-full flex-col items-center gap-5">
        <div className="flex items-end gap-6">
          {/* The glass */}
          <div className="relative">
            <AnimatePresence>
              {drops.map((id) => (
                <motion.span
                  key={id}
                  className="absolute left-1/2 z-10 text-[var(--accent)]"
                  initial={{ y: -46, x: '-50%', opacity: 0, scale: 0.6 }}
                  animate={{ y: 54, opacity: [0, 1, 1, 0], scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.7, ease: [0.5, 0, 0.75, 0] }}
                >
                  <Droplet className="size-5 fill-current" />
                </motion.span>
              ))}
            </AnimatePresence>
            <div className="water-glass">
              <motion.div className="water-fill" initial={false} animate={{ height: `${Math.max(pct * 100, glasses ? 8 : 0)}%`, opacity: glasses ? 1 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
                <span className="water-wave" />
                <span className="water-wave water-wave-2" />
                <span className="water-bubble" style={{ left: '28%', animationDelay: '0s' }} />
                <span className="water-bubble" style={{ left: '62%', animationDelay: '1.1s' }} />
                <span className="water-bubble" style={{ left: '45%', animationDelay: '2.2s' }} />
              </motion.div>
              {/* Goal ticks */}
              {Array.from({ length: WATER_GOAL - 1 }, (_, i) => (
                <span key={i} className="water-tick" style={{ bottom: `${((i + 1) / WATER_GOAL) * 100}%` }} />
              ))}
            </div>
            <AnimatePresence>
              {celebrate && (
                <motion.span initial={{ opacity: 0, scale: 0.5, y: 0 }} animate={{ opacity: 1, scale: 1, y: -14 }} exit={{ opacity: 0, y: -24 }} className="absolute -top-6 left-1/2 -translate-x-1/2 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11.5px] font-bold whitespace-nowrap text-white">
                  Goal!
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="pb-1">
            <p className="text-[13px] font-medium text-[var(--muted)]">Glasses</p>
            <div className="flex items-baseline gap-1">
              <GlassCounter value={glasses} follow className="text-[56px] leading-none font-extrabold tracking-[-0.045em]" />
              <span className="text-[20px] font-bold text-[var(--muted-2)]">/{WATER_GOAL}</span>
            </div>
            <p className="mt-1 text-[13px] font-medium text-[var(--muted)] tabular-nums">{glasses * ML} ml</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button whileTap={{ scale: 0.88 }} onClick={() => onChange(-1)} disabled={!glasses} className="soft-btn size-11 bg-black/[.06] disabled:opacity-40" aria-label="Remove a glass">
            <Minus className="size-4" />
          </motion.button>
          <GlassButton material="tinted" size="lg" className="bg-[var(--accent)] text-white" icon={<Plus />} iconPosition="start" onClick={addGlass}>
            Glass
          </GlassButton>
        </div>
      </div>
    </Tile>
  )
}
