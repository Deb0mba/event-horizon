import { useEffect, useRef } from 'react'
import { RS_KM, store } from '../state'

export const SECTIONS = ['Approach', 'The Disk', 'Photon Sphere', 'Spaghettification', 'Event Horizon', 'Beyond']

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0')
const clock = (sec: number) => `${pad(sec / 3600)}:${pad((sec / 60) % 60)}:${pad(sec % 60)}.${pad((sec % 1) * 100)}`
const km = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

// Fixed instrument overlay. Values are written straight to text nodes every frame.
// It is a continuously changing visual readout, so it is hidden from screen readers;
// the same facts are in the section copy.
export function HUD() {
  const dist = useRef<HTMLSpanElement>(null)
  const rs = useRef<HTMLSpanElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const proper = useRef<HTMLSpanElement>(null)
  const observer = useRef<HTMLSpanElement>(null)
  const flow = useRef<HTMLSpanElement>(null)
  const fill = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0, lastIdx = -1
    const loop = () => {
      const s = store, r = s.camR, p = s.progress
      const lost = p > 0.86 && p < 0.9 // beyond the horizon no signal gets out
      dist.current!.textContent = lost ? '—' : `${km.format(Math.max(0, (r - 1) * RS_KM))} km`
      rs.current!.textContent = `r = ${r.toFixed(2)} Rs`
      proper.current!.textContent = clock(s.proper)
      observer.current!.textContent = r < 1.12 || lost ? '∞' : clock(s.observer)
      flow.current!.textContent = `×${(Math.sqrt(Math.max(0, 1 - 1 / r)) * (1 - 0.88 * s.hold)).toFixed(3)}`
      fill.current!.style.transform = `scaleX(${p})`
      const idx = Math.min(5, Math.floor(p * 5 + 0.5))
      if (idx !== lastIdx) {
        lastIdx = idx
        label.current!.textContent = `${pad(idx + 1)} / ${SECTIONS[idx]}`
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="hud mono" aria-hidden="true">
      <div className="hud-cell hud-bl">
        <span className="hud-k">Dist. to horizon</span>
        <span className="hud-v" ref={dist} />
        <span className="hud-s" ref={rs} />
      </div>
      <div className="hud-cell hud-bc">
        <span className="hud-s" ref={label} />
        <span className="hud-k hud-hint">Hold anywhere to dilate time</span>
      </div>
      <div className="hud-cell hud-br">
        <span className="hud-row"><span className="hud-k">Proper τ</span><span className="hud-v" ref={proper} /></span>
        <span className="hud-row"><span className="hud-k">Observer t</span><span className="hud-v" ref={observer} /></span>
        <span className="hud-row"><span className="hud-k">dτ/dt</span><span className="hud-s" ref={flow} /></span>
      </div>
      <div className="hud-line"><span ref={fill} /></div>
    </div>
  )
}
