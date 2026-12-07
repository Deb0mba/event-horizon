import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { reducedMotion, store } from './state'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null

export function initScroll() {
  history.scrollRestoration = 'manual'
  window.scrollTo(0, 0)
  document.documentElement.classList.add('locked')

  if (!reducedMotion) {
    lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9 })
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add((t) => lenis?.raf(t * 1000))
    gsap.ticker.lagSmoothing(0)
    lenis.stop()
  }

  // Scrolling = falling: the whole page maps to camera progress 0..1.
  ScrollTrigger.create({
    trigger: '#journey',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => (store.target = self.progress),
  })
  document.fonts.ready.then(() => ScrollTrigger.refresh())
}

export function unlockScroll() {
  document.documentElement.classList.remove('locked')
  lenis?.start()
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, { duration: 4.5, easing: (t) => 1 - (1 - t) ** 4 })
  else window.scrollTo({ top: 0 })
}
