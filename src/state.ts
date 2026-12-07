// One mutable store shared by WebGL, DOM loops and GSAP. Read every frame, never
// through React state, so nothing re-renders while you fall.

const mq = (q: string) => window.matchMedia(q).matches
export const isMobile = mq('(pointer: coarse)') || window.innerWidth < 768
export const finePointer = mq('(pointer: fine)')
export const reducedMotion = mq('(prefers-reduced-motion: reduce)')

// Schwarzschild radius of a 10⁸ M☉ black hole: Rs = 2GM/c² ≈ 2.953 km per M☉.
export const RS_KM = 2.953e8

export const store = {
  target: 0, // scroll progress from ScrollTrigger
  progress: 0, // smoothed progress that drives the camera
  pointer: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
  mouse: { x: 0, y: 0, tx: 0, ty: 0 }, // -1..1, damped camera orbit
  hold: 0,
  holdTarget: 0,
  hover: false,
  diskTime: 4,
  camR: 42,
  hole: { x: window.innerWidth / 2, y: window.innerHeight / 2, radius: 40 }, // CSS px
  invert: 0,
  glReady: false,
  proper: 0,
  observer: 0,
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const RING_PHRASE = 'LIGHT ITSELF FALLS INTO ORBIT HERE · r = 1.5 Rs · THE LAST CIRCLE A PHOTON CAN KEEP · '
