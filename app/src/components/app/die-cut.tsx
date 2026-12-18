import { cn } from '@/lib/utils'

/** A food photo with a thick white sticker edge and a slightly uneven outline. */
export function DieCut({
  src,
  emoji,
  size = 'md',
  tilt = 0,
  className,
  alt = '',
}: {
  src?: string
  emoji: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
  tilt?: number
  className?: string
  alt?: string
}) {
  const pad = { xs: 'p-[2px]', sm: 'p-[3px]', md: 'p-[6px]', lg: 'p-[10px]' }[size]
  const emojiSize = { xs: 'text-base', sm: 'text-2xl', md: 'text-5xl', lg: 'text-7xl' }[size]
  return (
    <div
      className={cn('diecut bg-white', pad, className)}
      style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined }}
    >
      {src ? (
        <img src={src} alt={alt} className="diecut-inner aspect-square w-full object-cover" draggable={false} />
      ) : (
        <span
          role={alt ? 'img' : undefined}
          aria-label={alt || undefined}
          className={cn('diecut-inner grid aspect-square w-full place-items-center bg-linear-to-br from-[var(--pink-light)] via-white to-[var(--blue-light)]', emojiSize)}
        >
          {emoji}
        </span>
      )}
    </div>
  )
}
