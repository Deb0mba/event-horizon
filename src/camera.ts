import { clamp, isMobile } from './state'

// Camera keyframes in spherical coordinates around the hole (r in Rs, angles in
// degrees). Section i holds at progress i/5; the white flash sits at 0.9.
type Key = { p: number; r: number; az: number; el: number; fov: number; roll: number; sx: number; sy: number; ex: number }
type KeyIn = Key & { m?: Partial<Key> } // m: mobile override (portrait framing)

const FALL: KeyIn[] = [
  { p: 0.0, r: 42, az: -8, el: 6.5, fov: 42, roll: -9, sx: 0, sy: 0.12, ex: 1.0, m: { r: 58, fov: 60, sy: 0.14 } }, // 01 approach
  { p: 0.2, r: 17, az: 18, el: 1.6, fov: 48, roll: -4, sx: 0.3, sy: 0, ex: 0.95, m: { r: 26, fov: 62, sx: 0, sy: 0.26 } }, // 02 the disk
  { p: 0.4, r: 9.5, az: 85, el: 14, fov: 60, roll: 6, sx: 0, sy: 0, ex: 0.3, m: { r: 12, fov: 70 } }, // 03 photon sphere
  { p: 0.6, r: 4.6, az: 140, el: 5, fov: 72, roll: -3, sx: 0, sy: 0, ex: 0.55, m: { fov: 80 } }, // 04 spaghettification
  { p: 0.8, r: 1.45, az: 165, el: 3, fov: 80, roll: 0, sx: 0, sy: 0, ex: 0.7 }, // 05 event horizon
  { p: 0.9, r: 1.08, az: 172, el: 2, fov: 85, roll: 0, sx: 0, sy: 0, ex: 0.7 },
]
// After the flash: a white hole, the time-reverse, throws you back out.
const BEYOND: KeyIn[] = [
  { p: 0.9, r: 2.2, az: 200, el: -4, fov: 80, roll: 8, sx: 0, sy: 0, ex: 0.55 },
  { p: 0.95, r: 9, az: 230, el: -8, fov: 60, roll: 4, sx: 0, sy: 0.05, ex: 0.7 },
  { p: 1.0, r: 30, az: 250, el: -10, fov: 48, roll: 0, sx: 0, sy: 0.25, ex: 0.95, m: { r: 40, fov: 64, sy: 0.24 } },
]

const resolve = (keys: KeyIn[]): Key[] =>
  keys.map(({ m, ...k }) => (isMobile && m ? { ...k, m: undefined, ...m } : k))
const A = resolve(FALL)
const B = resolve(BEYOND)

// Uniform Catmull–Rom through the keys; radius is splined in log space so the
// fall accelerates naturally as you get closer.
function sample(keys: Key[], p: number): Key {
  let i = 0
  while (i < keys.length - 2 && p > keys[i + 1].p) i++
  const k0 = keys[Math.max(i - 1, 0)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(i + 2, keys.length - 1)]
  let t = clamp((p - k1.p) / (k2.p - k1.p))
  t = t + 0.6 * (t * t * (3 - 2 * t) - t) // ease into each hold so sections feel pinned
  const cr = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
  const f = (key: keyof Key) => cr(k0[key], k1[key], k2[key], k3[key])
  return {
    p,
    r: Math.exp(cr(Math.log(k0.r), Math.log(k1.r), Math.log(k2.r), Math.log(k3.r))),
    az: f('az'), el: f('el'), fov: f('fov'), roll: f('roll'), sx: f('sx'), sy: f('sy'), ex: f('ex'),
  }
}

export const cameraAt = (p: number) => (p < 0.9 ? sample(A, p) : sample(B, p))

// Apparent angular radius of the shadow for a static observer at r:
// sin α = (b_c / r)·sqrt(1 − 1/r); past the photon sphere it exceeds 90°.
export function shadowAngle(r: number) {
  const s = Math.min(1, (2.598076 / r) * Math.sqrt(Math.max(0, 1 - 1 / r)))
  const a = Math.asin(s)
  return r < 1.5 ? Math.PI - a : a
}

if (import.meta.env.DEV) {
  // self-check: the spline passes exactly through every keyframe
  for (const k of A.slice(0, -1)) console.assert(Math.abs(cameraAt(k.p).r - k.r) < 1e-6, 'camera spline misses key', k.p)
  console.assert(Math.abs(shadowAngle(1e9)) < 1e-6 && shadowAngle(1.2) > Math.PI / 2, 'shadowAngle')
}
