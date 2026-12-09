'use client'

import { useEffect, useRef, useState } from 'react'

// A very quiet ambient sound under the site, made in the browser: a low open fifth through a soft
// filter that swells and settles slowly, and now and then a singing bowl. No audio file is loaded.
//
// Browsers only allow sound after the visitor clicks or presses a key, so it starts on the first one
// and fades in over several seconds. The button bottom left turns it off and the choice is remembered.
// It goes quiet while the tab is hidden.

export const SOUND_KEY = 'aa-sound'

/** Loudness of the whole thing at full swell; 1 would be full scale. */
const LEVEL = 0.035
const FADE_IN = 6
const FADE_OUT = 1.2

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

function start(): Engine {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 700
  filter.Q.value = 0.3
  filter.connect(master)
  master.connect(ctx.destination)

  // The drone: D2, A2, D3 and a quiet E4, each a sine with a slight detune so it beats very slowly.
  const voices = [
    [73.42, 0.5],
    [110.0, 0.35],
    [146.83, 0.22],
    [329.63, 0.05],
  ].map(([hz, gain], i) => {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = hz
    osc.detune.value = (i % 2 ? 1 : -1) * 3
    const g = ctx.createGain()
    g.gain.value = gain
    // Each voice swells on its own slow cycle (20 to 34 seconds), so the chord never sits still.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 1 / (20 + i * 4.5)
    const depth = ctx.createGain()
    depth.gain.value = gain * 0.45
    lfo.connect(depth).connect(g.gain)
    osc.connect(g).connect(filter)
    osc.start()
    lfo.start()
    return [osc, lfo]
  })

  // A singing bowl every 25 to 45 seconds: a few inharmonic partials that ring and decay.
  let timer = 0
  const bowl = () => {
    const t = ctx.currentTime
    const root = [293.66, 220.0, 196.0][Math.floor(Math.random() * 3)]
    for (const [ratio, gain, decay] of [
      [1, 0.18, 9],
      [2.71, 0.06, 6],
      [5.15, 0.025, 4],
    ]) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = root * ratio
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(gain, t + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
      osc.connect(g).connect(master)
      osc.start(t)
      osc.stop(t + decay + 0.1)
    }
    timer = window.setTimeout(bowl, 25000 + Math.random() * 20000)
  }
  timer = window.setTimeout(bowl, 8000)

  master.gain.linearRampToValueAtTime(LEVEL, ctx.currentTime + FADE_IN)

  return {
    ctx,
    master,
    stop: () => {
      window.clearTimeout(timer)
      const t = ctx.currentTime
      master.gain.cancelScheduledValues(t)
      master.gain.setValueAtTime(master.gain.value, t)
      master.gain.linearRampToValueAtTime(0, t + FADE_OUT)
      window.setTimeout(() => {
        for (const v of voices) for (const n of v) n.stop()
        ctx.close()
      }, FADE_OUT * 1000 + 100)
    },
  }
}

export function AmbientSound() {
  const [on, setOn] = useState(false)
  const engine = useRef<Engine | null>(null)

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
    if (stored() === 'off') return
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
  }, [])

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
      {on ? 'Sound off' : 'Sound on'}
    </button>
  )
}
