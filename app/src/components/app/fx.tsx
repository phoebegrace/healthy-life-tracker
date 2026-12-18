import { useEffect, useRef, useState, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * React wrappers for the transitions.dev recipes in src/transitions
 * (CSS in transitions.css). Each just toggles the classes the recipe expects.
 */

/** "Texts reveal": lines blur and rise in one after another on mount. */
export function TextsReveal({ lines, className }: { lines: { node: ReactNode; className?: string }[]; className?: string }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div className={cn('t-stagger', shown && 'is-shown', className)}>
      {lines.map((l, i) => (
        <div key={i} className={cn('t-stagger-line', `t-stagger-line--${Math.min(i + 1, 2)}`, l.className)} style={i > 1 ? { transitionDelay: `calc(var(--stagger-stagger) * ${i})` } : undefined}>
          {l.node}
        </div>
      ))}
    </div>
  )
}

/** "Success check": the check rotates upright, un-blurs, bobs and draws its stroke. */
export function SuccessCheck({ show, className }: { show: boolean; className?: string }) {
  return (
    <span className={cn('t-success-check', className)} data-state={show ? 'in' : 'out'} aria-hidden>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

/** "Skeleton loader and reveal": pulsing placeholder that blurs away as the content blurs in. */
export function SkeletonReveal({ loading, skeleton, children }: { loading: boolean; skeleton: ReactNode; children: ReactNode }) {
  return (
    <div className={cn('t-skel', !loading && 'is-revealed')} data-state={loading ? 'loading' : 'ready'}>
      <div className="t-skel-skeleton is-pulsing">{skeleton}</div>
      <div className="t-skel-content">{children}</div>
    </div>
  )
}

/** "Card hover tilt": the card leans toward the pointer with a soft glare (mouse and pen only). */
export function TiltCard({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const px = (e.clientX - r.left) / r.width
      const py = (e.clientY - r.top) / r.height
      el.style.setProperty('--tilt-rx', `${(0.5 - py) * 14}deg`)
      el.style.setProperty('--tilt-ry', `${(px - 0.5) * 14}deg`)
      el.style.setProperty('--tilt-gx', `${px * 100}%`)
      el.style.setProperty('--tilt-gy', `${py * 100}%`)
      el.classList.add('is-tilting', 'is-hover')
    }
    const leave = () => {
      el.classList.remove('is-tilting', 'is-hover')
      el.style.setProperty('--tilt-rx', '0deg')
      el.style.setProperty('--tilt-ry', '0deg')
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [])
  return (
    <div ref={ref} className={cn('t-tilt', className)}>
      <div className="t-tilt-card">
        {children}
        <div className="t-tilt-glare" />
      </div>
    </div>
  )
}
