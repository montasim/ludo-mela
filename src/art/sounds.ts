// Cartoony, bouncy sound effects. All are synthesized with the Web Audio API except the dice roll,
// which uses real recordings from public/sfx (with a synthesized fallback).
// To use your own recordings instead, replace a function body with `new Audio('/sfx/roll.mp3').play()`.
import { useSyncExternalStore } from 'react'

// ---- Settings (volume + vibration), saved on the device ----

export type SoundSettings = { volume: number; vibrate: boolean }
const KEY = 'ludo-mela:sound'
const DEFAULTS: SoundSettings = { volume: 0.7, vibrate: true }

function load(): SoundSettings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

let settings = typeof localStorage === 'undefined' ? DEFAULTS : load()
const listeners = new Set<() => void>()

export function updateSoundSettings(patch: Partial<SoundSettings>) {
  settings = { ...settings, ...patch }
  localStorage.setItem(KEY, JSON.stringify(settings))
  if (master) master.gain.value = loudness(settings.volume)
  listeners.forEach((l) => l())
}

export function useSoundSettings() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => settings,
    () => DEFAULTS,
  )
}

// Ears hear volume logarithmically; squaring makes the slider feel even.
const loudness = (v: number) => v * v * 2.5 // boosted so phone speakers are clearly audible; the limiter prevents distortion

// ---- Audio graph: sounds → master volume → speakers ----

let ctx: AudioContext | null = null
let master: GainNode | null = null

/** Created lazily: browsers only allow sound after the first tap. */
function bus() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = loudness(settings.volume)
    // A gentle limiter so stacked sounds never clip or get harsh.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 8
    master.connect(limiter).connect(ctx.destination)
  }
  // iPhones report 'interrupted' after a call or a trip to the home screen, not only 'suspended'.
  if (ctx.state !== 'running') void ctx.resume()
  return { a: ctx, out: master! }
}

// Wake the sound up on the first tap after coming back to the app (installed apps get paused often).
if (typeof window !== 'undefined')
  window.addEventListener('pointerdown', () => ctx && ctx.state !== 'running' && void ctx.resume(), { capture: true })

type ToneOpts = {
  type?: OscillatorType
  gain?: number
  /** Glide to this pitch over the note. */
  slideTo?: number
  /** Soften bright waves (square/sawtooth) by cutting highs above this Hz. */
  lowpass?: number
  /** Wobble the pitch, like a slide whistle: [speed Hz, depth Hz]. */
  vibrato?: [number, number]
  attack?: number
}

/** One note starting `at` seconds from now, fading out over `dur`. */
function tone(freq: number, at: number, dur: number, { type = 'triangle', gain = 0.12, slideTo, lowpass, vibrato, attack = 0.005 }: ToneOpts = {}) {
  const { a, out } = bus()
  const t = a.currentTime + at
  const osc = a.createOscillator()
  const vol = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  if (vibrato) {
    const lfo = a.createOscillator()
    const depth = a.createGain()
    lfo.frequency.value = vibrato[0]
    depth.gain.value = vibrato[1]
    lfo.connect(depth).connect(osc.frequency)
    lfo.start(t)
    lfo.stop(t + dur + 0.05)
  }
  vol.gain.setValueAtTime(0.0001, t)
  vol.gain.exponentialRampToValueAtTime(gain, t + attack)
  vol.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let node: AudioNode = osc
  if (lowpass) {
    const f = a.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = lowpass
    node = node.connect(f)
  }
  node.connect(vol).connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

/** Tiny burst of filtered noise: the "tick" at the start of a hit. */
function click(at: number, freq: number, gain = 0.12, dur = 0.025) {
  const { a, out } = bus()
  const t = a.currentTime + at
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  const src = a.createBufferSource()
  const f = a.createBiquadFilter()
  const vol = a.createGain()
  src.buffer = buf
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = 1.5
  vol.gain.value = gain
  src.connect(f).connect(vol).connect(out)
  src.start(t)
}

/** Hollow wooden "tok", like dice hitting a board (a woodblock). */
function wood(at: number, pitch: number, gain = 0.16) {
  tone(pitch, at, 0.06, { type: 'sine', gain, slideTo: pitch * 0.85, attack: 0.002 })
  tone(pitch * 2.4, at, 0.025, { type: 'sine', gain: gain * 0.35, attack: 0.002 })
  click(at, pitch * 3, gain * 0.6)
}

/** Bouncy "boing" pop: a quick upward sweep. */
function pop(at: number, from: number, to: number, gain = 0.13, dur = 0.09) {
  tone(from, at, dur, { type: 'sine', gain, slideTo: to, attack: 0.003 })
}

const play = (fn: () => void) => {
  if (settings.volume === 0 || typeof window === 'undefined') return
  try {
    fn()
  } catch {
    // Sound is a nice-to-have; never let it break the game.
  }
}

function buzz(pattern: number[]) {
  if (settings.vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern)
}

// ---- Recorded dice (Kenney "Casino Audio", CC0 — see public/sfx/CREDITS.txt) ----

const DICE_FILES = ['/sfx/dice-roll-1.mp3', '/sfx/dice-roll-2.mp3', '/sfx/dice-roll-3.mp3']
/** Recordings are louder than the synthesized sounds; this evens them out. */
const DICE_GAIN = 0.55

// Start downloading right away so the first roll isn't silent; decode once audio is allowed.
/** One download per file, so the loading screen can count them. */
export const diceDownloads: Promise<ArrayBuffer>[] =
  typeof window === 'undefined' ? [] : DICE_FILES.map((f) => fetch(f).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f)))))
