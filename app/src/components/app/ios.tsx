import { ChevronRight, Loader2, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { cn } from '@/lib/utils'
import { SuccessCheck, TextsReveal } from './fx'

/** iOS system colours, matching the app's pink / blue / purple. */
export const IOS = {
  pink: '#ff2d55',
  red: '#ff3b30',
  orange: '#ff9500',
  yellow: '#ffcc00',
  green: '#34c759',
  teal: '#30b0c7',
  blue: '#007aff',
  indigo: '#5856d6',
  purple: '#af52de',
} as const

/** Large title like Health: small grey date line, big bold title, optional trailing buttons. A compact bar fades in on scroll. */
export function LargeTitle({ eyebrow, title, trailing }: { eyebrow?: ReactNode; title: string; trailing?: ReactNode }) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 48)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <>
      {/* Rendered on the page body so an animated parent can never move it off the top of the screen (iPhone). */}
      {createPortal(
        <div className={cn('ios-navbar lg:hidden', scrolled && 'is-scrolled')} aria-hidden={!scrolled}>
          <span className="text-[17px] font-semibold">{title}</span>
        </div>,
        document.body,
      )}
      <header className="flex items-end justify-between gap-3 px-1 pt-1">
        <TextsReveal
          key={title}
          lines={[
            ...(eyebrow ? [{ node: <p className="text-[13px] font-semibold tracking-wide text-[var(--label-2)] uppercase">{eyebrow}</p> }] : []),
            { node: <h1 className="text-[34px] leading-[1.1] font-bold tracking-[-0.02em]">{title}</h1> },
          ]}
        />
        {trailing && <div className="flex items-center gap-2 pb-1">{trailing}</div>}
      </header>
    </>
  )
}

/** Grouped section: grey caption above a white rounded card, like iOS Settings / Health. */
export function Section({ title, action, footer, children, className, bodyClassName }: { title?: ReactNode; action?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={className} data-reveal>
      {(title || action) && (
        <div className="mb-1.5 flex items-end justify-between px-4">
          {title && <h2 className="text-[20px] font-bold tracking-[-0.01em]">{title}</h2>}
          {action}
        </div>
      )}
      <div className={cn('ios-card', bodyClassName)}>{children}</div>
      {footer && <p className="mt-1.5 px-4 text-[13px] leading-snug text-[var(--label-2)]">{footer}</p>}
    </section>
  )
}

/** A rounded-square coloured icon, like Settings and Health categories. */
export function IconSquare({ icon: Icon, color, size = 30 }: { icon: LucideIcon; color: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[8px] text-white" style={{ background: color, width: size, height: size }}>
      <Icon style={{ width: size * 0.58, height: size * 0.58 }} strokeWidth={2.2} />
    </span>
  )
}

/** List row with optional leading, trailing and chevron. Rows separate with inset hairlines. */
export function Row({
  leading,
  title,
  subtitle,
  trailing,
  chevron,
  onClick,
  className,
}: {
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  trailing?: ReactNode
  chevron?: boolean
  onClick?: () => void
  className?: string
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp onClick={onClick} className={cn('ios-row', onClick && 'is-tappable', className)}>
      {leading}
      <span className="ios-row-body">
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate text-[17px] leading-tight">{title}</span>
          {subtitle && <span className="mt-0.5 block truncate text-[14px] text-[var(--label-2)]">{subtitle}</span>}
        </span>
        {trailing && <span className="shrink-0 text-[17px] text-[var(--label-2)]">{trailing}</span>}
        {chevron && <ChevronRight className="size-[18px] shrink-0 text-[var(--label-3)]" strokeWidth={2.4} />}
      </span>
    </Comp>
  )
}

/** iOS segmented control: grey track, white sliding thumb. */
export function Segmented<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('ios-segmented', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button key={o.value} role="radio" aria-checked={active} onClick={() => onChange(o.value)} className={cn('relative flex-1 rounded-[7px] py-[5px] text-[13px]', active ? 'font-semibold' : 'font-medium')}>
            {active && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-[7px] bg-white shadow-[0_3px_8px_rgba(0,0,0,.12),0_3px_1px_rgba(0,0,0,.04)]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Concentric activity rings, like the Fitness app. Each ring: progress 0..∞ (over 1 wraps with a darker overlap). */
export function Rings({ rings, size = 132, stroke = 16 }: { rings: { value: number; color: string; label: string }[]; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={rings.map((r) => `${r.label} ${Math.round(r.value * 100)}%`).join(', ')}>
      {rings.map((r, i) => {
        const radius = size / 2 - stroke / 2 - i * (stroke + 3)
        const c = 2 * Math.PI * radius
        const v = Math.max(0, r.value)
        return (
          <g key={r.label}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={r.color} strokeOpacity={0.18} strokeWidth={stroke} />
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={r.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c * (1 - Math.min(v, 1)) + (v > 0 ? 0 : 0.001) }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.1 + i * 0.12 }}
            />
          </g>
        )
      })}
    </svg>
  )
}

/** Filled iOS button. With `action`, it shows a spinner while the promise runs, then a check. */
export function IOSButton({
  children,
  onClick,
  action,
  variant = 'filled',
  icon,
  className,
  disabled,
  doneLabel = 'Done',
}: {
  children: ReactNode
  onClick?: () => void
  action?: () => Promise<unknown>
  variant?: 'filled' | 'tinted' | 'plain'
  icon?: ReactNode
  className?: string
  disabled?: boolean
  doneLabel?: string
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const run = async () => {
    if (onClick) onClick()
    if (!action || state !== 'idle') return
    setState('busy')
    try {
      await action()
      setState('done')
      setTimeout(() => setState('idle'), 1400)
    } catch {
      setState('idle')
    }
  }
  return (
    <motion.button
      whileTap={{ scale: 0.97, opacity: 0.85 }}
      onClick={() => void run()}
      disabled={disabled || state === 'busy'}
      className={cn('ios-btn', `ios-btn-${variant}`, state === 'done' && 'is-done', className)}
    >
      {state === 'busy' ? <Loader2 className="size-[18px] animate-spin" /> : state === 'done' ? <SuccessCheck show /> : icon}
      <span>{state === 'done' ? doneLabel : children}</span>
    </motion.button>
  )
}

/** Light tap feedback where the phone supports it (Android); iPhone browsers ignore it. */
export const haptic = (ms = 8) => {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(ms)
}
