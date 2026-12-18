import { ArrowRight } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * A soft grey card: one live widget centred in it, a bold title and a short
 * description at the bottom left, and a round arrow at the bottom right.
 */
export function Tile({
  title,
  desc,
  onArrow,
  arrowLabel,
  children,
  className,
  bodyClassName,
  delay = 0,
}: {
  title?: ReactNode
  desc?: ReactNode
  onArrow?: () => void
  arrowLabel?: string
  children?: ReactNode
  className?: string
  bodyClassName?: string
  delay?: number
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
      className={cn('tile-card flex flex-col', className)}
    >
      <div className={cn('flex flex-1 items-center justify-center p-5', bodyClassName)}>{children}</div>
      {(title || desc || onArrow) && (
        <div className="flex items-end justify-between gap-3 px-5 pb-5">
          <div className="min-w-0">
            {title && <h3 className="text-[16px] leading-tight font-bold tracking-[-0.015em]">{title}</h3>}
            {desc && <p className="mt-1 text-[13px] leading-snug text-[var(--muted)]">{desc}</p>}
          </div>
          {onArrow && (
            <motion.button whileTap={{ scale: 0.88 }} onClick={onArrow} aria-label={arrowLabel ?? 'Open'} className="arrow-btn">
              <ArrowRight className="size-4" strokeWidth={2.2} />
            </motion.button>
          )}
        </div>
      )}
    </motion.section>
  )
}
