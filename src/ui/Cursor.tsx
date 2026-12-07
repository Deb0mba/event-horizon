import { useEffect, useRef } from 'react'
import { clamp, finePointer, reducedMotion, store } from '../state'

// A glowing dot. Near the black hole it is pulled in and stretched along the
// line to the centre (spaghettification); inside the shadow it is swallowed.
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!finePointer || reducedMotion) return
    document.documentElement.classList.add('has-cursor')
    const el = dot.current!
    let x = store.pointer.x, y = store.pointer.y, scale = 1, raf = 0

    const loop = () => {
      x += (store.pointer.x - x) * 0.24
      y += (store.pointer.y - y) * 0.24
      const R = Math.max(store.hole.radius, 6)
      const dx = store.hole.x - x, dy = store.hole.y - y
      const d = Math.hypot(dx, dy)
      // when the shadow fills the screen there is nothing left to be pulled toward
      const active = R < Math.min(innerWidth, innerHeight) * 0.42 ? 1 : 0
      const reach = R * 4 + 90
      const s = clamp(1 - (d - R) / (reach - R)) * active
      const pull = s * s * 0.42
      const stretch = 1 + s * s * 3.4
      scale += ((store.hover ? 3.4 : 1) - scale) * 0.18
      const swallowed = active * clamp((R * 0.95 - d) / (R * 0.5))
      el.style.transform =
        `translate3d(${x + dx * pull}px, ${y + dy * pull}px, 0) rotate(${Math.atan2(dy, dx)}rad) ` +
        `scale(${stretch * scale}, ${scale / Math.sqrt(stretch)})`
      el.style.opacity = String(1 - swallowed * 0.65)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.classList.remove('has-cursor')
    }
  }, [])

  return <div ref={dot} className="cursor" aria-hidden="true" />
}
