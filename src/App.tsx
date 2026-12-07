import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { clamp, store } from './state'
import { initScroll } from './scroll'
import { Sections } from './ui/Sections'
import { HUD } from './ui/HUD'
import { Cursor } from './ui/Cursor'
import { Loader } from './ui/Loader'
import { SoundToggle } from './ui/SoundToggle'

const Scene = lazy(() => import('./gl/Scene'))

function usePointer() {
  useEffect(() => {
    let holdTimer = 0, startX = 0, startY = 0, lastX = 0
    const onUI = (e: Event) => (e.target as Element | null)?.closest?.('a, button')

    const down = (e: PointerEvent) => {
      if (onUI(e) || e.button > 0) return
      if (e.pointerType === 'touch') {
        startX = lastX = e.clientX
        startY = e.clientY
        holdTimer = window.setTimeout(() => (store.holdTarget = 1), 280) // long-press, so scrolling stays free
      } else store.holdTarget = 1
    }
    const move = (e: PointerEvent) => {
      store.pointer.x = e.clientX
      store.pointer.y = e.clientY
      if (e.pointerType === 'touch') {
        // touch-drag replaces the mouse: horizontal drag orbits the camera
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) clearTimeout(holdTimer)
        store.mouse.tx = clamp(store.mouse.tx + ((e.clientX - lastX) / innerWidth) * 2.5, -1, 1)
        lastX = e.clientX
      } else {
        store.mouse.tx = (e.clientX / innerWidth) * 2 - 1
        store.mouse.ty = -((e.clientY / innerHeight) * 2 - 1)
      }
    }
    const up = () => {
      clearTimeout(holdTimer)
      store.holdTarget = 0
    }
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', up)
    }
  }, [])
}

export default function App() {
  useLayoutEffect(() => initScroll(), [])
  usePointer()

  return (
    <>
      <div id="gl" className="gl" aria-hidden="true">
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </div>
      <div id="flash" className="flash" aria-hidden="true" />

      <header className="topbar">
        <a href="#h1" className="brand mono" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0 }) }}>
          <span className="brand-mark" aria-hidden="true" />
          Event Horizon
        </a>
        <SoundToggle />
      </header>

      <Sections />
      <HUD />
      <Cursor />
      <Loader />

      {/* hover distortion used by magnetic buttons */}
      <svg className="defs" aria-hidden="true" focusable="false">
        <filter id="warp" x="-20%" y="-60%" width="140%" height="220%">
          <feTurbulence type="fractalNoise" baseFrequency="0.015 0.22" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </>
  )
}
