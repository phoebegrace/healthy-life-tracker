import { animate, useMotionValue, useTransform, motion } from 'motion/react'
import { useEffect } from 'react'

/** A number that counts smoothly to its new value. */
export function CountUp({ value, prefix = '', className }: { value: number; prefix?: string; className?: string }) {
  const mv = useMotionValue(0)
  const text = useTransform(mv, (v) => prefix + Math.round(v).toLocaleString('en-US'))
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [mv, value])
  return <motion.span className={className} aria-label={prefix + Math.round(value).toLocaleString('en-US')}>{text}</motion.span>
}
