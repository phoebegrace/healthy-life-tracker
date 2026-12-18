import { cn } from '@/lib/utils'
import { FoodIcon } from './food-icon'

/** A food photo with a thick white sticker edge and a slightly uneven outline. Without a photo, the food's icon. */
export function DieCut({
  src,
  foodId,
  sticker = false,
  size = 'md',
  tilt = 0,
  className,
  alt = '',
}: {
  src?: string
  foodId: string
  sticker?: boolean
  size?: 'xs' | 'sm' | 'md' | 'lg'
  tilt?: number
  className?: string
  alt?: string
}) {
  if (src && sticker) {
    return (
      <div className={cn('sticker', className?.split(' ').filter((c) => !c.startsWith('shadow')).join(' '))} style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined }}>
        <img src={src} alt={alt} className="aspect-square w-full object-contain" draggable={false} />
      </div>
    )
  }
  const pad = { xs: 'p-[2px]', sm: 'p-[3px]', md: 'p-[6px]', lg: 'p-[10px]' }[size]
  return (
    <div className={cn('diecut bg-white', pad, className)} style={{ transform: tilt ? `rotate(${tilt}deg)` : undefined }}>
      {src ? (
        <img src={src} alt={alt} className="diecut-inner aspect-square w-full object-cover" draggable={false} />
      ) : (
        <FoodIcon foodId={foodId} className="diecut-inner aspect-square w-full" />
      )}
    </div>
  )
}
