import { useEffect, useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { finePointer, reducedMotion, store } from '../state'

type Props = {
  children: ReactNode
  className?: string
  onClick?: () => void
  ariaLabel?: string
  ariaPressed?: boolean
  strength?: number
}

// Button that leans toward the pointer; its label leans further (parallax) and
// ripples through an SVG displacement filter (#warp in App.tsx) on hover.
export function Magnetic({ children, className = '', onClick, ariaLabel, ariaPressed, strength = 0.35 }: Props) {
  const btn = useRef<HTMLButtonElement>(null)
  const inner = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = btn.current!, inn = inner.current!
    const enter = () => (store.hover = true)
    const leaveHover = () => (store.hover = false)
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leaveHover)
    if (reducedMotion || !finePointer) {
      return () => {
        el.removeEventListener('pointerenter', enter)
        el.removeEventListener('pointerleave', leaveHover)
      }
    }

    const opts = { duration: 0.7, ease: 'power3.out' }
    const xTo = gsap.quickTo(el, 'x', opts), yTo = gsap.quickTo(el, 'y', opts)
    const ixTo = gsap.quickTo(inn, 'x', opts), iyTo = gsap.quickTo(inn, 'y', opts)
    const map = document.querySelector('#warp feDisplacementMap')

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
      xTo(dx * strength); yTo(dy * strength)
      ixTo(dx * strength * 0.45); iyTo(dy * strength * 0.45)
    }
    const warp = () => {
      inn.classList.add('warping')
      gsap.fromTo(map, { attr: { scale: 34 } }, { attr: { scale: 0 }, duration: 0.9, ease: 'expo.out', onComplete: () => inn.classList.remove('warping') })
    }
    const leave = () => gsap.to([el, inn], { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.35)' })

    el.addEventListener('pointermove', move)
    el.addEventListener('pointerenter', warp)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leaveHover)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerenter', warp)
      el.removeEventListener('pointerleave', leave)
    }
  }, [strength])

  return (
    <button ref={btn} type="button" className={`mag ${className}`} onClick={onClick} aria-label={ariaLabel} aria-pressed={ariaPressed}>
      <span ref={inner} className="mag-inner">{children}</span>
    </button>
  )
}
