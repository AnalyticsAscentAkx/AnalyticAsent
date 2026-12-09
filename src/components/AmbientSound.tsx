'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

// A very quiet ambient sound under the site, made in the browser with no audio file. Its parts, all
// passing through one long soft reverb so they sit in the same room:
//   a low, warm drone (D and A) that breathes in and out about every 12 seconds,
//   a faint wind of filtered noise that swells on its own slower cycle,
//   sparse soft notes from the D major pentatonic scale, one every few seconds, so no two clash,
//   and a deep singing bowl about once a minute.
//
// Browsers only allow sound after the visitor clicks or presses a key, so it starts on the first one
// and fades in slowly. The button shows the current state; pressing it switches. On the tool pages under QUIET_PREFIX it stays off unless the visitor turned it on:
// someone there came to check an invoice. The button bottom left turns it off and the choice is remembered. It goes quiet
// while the tab is hidden.

export const SOUND_KEY = 'aa-sound'
/** Pages where the sound does not start by itself. */
const QUIET_PREFIX = '/afterlabel'

/** Loudness of the whole thing at full swell; 1 would be full scale. */
const LEVEL = 0.04
const FADE_IN = 10
const FADE_OUT = 1.5
/** One breath of the whole sound, in seconds. */
const BREATH = 12
/** D major pentatonic over two octaves, D4 to B5, in Hz. */
const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77]

function stored(): 'on' | 'off' | null {
  try {
    const v = window.localStorage.getItem(SOUND_KEY)
    return v === 'on' || v === 'off' ? v : null
  } catch {
    return null
  }
}

function remember(v: 'on' | 'off') {
  try {
    window.localStorage.setItem(SOUND_KEY, v)
  } catch {
    // Private windows may refuse storage; the button still works for this visit.
  }
}

interface Engine {
  ctx: AudioContext
  master: GainNode
  stop: () => void
}

/** A stereo room: decaying noise, so the reverb has no pattern to hear. */
function room(ctx: AudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  }
  const conv = ctx.createConvolver()
  conv.buffer = buf
  return conv
}