const diceBytes = diceDownloads.length ? Promise.all(diceDownloads) : null
diceBytes?.catch(() => {}) // a failed download just means the fallback sound plays
let diceBuffers: Promise<AudioBuffer[]> | null = null

function playRecordedDice(onFail: () => void) {
  const { a, out } = bus()
  diceBuffers ??= diceBytes ? diceBytes.then((bytes) => Promise.all(bytes.map((b) => a.decodeAudioData(b)))) : Promise.reject()
  diceBuffers.then(
    (bufs) => {
      const src = a.createBufferSource()
      const vol = a.createGain()
      src.buffer = bufs[Math.floor(Math.random() * bufs.length)]
      vol.gain.value = DICE_GAIN
      src.connect(vol).connect(out)
      src.start()
    },
    onFail,
  )
}

/** Fallback dice made in code: fast wooden rattles, then two bounces and a settle. */
function synthDice() {
  ;[0, 0.05, 0.1, 0.16, 0.22, 0.29].forEach((t) => wood(t, 700 + Math.random() * 500, 0.09))
  wood(0.42, 620, 0.18)
  wood(0.53, 680, 0.12)
  wood(0.6, 720, 0.07)
}

// Notes (Hz) in C major for the jingles.
const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5, E6 = 1318.5, G6 = 1568

export const sfx = {
  /** Real dice shaken and thrown (one of three recordings, picked at random). */
  roll: () => play(() => playRecordedDice(() => play(synthDice))),
  /** "Ding-ding-ding!" when a 6 comes up. */
  six: () => play(() => [G5, C6, E6].forEach((f, i) => tone(f, i * 0.07, 0.25, { gain: 0.1 }))),
  /** A bouncy hop per square, `step` seconds apart, climbing in pitch. */
  walk: (steps: number, step: number) =>
    play(() => {
      for (let i = 0; i < steps; i++) pop(i * step + step * 0.3, 260 + i * 30, 520 + i * 45, 0.11)
    }),
  /** Captured: a "bonk" then a slide whistle falling all the way home. */
  capture: (at: number) => {
    play(() => {
      wood(at, 220, 0.22)
      tone(1300, at + 0.06, 0.6, { type: 'sine', gain: 0.1, slideTo: 260, vibrato: [11, 25], attack: 0.02 })
    })
    setTimeout(() => buzz([35, 40, 35]), at * 1000)
  },
  /** Token home: a happy upward run with a sparkle on top. */
  home: (at: number) =>
    play(() => {
      ;[C5, E5, G5, C6].forEach((f, i) => tone(f, at + i * 0.065, 0.16, { gain: 0.11 }))
      tone(G6, at + 0.28, 0.35, { type: 'sine', gain: 0.06 })
    }),
  /** Arrow shortcut: a rising "whoosh" while the token glides, and a twinkle as it lands. */
  slide: (at: number, dur: number) =>
    play(() => {
      tone(380, at, dur, { type: 'sine', gain: 0.09, slideTo: 1500, vibrato: [14, 18], attack: 0.04 })
      tone(190, at, dur, { type: 'triangle', gain: 0.05, slideTo: 750, lowpass: 1400, attack: 0.04 })
      tone(E6, at + dur, 0.12, { type: 'sine', gain: 0.06 })
      tone(G6, at + dur + 0.07, 0.2, { type: 'sine', gain: 0.05 })
    }),
  /** No moves: a playful "wah-wah" (two sagging trombone-ish notes). */
  noMove: () =>
    play(() => {
      tone(392, 0, 0.28, { type: 'sawtooth', gain: 0.06, slideTo: 370, lowpass: 900, vibrato: [6, 6], attack: 0.02 })
      tone(330, 0.3, 0.5, { type: 'sawtooth', gain: 0.06, slideTo: 290, lowpass: 900, vibrato: [6, 8], attack: 0.02 })
    }),
  /** Next player's turn: a bubbly double pop. */
  turn: () =>
    play(() => {
      pop(0, 420, 900, 0.1, 0.07)
      pop(0.09, 520, 1100, 0.08, 0.07)
    }),
  /** Winner: a cheerful fanfare with a trill at the end. */
  win: (at: number) => {
    play(() => {
      const melody: [number, number, number][] = [
        [C5, 0, 0.14], [E5, 0.13, 0.14], [G5, 0.26, 0.14], [C6, 0.39, 0.3],
        [A5, 0.68, 0.14], [C6, 0.81, 0.14], [E6, 0.94, 0.55],
      ]
      melody.forEach(([f, t, d]) => {
        tone(f, at + t, d, { gain: 0.11 })
        tone(f / 2, at + t, d, { type: 'square', gain: 0.03, lowpass: 1200 }) // warm harmony underneath
      })
      for (let i = 0; i < 6; i++) tone(i % 2 ? E6 : G6, at + 1.05 + i * 0.05, 0.08, { type: 'sine', gain: 0.05 })
    })
    setTimeout(() => buzz([60, 50, 60, 50, 160]), at * 1000)
  },
}

/** Every sound with a label, for the sound test screen. */
export const SOUND_LIST: { label: string; play: () => void }[] = [
  { label: 'Dice roll', play: sfx.roll },
  { label: 'Rolled a 6', play: sfx.six },
  { label: 'Token steps', play: () => sfx.walk(4, 0.17) },
  { label: 'Capture', play: () => sfx.capture(0) },
  { label: 'Arrow shortcut', play: () => sfx.slide(0, 0.5) },
  { label: 'Token home', play: () => sfx.home(0) },
  { label: 'No moves', play: sfx.noMove },
  { label: 'Your turn', play: sfx.turn },
  { label: 'Winner', play: () => sfx.win(0) },
]
