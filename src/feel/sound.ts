/**
 * Wooden sounds, synthesised with the Web Audio API so there are no files to
 * load. A knock is a short sine that drops in pitch (the body of the wood) plus a
 * band-passed noise burst (the click of contact). Every play nudges pitch a few
 * percent so repeats don't sound robotic.
 */

export type Sound = 'pick' | 'turn' | 'lock' | 'miss' | 'bump' | 'stamp' | 'boom' | 'rattle' | 'win' | 'copy'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
let muted = false

function audio() {
  if (ctx) return ctx
  // iOS 17+: play like media, so the Ring/Silent switch doesn't silence the game.
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession
  if (session) {
    try {
      session.type = 'playback'
    } catch {
      /* not allowed here */
    }
  }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.6
  master.connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return ctx
}

/** Browsers only start audio after a gesture: call this from every tap or key press. */
export function unlockAudio(fromGesture = true) {
  // A closed context can't come back: start a fresh one.
  if (ctx && ctx.state === 'closed') ctx = null
  const c = audio()
  if (!c) return
  if (c.state === 'running') return
  // Safari reports 'interrupted' after a call, a lock or an app switch; resume from that too.
  void c.resume().catch(() => {})
  // Play a silent sample inside the gesture: that fully wakes iOS audio. Keep doing it on every
  // gesture until audio runs, since iOS ignores some of them (a pointerdown, a scroll).
  if (fromGesture) {
    const src = c.createBufferSource()
    src.buffer = c.createBuffer(1, 1, c.sampleRate)
    src.connect(c.destination)
    src.start(0)
  }
}

export function setMuted(on: boolean) {
  muted = on
  if (master && ctx) master.gain.setTargetAtTime(on ? 0 : 0.6, ctx.currentTime, 0.02)
}

const vary = (v: number, amount = 0.05) => v * (1 + (Math.random() * 2 - 1) * amount)

/** The wooden body: a sine that falls quickly in pitch and dies away. */
function body(c: AudioContext, at: number, freq: number, decay: number, level: number) {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq * 1.6, at)
  osc.frequency.exponentialRampToValueAtTime(freq, at + 0.012)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(level, at + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay)
  osc.connect(gain).connect(master!)
  osc.start(at)
  osc.stop(at + decay + 0.02)
}

/** The click of contact, or a puff of dust: filtered noise. */
function grain(c: AudioContext, at: number, freq: number, q: number, decay: number, level: number, type: BiquadFilterType = 'bandpass') {
  const src = c.createBufferSource()
  src.buffer = noise
  const filter = c.createBiquadFilter()
  filter.type = type
  filter.frequency.value = freq
  filter.Q.value = q
  const gain = c.createGain()
  gain.gain.setValueAtTime(level, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay)
  src.connect(filter).connect(gain).connect(master!)
  src.start(at, Math.random() * 0.3)
  src.stop(at + decay + 0.02)
}

/** A struck wooden bar, for the win: a fundamental plus the bar's bright fourth partial. */
function bar(c: AudioContext, at: number, freq: number) {
  body(c, at, freq, 0.55, 0.32)
  body(c, at, freq * 3.98, 0.12, 0.06)
  grain(c, at, freq * 2, 3, 0.03, 0.08)
}

/** Plays a sound, `delay` seconds from now. */
export function play(sound: Sound, delay = 0) {
  if (muted) return
  const c = audio()
  if (!c) return
  // Audio still waking up: resume, then play this sound instead of dropping it.
  if (c.state !== 'running') {
    void c
      .resume()
      .then(() => c.state === 'running' && play(sound, delay))
      .catch(() => {})
    return
  }
  const t = c.currentTime + delay
  switch (sound) {
    case 'pick':
      grain(c, t, vary(2600), 1.5, 0.035, 0.18)
      body(c, t, vary(900), 0.03, 0.08)
      break
    case 'turn':
      body(c, t, vary(1250), 0.03, 0.12)
      grain(c, t, vary(3200), 2, 0.02, 0.1)
      break
    case 'lock':
      // Clack, then the small click of it seating.
      body(c, t, vary(430), 0.09, 0.5)
      grain(c, t, vary(1800), 1.2, 0.04, 0.35)
      body(c, t + 0.045, vary(820), 0.035, 0.18)
      grain(c, t + 0.045, vary(4200), 3, 0.02, 0.12)
      break
    case 'miss':
      grain(c, t, vary(900), 0.8, 0.12, 0.12, 'lowpass')
      break
    case 'bump':
      body(c, t, vary(170, 0.08), 0.08, 0.35)
      grain(c, t, vary(600), 1, 0.05, 0.15, 'lowpass')
      break
    case 'stamp':
      // A heavy block into soft wood, and the dust it kicks up.
      body(c, t, vary(95, 0.1), 0.22, 0.75)
      grain(c, t, vary(1400), 0.9, 0.05, 0.3)
      grain(c, t + 0.01, vary(500), 0.6, 0.3, 0.08, 'lowpass')
      break
    case 'boom':
      // The last wave: lower, louder and longer, with a deep sub knock under it.
      body(c, t, vary(70, 0.06), 0.42, 1)
      body(c, t, vary(140, 0.06), 0.2, 0.5)
      grain(c, t, vary(1100), 0.8, 0.07, 0.4)
      grain(c, t + 0.015, vary(380), 0.5, 0.45, 0.14, 'lowpass')
      break
    case 'rattle':
      body(c, t, vary(700, 0.3), 0.025, 0.12)
      grain(c, t, vary(2400, 0.3), 2, 0.02, 0.12)
      break
    case 'copy':
      // A rubber stamp: a soft press, then a light lift off the paper.
      body(c, t, vary(620), 0.05, 0.22)
      grain(c, t, vary(1500), 1, 0.04, 0.16, 'lowpass')
      body(c, t + 0.07, vary(1500), 0.025, 0.1)
      grain(c, t + 0.07, vary(3800), 3, 0.015, 0.08)
      break
    case 'win':
      ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bar(c, t + i * 0.09, f))
      break
  }
}
