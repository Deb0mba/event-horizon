import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ShaderMaterial, Vector2, Vector3 } from 'three'
import vert from '../shaders/blackhole.vert.glsl?raw'
import frag from '../shaders/blackhole.frag.glsl?raw'
import { cameraAt, shadowAngle } from '../camera'
import { reducedMotion, smoothstep, store } from '../state'
import { drone } from '../audio/drone'
import { makeRingTexture, RING_RADIUS } from './ringText'

const DEG = Math.PI / 180
const UP = new Vector3(0, 1, 0)

export function BlackHole({ steps }: { steps: number }) {
  const mat = useRef<ShaderMaterial>(null!)
  const uniforms = useMemo(
    () => ({
      uRes: { value: new Vector2() },
      uTime: { value: 0 },
      uCamPos: { value: new Vector3() },
      uCamRight: { value: new Vector3() },
      uCamUp: { value: new Vector3() },
      uCamFwd: { value: new Vector3() },
      uK: { value: 1 },
      uShift: { value: new Vector2() },
      uSteps: { value: steps },
      uExposure: { value: 1 },
      uBlack: { value: 0 },
      uTidal: { value: 0 },
      uTextAmt: { value: 0 },
      uTextRot: { value: 0 },
      uTextScale: { value: 0.25 / RING_RADIUS },
      uTextTex: { value: makeRingTexture() },
    }),
    [],
  )
  const flashEl = useMemo(() => document.getElementById('flash'), [])
  const tmp = useMemo(() => ({ right: new Vector3(), up: new Vector3() }), [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const s = store
    // R3F hands the material a shallow copy of `uniforms`: scalars must be written to the live material
    const u = mat.current.uniforms as typeof uniforms
    u.uSteps.value = steps
    const ease = (rate: number) => 1 - Math.exp(-dt * rate)

    s.progress += (s.target - s.progress) * (reducedMotion ? 1 : ease(5))
    s.hold += (s.holdTarget - s.hold) * ease(s.holdTarget > s.hold ? 2 : 3.5)
    s.mouse.x += (s.mouse.tx - s.mouse.x) * ease(2.5)
    s.mouse.y += (s.mouse.ty - s.mouse.y) * ease(2.5)
    const p = s.progress

    // ── camera on the spline, plus the damped mouse orbit (max 8°) ──
    const k = cameraAt(p)
    const orbit = reducedMotion ? 0 : 1
    const az = (k.az + s.mouse.x * 8 * orbit) * DEG
    const el = (k.el + s.mouse.y * 5 * orbit) * DEG
    const pos = u.uCamPos.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(k.r)
    const fwd = u.uCamFwd.value.copy(pos).negate().normalize()
    tmp.right.crossVectors(fwd, UP).normalize()
    tmp.up.crossVectors(tmp.right, fwd)
    const cr = Math.cos(k.roll * DEG), sr = Math.sin(k.roll * DEG)
    u.uCamRight.value.copy(tmp.right).multiplyScalar(cr).addScaledVector(tmp.up, sr)
    u.uCamUp.value.copy(tmp.up).multiplyScalar(cr).addScaledVector(tmp.right, -sr)
    u.uK.value = 2 * Math.tan((k.fov * DEG) / 2)
    u.uShift.value.set(k.sx, k.sy)
    u.uExposure.value = k.ex
    state.gl.getDrawingBufferSize(u.uRes.value)
    s.camR = k.r

    // ── section-driven looks ──
    s.invert = p >= 0.9 ? 1 : 0
    u.uBlack.value = smoothstep(0.76, 0.86, p) * (1 - s.invert)
    u.uTextAmt.value = smoothstep(0.3, 0.37, p) * (1 - smoothstep(0.47, 0.53, p))
    u.uTidal.value = smoothstep(0.52, 0.6, p) * (1 - smoothstep(0.68, 0.76, p))
    u.uTextRot.value += dt * 0.06 * (1 - 0.88 * s.hold)

    // Disk clock: holding dilates time; inside the white hole it runs backwards.
    const flow = 1 - 0.88 * s.hold
    if (!reducedMotion) s.diskTime += dt * 3 * flow * (s.invert ? -1 : 1)
    u.uTime.value = s.diskTime

    // Proper time of the faller vs. the far observer: dt_obs = dτ / sqrt(1 − Rs/r).
    s.proper += dt * 60 * flow
    s.observer += (dt * 60 * flow) / Math.sqrt(Math.max(1 - 1 / k.r, 1e-6))

    // Hole position and shadow radius on screen (CSS px) for the cursor.
    const W = state.size.width, H = state.size.height
    s.hole.x = W / 2 + k.sx * H
    s.hole.y = H / 2 - k.sy * H
    s.hole.radius = (Math.tan(Math.min(shadowAngle(k.r), 1.5)) / u.uK.value) * H

    // DOM overlays
    if (flashEl) flashEl.style.opacity = String(Math.exp(-(((p - 0.9) / 0.014) ** 2)))
    document.documentElement.classList.toggle('inv', s.invert > 0)

    const depth = p < 0.9 ? p / 0.9 : 1 - ((p - 0.9) / 0.1) * 0.7
    drone.update(depth, s.hold)

    if (state.clock.elapsedTime > 0.3) s.glReady = true
  })

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
