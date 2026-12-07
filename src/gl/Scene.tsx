import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ChromaticAberrationEffect, ToneMappingMode, VignetteEffect } from 'postprocessing'
import { HalfFloatType, Vector2 } from 'three'
import { BlackHole } from './BlackHole'
import { isMobile, store } from '../state'

function Effects() {
  const vignette = useRef<VignetteEffect>(null)
  const chroma = useRef<ChromaticAberrationEffect>(null)
  const offset = useMemo(() => new Vector2(), [])

  // Click-and-hold: the vignette closes in and the edges split harder.
  useFrame(() => {
    const h = store.hold
    if (vignette.current) {
      vignette.current.darkness = 0.55 + 0.4 * h
      vignette.current.offset = 0.32 - 0.24 * h
    }
    // no chromatic aberration on mobile (the pass is merged, so leaving it at zero costs nothing)
    if (chroma.current) chroma.current.offset.setScalar(isMobile ? 0 : 0.0011 + 0.0022 * h)
  })

  return (
    <EffectComposer multisampling={0} frameBufferType={HalfFloatType}>
      <Bloom mipmapBlur intensity={1.15} luminanceThreshold={0.85} luminanceSmoothing={0.3} radius={0.78} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <ChromaticAberration ref={chroma} offset={offset} radialModulation modulationOffset={0.42} />
      <Noise premultiply opacity={0.42} />
      <Vignette ref={vignette} darkness={0.55} offset={0.32} />
    </EffectComposer>
  )
}

export default function Scene() {
  const maxDpr = Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2)
  const [quality, setQuality] = useState(0.5)
  const [dpr, setDpr] = useState(Math.min(maxDpr, 1))
  const steps = Math.round(isMobile ? 90 + 40 * quality : 150 + 130 * quality)

  return (
    <Canvas
      dpr={dpr}
      flat
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false }}
      camera={{ position: [0, 0, 1] }}
      events={undefined}
    >
      {/* Dynamic resolution: the raymarch is fill-rate bound, so DPR (0.5 … 2) and step count follow the frame rate. */}
      <PerformanceMonitor
        flipflops={4}
        onChange={({ factor }) => {
          setQuality(factor)
          setDpr(Math.round((0.5 + factor * (maxDpr - 0.5)) * 20) / 20)
        }}
        onFallback={() => {
          setQuality(0)
          setDpr(0.6)
        }}
      >
        <BlackHole steps={steps} />
        <Effects />
      </PerformanceMonitor>
    </Canvas>
  )
}
