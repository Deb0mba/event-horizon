import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { reducedMotion } from '../state'
import { drone } from '../audio/drone'
import { scrollToTop } from '../scroll'
import { RING_PHRASE } from '../state'
import { Magnetic } from './Magnetic'

const Split = ({ text }: { text: string }) => (
  <span className="split" aria-hidden="true">
    {[...text].map((c, i) => (
      <span className="ch-wrap" key={i}><span className="ch">{c}</span></span>
    ))}
  </span>
)

// Each letter is drawn twice and clipped into a top and bottom half, so it can tear.
const Tear = ({ text }: { text: string }) => (
  <span className="tear-line" aria-hidden="true">
    {[...text].map((c, i) => (
      <span className="L" key={i}><span className="Lt">{c}</span><span className="Lb">{c}</span></span>
    ))}
  </span>
)

const STATS = [
  { label: 'Peak disk temperature', to: 180000, dec: 0, unit: 'K', sr: '180,000 kelvin' },
  { label: 'Orbital speed at 6.5 Rs', to: 0.3, dec: 2, unit: 'c', sr: '0.30 times the speed of light' },
  { label: 'Mass', to: 1, dec: 2, unit: '× 10⁸ M☉', sr: '100 million solar masses' },
  { label: 'Schwarzschild radius', to: 2.95, dec: 2, unit: '× 10⁸ km', sr: '295 million kilometres' },
]
const fmt = (v: number, d: number) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

