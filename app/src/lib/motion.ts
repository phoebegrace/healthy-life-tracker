import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
export { gsap, ScrollTrigger }

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Sections slide up softly as they scroll into view. Elements already on
 * screen animate in on load; the rest wait for their turn.
 */
export function revealOnScroll(root: HTMLElement, selector = '[data-reveal]') {
  if (reducedMotion()) return () => {}
  const items = gsap.utils.toArray<HTMLElement>(root.querySelectorAll(selector))
  gsap.set(items, { y: 28, opacity: 0, scale: 0.985 })
  const triggers = ScrollTrigger.batch(items, {
    start: 'top 92%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { y: 0, opacity: 1, scale: 1, duration: 0.7, ease: 'power3.out', stagger: 0.07, overwrite: true }),
  })
  return () => triggers.forEach((t) => t.kill())
}

/**
 * After Keep: a copy of the sticker flies from the sheet to its new spot on the
 * board along a little arc, and the card it lands on gives a springy bounce.
 */
export function flySticker(from: DOMRect, src: string, entryId: string) {
  if (reducedMotion()) return
  const visible = (el: HTMLElement | null) => !!el && el.getBoundingClientRect().width > 0
  const direct = document.querySelector<HTMLElement>(`[data-entry="${entryId}"]`)
  const target = visible(direct) ? direct : [...document.querySelectorAll<HTMLElement>('[data-fly-target]')].find(visible)
  if (!target) return
  const to = target.getBoundingClientRect()
  const ghost = document.createElement('img')
  ghost.src = src
  ghost.className = 'fly-ghost'
  Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` })
  document.body.appendChild(ghost)

  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const scale = Math.max(0.2, Math.min(to.width, to.height) / from.width)
  const tl = gsap.timeline({ onComplete: () => ghost.remove() })
  tl.to(ghost, { duration: 0.75, x: dx, ease: 'power2.inOut' }, 0)
    .to(ghost, { duration: 0.75, y: dy, ease: 'back.in(1.2)' }, 0)
    .to(ghost, { duration: 0.75, scale, rotate: 340, ease: 'power2.inOut' }, 0)
    .to(ghost, { duration: 0.15, opacity: 0 }, 0.68)
    .fromTo(target, { scale: 0.85 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.1, 0.45)', clearProps: 'scale' }, 0.7)
}

/** A splash of droplets and sparkles bursting out of an element (water goal, etc.). */
export function burst(el: HTMLElement, colors = ['#007aff', '#5ac8fa', '#34c759', '#ff2d55']) {
  if (reducedMotion()) return
  const r = el.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('span')
    p.className = 'burst-bit'
    const size = 5 + Math.random() * 7
    Object.assign(p.style, {
      left: `${cx}px`,
      top: `${cy}px`,
      width: `${size}px`,
      height: `${size * (Math.random() > 0.5 ? 1 : 1.6)}px`,
      background: colors[i % colors.length],
    })
    document.body.appendChild(p)
    const angle = Math.random() * Math.PI * 2
    const dist = 50 + Math.random() * 90
    gsap.timeline({ onComplete: () => p.remove() })
      .to(p, { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 30, rotate: Math.random() * 360, duration: 0.6, ease: 'power3.out' })
      .to(p, { y: `+=${60 + Math.random() * 40}`, opacity: 0, duration: 0.7, ease: 'power1.in' })
  }
  gsap.fromTo(el, { scale: 1 }, { scale: 1.12, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' })
}