function start(): Engine {
  const ctx = new AudioContext()
  const nodes: AudioScheduledSourceNode[] = []
  const timers = new Set<number>()
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id)
      fn()
    }, ms)
    timers.add(id)
  }

  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  // The breath: the whole sound swells and settles slowly.
  const breath = ctx.createGain()
  breath.gain.value = 0.8
  const breathLfo = ctx.createOscillator()
  breathLfo.frequency.value = 1 / BREATH
  const breathDepth = ctx.createGain()
  breathDepth.gain.value = 0.2
  breathLfo.connect(breathDepth).connect(breath.gain)
  breath.connect(master)
  breathLfo.start()
  nodes.push(breathLfo)

  // Everything is sent dry and into the room; the room is most of what you hear.
  const reverb = room(ctx, 6)
  const wet = ctx.createGain()
  wet.gain.value = 0.75
  reverb.connect(wet).connect(breath)
  const dry = ctx.createGain()
  dry.gain.value = 0.35
  dry.connect(breath)
  const send = (n: AudioNode) => {
    n.connect(dry)
    n.connect(reverb)
  }

  // The drone: D2 and A2, sines, slightly detuned against each other, through a dark filter.
  const warm = ctx.createBiquadFilter()
  warm.type = 'lowpass'
  warm.frequency.value = 420
  warm.Q.value = 0.2
  send(warm)
  for (const [hz, gain, cents] of [
    [73.42, 0.45, -4],
    [73.42, 0.3, 5],
    [110.0, 0.25, 2],
  ]) {
    const osc = ctx.createOscillator()
    osc.frequency.value = hz
    osc.detune.value = cents
    const g = ctx.createGain()
    g.gain.value = gain
    osc.connect(g).connect(warm)
    osc.start()
    nodes.push(osc)
  }

  // The wind: noise through a soft band that drifts slowly, its own swell slower than the breath.
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const nd = noiseBuf.getChannelData(0)
  let brown = 0
  for (let i = 0; i < nd.length; i++) {
    brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02
    nd[i] = brown * 3.5
  }
  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuf
  noise.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 500
  band.Q.value = 0.6
  const sweep = ctx.createOscillator()
  sweep.frequency.value = 1 / 37
  const sweepDepth = ctx.createGain()
  sweepDepth.gain.value = 220
  sweep.connect(sweepDepth).connect(band.frequency)
  const windGain = ctx.createGain()
  windGain.gain.value = 0.06
  const windLfo = ctx.createOscillator()
  windLfo.frequency.value = 1 / 29
  const windDepth = ctx.createGain()
  windDepth.gain.value = 0.05
  windLfo.connect(windDepth).connect(windGain.gain)
  noise.connect(band).connect(windGain)
  send(windGain)
  for (const n of [noise, sweep, windLfo]) {
    n.start()
    nodes.push(n)
  }

  /** One soft note: a sine with a touch of its octave, slow attack, long fade into the room. */
  const note = (hz: number, gain: number, decay: number) => {
    const t = ctx.currentTime
    for (const [ratio, part] of [
      [1, 1],
      [2, 0.12],
      [3, 0.03],
    ]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = hz * ratio
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(gain * part, t + 0.09)
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay / ratio)
      osc.connect(g)
      send(g)
      osc.start(t)
      osc.stop(t + decay + 0.1)
    }
  }

  // Sparse notes from the scale, sometimes a second one a moment later, a step or two away.
  const melody = () => {
    const i = Math.floor(Math.random() * SCALE.length)
    note(SCALE[i], 0.06 + Math.random() * 0.03, 5 + Math.random() * 3)
    if (Math.random() < 0.3) {
      const j = Math.min(SCALE.length - 1, Math.max(0, i + (Math.random() < 0.5 ? -2 : 2)))
      later(() => note(SCALE[j], 0.045, 6), 700 + Math.random() * 900)
    }
    later(melody, 4000 + Math.random() * 6000)
  }
  later(melody, 5000)

  // A deep bowl: D3 with the inharmonic partials of a singing bowl, ringing for a long time.
  const bowl = () => {
    const t = ctx.currentTime
    for (const [ratio, gain, decay] of [
      [1, 0.14, 14],
      [2.71, 0.045, 9],
      [5.15, 0.015, 6],
    ]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = 146.83 * ratio
      // A slow wobble, the beating you hear from a real bowl.
      const wob = ctx.createOscillator()
      wob.frequency.value = 0.6 + Math.random() * 0.6
      const wd = ctx.createGain()
      wd.gain.value = 1.2
      wob.connect(wd).connect(osc.detune)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(gain, t + 0.05)
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
      osc.connect(g)
      send(g)
      osc.start(t)
      wob.start(t)
      osc.stop(t + decay + 0.1)
      wob.stop(t + decay + 0.1)
    }
    later(bowl, 50000 + Math.random() * 25000)
  }
  later(bowl, 15000)

  master.gain.linearRampToValueAtTime(LEVEL, ctx.currentTime + FADE_IN)

  return {
    ctx,
    master,
    stop: () => {
      for (const id of timers) window.clearTimeout(id)
      const t = ctx.currentTime
      master.gain.cancelScheduledValues(t)
      master.gain.setValueAtTime(master.gain.value, t)
      master.gain.linearRampToValueAtTime(0, t + FADE_OUT)
      window.setTimeout(() => {
        for (const n of nodes) n.stop()
        ctx.close()
      }, FADE_OUT * 1000 + 100)
    },
  }
}

export function AmbientSound() {
  const [on, setOn] = useState(false)
  const engine = useRef<Engine | null>(null)
  const quiet = (usePathname() ?? '').startsWith(QUIET_PREFIX)

  const play = () => {
    if (engine.current || typeof AudioContext === 'undefined') return
    engine.current = start()
    setOn(true)
  }
  const stop = () => {
    engine.current?.stop()
    engine.current = null
    setOn(false)
  }

  // Starts on the first click or key press, unless the visitor turned it off before.
  useEffect(() => {
    if (stored() === 'off' || (quiet && stored() !== 'on')) return
    const first = () => {
      if (stored() !== 'off') play()
      window.removeEventListener('pointerdown', first)
      window.removeEventListener('keydown', first)
    }
    window.addEventListener('pointerdown', first)
    window.addEventListener('keydown', first)
    return () => {
      window.removeEventListener('pointerdown', first)
      window.removeEventListener('keydown', first)
    }
  }, [quiet])

  // Quiet while the tab is hidden.
  useEffect(() => {
    const onVisible = () => {
      const e = engine.current
      if (!e) return
      if (document.hidden) e.ctx.suspend()
      else e.ctx.resume()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useEffect(() => () => engine.current?.stop(), [])

  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => {
        // This click must not also count as the "first interaction" that starts the sound.
        e.stopPropagation()
        if (on) {
          remember('off')
          stop()
        } else {
          remember('on')
          play()
        }
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed bottom-4 left-4 z-40 rounded-full border border-[var(--line)] bg-[var(--bg)]/80 px-3 py-1.5 text-xs text-[var(--text-dim)] backdrop-blur transition hover:text-white"
    >
      <span aria-hidden="true">{on ? 'Sound: on' : 'Sound: off'}</span>
      <span className="sr-only">{on ? 'Turn the ambient sound off' : 'Turn the ambient sound on'}</span>
    </button>
  )
}