export function Sections() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const rm = reducedMotion
    const ctx = gsap.context(() => {
      // ── 01 APPROACH: split-letter reveal once the loader hands off ──
      const chars = gsap.utils.toArray<HTMLElement>('.s1 .ch')
      gsap.set(chars, rm ? { autoAlpha: 0 } : { yPercent: 118, rotate: 8 })
      gsap.set('.s1 .reveal', { autoAlpha: 0, y: rm ? 0 : 24 })
      const onStart = () => {
        gsap.to(chars, rm ? { autoAlpha: 1, duration: 1 } : { yPercent: 0, rotate: 0, duration: 1.9, ease: 'expo.out', stagger: 0.05, delay: 0.35 })
        gsap.to('.s1 .reveal', { autoAlpha: 1, y: 0, duration: 1.4, ease: 'expo.out', stagger: 0.12, delay: 1 })
      }
      window.addEventListener('eh:start', onStart, { once: true })

      gsap.timeline({ scrollTrigger: { trigger: '.s1', start: 'top top', end: 'bottom top', scrub: 1 } })
        .to('.s1 .hero-title', rm ? { autoAlpha: 0, duration: 0.5 } : { yPercent: -18, scale: 1.06, autoAlpha: 0, ease: 'power2.in', duration: 0.6 }, 0.3)
        .to('.s1 .out', { autoAlpha: 0, y: rm ? 0 : -30, duration: 0.4, ease: 'power2.in' }, 0.25)

      // ── generic reveal for a pinned (sticky) section: in, hold, out ──
      // The trigger spans 300vh: 0–1 the stage scrolls in, 1–2 it is pinned, 2–3 it leaves.
      const pinned = (sel: string) =>
        gsap.timeline({ scrollTrigger: { trigger: sel, start: 'top bottom', end: 'bottom top', scrub: 1, invalidateOnRefresh: true } }).set({}, {}, 3)
      const reveal = (sel: string) =>
        pinned(sel)
          .fromTo(`${sel} .reveal`, { autoAlpha: 0, y: rm ? 0 : 70 }, { autoAlpha: 1, y: 0, ease: 'expo.out', stagger: 0.08, duration: 0.7 }, 0.45)
          .to(`${sel} .reveal`, { autoAlpha: 0, y: rm ? 0 : -50, ease: 'power4.in', stagger: 0.04, duration: 0.5 }, 1.85)

      // ── 02 THE DISK ──
      reveal('.s2')
      ScrollTrigger.create({
        trigger: '.s2',
        start: 'top 30%',
        once: true,
        onEnter: () =>
          gsap.utils.toArray<HTMLElement>('.count').forEach((el, i) => {
            const o = { v: 0 }, to = Number(el.dataset.to), dec = Number(el.dataset.dec)
            gsap.to(o, { v: to, duration: rm ? 0 : 2.6, delay: i * 0.12, ease: 'expo.out', onUpdate: () => (el.textContent = fmt(o.v, dec)) })
          }),
      })

      // ── 03 PHOTON SPHERE (the ring text itself lives in the shader) ──
      reveal('.s3')

      // ── 04 SPAGHETTIFICATION: letters stretch, tear in half, and drift to the centre ──
      reveal('.s4')
      const tear = pinned('.s4').fromTo('.s4 .tear', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 0.45)
      if (!rm) {
        tear
          .to('.s4 .L', {
            x: (_: number, el: HTMLElement) => (innerWidth / 2 - (el.getBoundingClientRect().left + el.offsetWidth / 2)) * 0.5,
            scaleY: (i: number) => 2.4 + ((i * 37) % 7) / 3,
            ease: 'power2.in',
            duration: 1.1,
            stagger: { each: 0.025, from: 'center' },
          }, 0.95)
          .to('.s4 .Lt', { yPercent: (i: number) => -55 - ((i * 53) % 9) * 9, ease: 'power3.in', duration: 1 }, 1.2)
          .to('.s4 .Lb', { yPercent: (i: number) => 55 + ((i * 29) % 9) * 9, ease: 'power3.in', duration: 1 }, 1.2)
      }
      tear.to('.s4 .tear', { autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, 1.95)

      // ── 05 EVENT HORIZON: one line, one heartbeat ──
      reveal('.s5')
      const beat = () => {
        const el = document.querySelector('.pulse')!
        el.classList.remove('beat')
        void (el as HTMLElement).offsetWidth
        el.classList.add('beat')
        drone.thump()
      }
      ScrollTrigger.create({ trigger: '.s5', start: 'top 15%', onEnter: beat, onEnterBack: beat })

      // ── 06 BEYOND: the white hole ──
      gsap.fromTo('.s6 .reveal', { autoAlpha: 0, y: rm ? 0 : 80 }, {
        autoAlpha: 1, y: 0, stagger: 0.1, duration: 1.6, ease: 'expo.out',
        scrollTrigger: { trigger: '.s6', start: 'top 45%', toggleActions: 'play none none reverse' },
      })
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <main id="journey" ref={root}>
      <section className="sec s1" aria-labelledby="h1">
        <div className="stage">
          <p className="kicker mono reveal out">01 — Approach</p>
          <h1 id="h1" className="hero-title">
            <span className="sr-only">Event Horizon</span>
            <Split text="EVENT" />
            <Split text="HORIZON" />
          </h1>
          <div className="hero-foot out">
            <p className="lede reveal">
              A real-time descent into a supermassive black hole. One hundred million suns, folded into a sphere light cannot leave.
            </p>
            <p className="hint mono reveal">Scroll to fall<span aria-hidden="true"> ↓</span></p>
          </div>
        </div>
      </section>

      <section className="sec s2" aria-labelledby="h2">
        <div className="stage">
          <div className="col">
            <p className="kicker mono reveal">02 — The Disk</p>
            <h2 id="h2" className="display reveal">A storm of plasma, orbiting at a third of the speed of light.</h2>
            <dl className="stats glass reveal">
              {STATS.map((s) => (
                <div className="stat" key={s.label}>
                  <dt className="mono">{s.label}</dt>
                  <dd>
                    <span className="num" aria-hidden="true">
                      <span className="count" data-to={s.to} data-dec={s.dec}>{fmt(0, s.dec)}</span>
                      <span className="unit">{s.unit}</span>
                    </span>
                    <span className="sr-only">{s.sr}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="sec s3" aria-labelledby="h3">
        <div className="stage">
          <div className="col">
            <p className="kicker mono reveal">03 — Photon Sphere</p>
            <h2 id="h3" className="display reveal">At 1.5 Rs, light runs in circles.</h2>
            <p className="body reveal">
              Here a photon can orbit the hole. The words circling it are bent by the same gravity that smears the stars behind it into arcs.
            </p>
            <p className="sr-only">Orbiting text: {RING_PHRASE}</p>
          </div>
        </div>
      </section>

      <section className="sec s4" aria-labelledby="h4">
        <div className="stage">
          <p className="kicker mono reveal">04 — Spaghettification</p>
          <h2 id="h4" className="tear">
            <span className="sr-only">Spaghettification</span>
            <Tear text="SPAGHETTI" />
            <Tear text="FICATION" />
          </h2>
          <p className="body reveal">
            Gravity pulls harder on your feet than on your head. Around a hole this massive that tide only turns lethal deep inside the horizon, so the words go first.
          </p>
        </div>
      </section>

      <section className="sec s5" aria-labelledby="h5">
        <div className="stage">
          <div className="pulse" aria-hidden="true" />
          <p className="kicker mono reveal">05 — Event Horizon</p>
          <h2 id="h5" className="oneline reveal">Past this line, every path leads inward.</h2>
        </div>
      </section>

      <section className="sec s6" aria-labelledby="h6">
        <div className="stage">
          <p className="kicker mono reveal">06 — Singularity / Beyond</p>
          <h2 id="h6" className="display big reveal">Run time backwards and the dark turns white.</h2>
          <p className="body reveal">
            A white hole is a black hole in reverse: a horizon nothing can enter, only leave. It is allowed by the equations, and nobody has ever seen one.
          </p>
          <div className="reveal">
            <Magnetic className="btn" onClick={scrollToTop}>
              <span>Fall again</span>
              <span aria-hidden="true">↺</span>
            </Magnetic>
          </div>
          <p className="credit mono reveal">Ray-traced live in your browser · Schwarzschild geodesics, Doppler beaming, gravitational redshift</p>
        </div>
      </section>
    </main>
  )
}
