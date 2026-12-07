import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three'

import { RING_PHRASE } from '../state'
export const RING_RADIUS = 0.4 // fraction of the texture, centred on the hole

// Circular instrument-style text drawn once into a canvas, then lensed in the
// black-hole shader (see uTextTex in blackhole.frag.glsl).
export function makeRingTexture() {
  const S = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const tex = new CanvasTexture(canvas)
  tex.minFilter = LinearMipmapLinearFilter
  tex.magFilter = LinearFilter
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping

  const draw = () => {
    const g = canvas.getContext('2d')!
    const c = S / 2, R = S * RING_RADIUS
    g.clearRect(0, 0, S, S)
    g.fillStyle = g.strokeStyle = '#fff'
    g.font = '500 30px "JetBrains Mono", ui-monospace, monospace'
    g.textAlign = 'center'
    g.textBaseline = 'middle'

    // fit a whole number of phrase repeats exactly around the circle
    const chars = [...RING_PHRASE]
    const widths = chars.map((ch) => g.measureText(ch).width + 7)
    const phraseW = widths.reduce((a, b) => a + b, 0)
    const reps = Math.max(1, Math.round((2 * Math.PI * R) / phraseW))
    const k = (2 * Math.PI * R) / (reps * phraseW)
    let theta = 0
    for (let n = 0; n < reps; n++) {
      chars.forEach((ch, i) => {
        const w = widths[i] * k
        g.save()
        g.translate(c, c)
        g.rotate(theta + w / 2 / R)
        g.translate(0, -R)
        g.fillText(ch, 0, 0)
        g.restore()
        theta += w / R
      })
    }

    // hairline instrument rings and ticks
    g.lineWidth = 1.5
    g.globalAlpha = 0.55
    g.beginPath(); g.arc(c, c, R - 34, 0, Math.PI * 2); g.stroke()
    g.beginPath(); g.arc(c, c, R + 30, 0, Math.PI * 2); g.stroke()
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2, len = i % 10 === 0 ? 16 : 7
      g.beginPath()
      g.moveTo(c + Math.cos(a) * (R + 30), c + Math.sin(a) * (R + 30))
      g.lineTo(c + Math.cos(a) * (R + 30 + len), c + Math.sin(a) * (R + 30 + len))
      g.stroke()
    }
    g.globalAlpha = 1
    tex.needsUpdate = true
  }

  draw()
  document.fonts.load('500 30px "JetBrains Mono"').then(draw, () => {})
  return tex
}
