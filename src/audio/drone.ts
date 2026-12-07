// Deep ambient drone, all synthesised: detuned saws + sub sine + brown noise
// through a breathing low-pass. Falling deeper closes the filter and drops pitch;
// holding (time dilation) bends everything down another octave.

const BASES = [55, 55, 27.5, 82.41]
const DETUNE = [-7, 7, 0, 0]

class Drone {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private lp!: BiquadFilterNode
  private oscs: OscillatorNode[] = []
  private last = 0
  on = false

  private build() {
    const ctx = (this.ctx = new AudioContext())
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    this.lp = ctx.createBiquadFilter()
    this.lp.type = 'lowpass'
    this.lp.frequency.value = 900
    this.lp.Q.value = 0.9
    this.lp.connect(this.master)

    const types: OscillatorType[] = ['sawtooth', 'sawtooth', 'sine', 'triangle']
    const gains = [0.09, 0.09, 0.45, 0.05]
    BASES.forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = types[i]
      o.frequency.value = f
      o.detune.value = DETUNE[i]
      const g = ctx.createGain()
      g.gain.value = gains[i]
      o.connect(g).connect(this.lp)
      o.start()
      this.oscs.push(o)
    })

    // Brown noise (integrated white noise): the distant roar of the disk.
    const len = ctx.sampleRate * 4
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let acc = 0
    for (let i = 0; i < len; i++) {
      acc = (acc + 0.02 * (Math.random() * 2 - 1)) / 1.02
      d[i] = acc * 3.5
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buf
    noise.loop = true
    const ng = ctx.createGain()
    ng.gain.value = 0.5
    noise.connect(ng).connect(this.lp)
    noise.start()

    // Slow "breathing" on the cutoff.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.06
    const lg = ctx.createGain()
    lg.gain.value = 140
    lfo.connect(lg).connect(this.lp.frequency)
    lfo.start()
  }

  async toggle() {
    if (!this.ctx) this.build()
    const ctx = this.ctx!
    this.on = !this.on
    const t = ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    if (this.on) {
      await ctx.resume()
      this.master.gain.setTargetAtTime(0.32, ctx.currentTime, 0.8)
    } else {
      this.master.gain.setTargetAtTime(0, t, 0.25)
      setTimeout(() => !this.on && ctx.suspend(), 1500)
    }
    return this.on
  }

  /** depth 0..1 = how far you have fallen; hold 0..1 = time dilation */
  update(depth: number, hold: number) {
    if (!this.on || !this.ctx) return
    const now = performance.now()
    if (now - this.last < 80) return
    this.last = now
    const t = this.ctx.currentTime
    this.lp.frequency.setTargetAtTime(110 + 1300 * (1 - depth) ** 2 * (1 - 0.6 * hold), t, 0.3)
    const ratio = 2 ** ((-depth * 700 - hold * 1200) / 1200)
    this.oscs.forEach((o, i) => o.frequency.setTargetAtTime(BASES[i] * ratio, t, 0.25))
  }

  /** a single lub-dub at the event horizon */
  thump() {
    if (!this.on || !this.ctx) return
    const ctx = this.ctx
    ;[0, 0.27].forEach((delay, i) => {
      const t = ctx.currentTime + delay
      const o = ctx.createOscillator()
      o.frequency.setValueAtTime(78, t)
      o.frequency.exponentialRampToValueAtTime(34, t + 0.32)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(i ? 0.9 : 1.4, t + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
      o.connect(g).connect(this.master)
      o.start(t)
      o.stop(t + 0.55)
    })
  }
}

export const drone = new Drone()
