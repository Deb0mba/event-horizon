# EVENT HORIZON

A real-time, ray-traced descent into a Schwarzschild black hole.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build into dist/
```

## Structure

```
src/
  shaders/blackhole.frag.glsl  geodesic raymarcher: lensing, disk, Doppler, redshift, photon ring, stars (physics in comments)
  shaders/blackhole.vert.glsl  fullscreen quad
  gl/Scene.tsx                 Canvas, post chain (Bloom → ACES → CA → grain → vignette), dynamic DPR/steps
  gl/BlackHole.tsx             per-frame uniforms: camera, section looks, time dilation, audio, overlays
  gl/ringText.ts               circular text texture that the shader lenses (section 3)
  camera.ts                    Catmull-Rom camera spline (log-radius) + shadow size
  state.ts                     shared mutable store (no React re-renders per frame)
  scroll.ts                    Lenis + ScrollTrigger: scroll progress → fall progress
  audio/drone.ts               Web Audio drone + heartbeat
  ui/                          Sections, HUD, Loader, Cursor, Magnetic buttons, SoundToggle
```

Hold the pointer anywhere to dilate time. Sound is off by default (top right).
