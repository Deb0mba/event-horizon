import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { reducedMotion, store } from '../state'
import { unlockScroll } from '../scroll'

const R = 54
const C = 2 * Math.PI * R

// A thin ring fills while fonts load and the shader compiles, collapses into a
// point, and that point opens into the black hole (canvas revealed by a growing clip).
export function Loader() {
  const root = useRef<HTMLDivElement>(null)
  const ringWrap = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  const pct = useRef<HTMLSpanElement>(null)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    const gl = document.getElementById('gl')!
    let fonts = false
    document.fonts.ready.then(() => (fonts = true))
    const t0 = performance.now()
    let v = 0, raf = 0, last = t0

    const finish = () => {
      const start = () => {
        unlockScroll()
        window.dispatchEvent(new Event('eh:start'))
      }
      if (reducedMotion) {
        gl.style.clipPath = 'none'
        gsap.to(root.current, { autoAlpha: 0, duration: 0.6, onStart: start, onComplete: () => setGone(true) })
        return
      }
      const x = store.hole.x, y = store.hole.y
      const proxy = { r: 0 }
      gsap.timeline({ onComplete: () => { gl.style.clipPath = 'none'; setGone(true) } })
        .to('.loader-label', { autoAlpha: 0, duration: 0.4, ease: 'power2.out' }, 0)
        .to(ringWrap.current, { scale: 0.02, duration: 0.8, ease: 'expo.in' }, 0.1)
        .fromTo(dot.current, { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.25, ease: 'expo.out' }, 0.82)
        .add(start, 1.0)
        .to(proxy, {
          r: Math.hypot(innerWidth, innerHeight),
          duration: 2,
          ease: 'expo.inOut',
          onUpdate: () => (gl.style.clipPath = `circle(${proxy.r}px at ${x}px ${y}px)`),
        }, 1.0)
        .to(dot.current, { scale: 6, autoAlpha: 0, duration: 0.9, ease: 'expo.out' }, 1.05)
    }

    const tick = () => {
      if (!ring.current || !root.current) return // unmounted
      const time = Math.min(1, (performance.now() - t0) / 1700)
      const target = Math.min(time, fonts ? 1 : 0.7, store.glReady ? 1 : 0.85)
      const now = performance.now()
      v += (target - v) * (1 - Math.exp(-((now - last) / 1000) * 6)) // time-based, so a slow GPU can't stall it
      last = now
      // keep the ring centred on where the hole will open
      root.current!.style.transform = `translateY(${store.hole.y - innerHeight / 2}px)`
      ring.current!.style.strokeDashoffset = String(C * (1 - v))
      pct.current!.textContent = String(Math.round(v * 100)).padStart(3, '0')
      if (v > 0.99) return finish()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  if (gone) return null
  return (
    <div ref={root} className="loader" role="status" aria-label="Loading">
      <div ref={ringWrap} className="loader-ring">
        <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
          <circle cx="60" cy="60" r={R} className="track" />
          <circle ref={ring} cx="60" cy="60" r={R} className="fill" strokeDasharray={C} strokeDashoffset={C} />
        </svg>
      </div>
      <div ref={dot} className="loader-dot" aria-hidden="true" />
      <p className="loader-label mono">
        <span>Calibrating lens</span>
        <span ref={pct}>000</span>
      </p>
    </div>
  )
}
