'use client'

import { useEffect, useRef } from 'react'

// A route solver, at rest.
//
// Every engagement on this site is the same shape underneath: a set of points and a constraint,
// and a better way to join them than the one in use. The hero shows that route slowly: the field
// breathes, the solver improves the tour every few seconds and the old route dissolves into the
// new one, and a single light walks the route. It is calm on purpose; nothing flickers.

interface Node {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

export function HeroField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let W = 0
    let H = 0
    let raf = 0
    let running = true
    let last = 0
    let nodes: Node[] = []
    let tour: number[] = []
    let prev: number[] = []
    let changedAt = -Infinity
    let lastRefine = 0

    const resize = () => {
      const parent = canvas.parentElement
      if (!parent) return
      const rect = parent.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = rect.width
      H = rect.height
      canvas.width = Math.floor(W * dpr)
      canvas.height = Math.floor(H * dpr)
      canvas.style.width = `${W}px`
      canvas.style.height = `${H}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const seed = () => {
      const count = W < 640 ? 22 : W < 1100 ? 32 : 42
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        // Drift is very slow on purpose: the field should read as breathing, not moving.
        vx: (Math.random() - 0.5) * 0.02,
        vy: (Math.random() - 0.5) * 0.02,
        r: 1.2 + Math.random() * 1.6,
      }))
      tour = nodes.map((_, i) => i)
      for (let i = 0; i < 3000; i++) anneal(tour, 1 - i / 3000)
      prev = tour.slice()
      changedAt = -Infinity
    }

    const dist = (a: Node, b: Node) => Math.hypot(a.x - b.x, a.y - b.y)

    /** One 2-opt step on `t`: reverse a segment if doing so shortens the tour, or, while `heat` is
     *  high, sometimes when it does not, so the search escapes local minima before it settles. */
    const anneal = (t: number[], heat: number) => {
      const n = t.length
      if (n < 5) return
      const i = 1 + Math.floor(Math.random() * (n - 2))
      const j = i + 1 + Math.floor(Math.random() * (n - i - 1))
      const a = nodes[t[i - 1]]
      const b = nodes[t[i]]
      const c = nodes[t[j]]
      const d = nodes[t[(j + 1) % n]]
      const delta = dist(a, c) + dist(b, d) - dist(a, b) - dist(c, d)
      if (delta < 0 || Math.random() < Math.exp(-delta / (heat * 40 + 0.001))) {
        for (let lo = i, hi = j; lo < hi; lo++, hi--) {
          const x = t[lo]
          t[lo] = t[hi]
          t[hi] = x
        }
      }
    }

    // The solver improves the route once every REFINE ms, and the old route dissolves into the new
    // one over FADE ms, so a change is something you notice slowly rather than a flicker.
    const REFINE = 7000
    const FADE = 4000
    // The light along the route moves this many pixels a second.
    const SPEED = 14
    // One breath of the whole field, in ms.
    const BREATH = 11000

    const refine = (now: number) => {
      prev = tour.slice()
      const next = tour.slice()
      for (let i = 0; i < 400; i++) anneal(next, 0.02)
      tour = next
      changedAt = now
    }

    const path = (t: number[], alpha: number) => {
      ctx.beginPath()
      for (let k = 0; k < t.length; k++) {
        const p = nodes[t[k]]
        if (k === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      }
      ctx.closePath()
      ctx.strokeStyle = `rgba(59, 130, 246, ${alpha})`
      ctx.lineWidth = 1
      ctx.stroke()
    }

    /** The point `along` pixels into the tour, and the points of the trail behind it. */
    const walk = (along: number, trail: number) => {
      const pts: [number, number][] = []
      const n = tour.length
      let total = 0
      for (let k = 0; k < n; k++) total += dist(nodes[tour[k]], nodes[tour[(k + 1) % n]])
      if (!total) return pts
      let at = ((along % total) + total) % total
      // Step backwards from the head, collecting the trail as line points.
      let k = 0
      let seg = dist(nodes[tour[0]], nodes[tour[1 % n]])
      while (at > seg) {
        at -= seg
        k = (k + 1) % n
        seg = dist(nodes[tour[k]], nodes[tour[(k + 1) % n]])
      }
      let a = nodes[tour[k]]
      let b = nodes[tour[(k + 1) % n]]
      const f = seg ? at / seg : 0
      pts.push([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f])
      let left = trail
      let back = at
      while (left > 0) {
        if (back >= left) {
          const g = seg ? (back - left) / seg : 0
          pts.push([a.x + (b.x - a.x) * g, a.y + (b.y - a.y) * g])
          break
        }
        pts.push([a.x, a.y])
        left -= back
        k = (k - 1 + n) % n
        b = a
        a = nodes[tour[k]]
        seg = dist(a, b)
        back = seg
      }
      return pts
    }

    const draw = (now: number) => {
      ctx.clearRect(0, 0, W, H)
      const breath = 0.5 - 0.5 * Math.cos((now / BREATH) * Math.PI * 2)
      const base = 0.12 + breath * 0.12

      // The old route fades out while the new one fades in.
      const f = Math.min(1, Math.max(0, (now - changedAt) / FADE))
      const ease = f * f * (3 - 2 * f)
      if (ease < 1) path(prev, base * (1 - ease))
      path(tour, base * ease)

      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i]
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(147, 197, 253, ${0.3 + breath * 0.2})`
        ctx.fill()
      }

      // One soft light walking the route, its trail fading behind it.
      const pts = walk((now / 1000) * SPEED, 90)
      if (pts.length > 1) {
        const [hx, hy] = pts[0]
        const [tx, ty] = pts[pts.length - 1]
        const grad = ctx.createLinearGradient(hx, hy, tx, ty)
        grad.addColorStop(0, 'rgba(147, 197, 253, 0.55)')
        grad.addColorStop(1, 'rgba(147, 197, 253, 0)')
        ctx.beginPath()
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
        ctx.strokeStyle = grad
        ctx.lineWidth = 1.4
        ctx.lineCap = 'round'
        ctx.stroke()
        const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 14)
        glow.addColorStop(0, `rgba(147, 197, 253, ${0.25 + breath * 0.15})`)
        glow.addColorStop(1, 'rgba(147, 197, 253, 0)')
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(hx, hy, 14, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    resize()
    seed()

    if (reduced) {
      // The settled route, drawn once, with no light moving along it.
      draw(BREATH / 2)
      const onResizeStatic = () => {
        resize()
        seed()
        draw(BREATH / 2)
      }
      window.addEventListener('resize', onResizeStatic)
      return () => window.removeEventListener('resize', onResizeStatic)
    }

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      if (!running) return
      if (t - last < 32) return
      last = t

      for (const p of nodes) {
        p.x += p.vx
        p.y += p.vy
        if (p.x < 0 || p.x > W) p.vx *= -1
        if (p.y < 0 || p.y > H) p.vy *= -1
      }
      if (t - lastRefine > REFINE) {
        lastRefine = t
        refine(t)
      }
      draw(t)
    }

    const onResize = () => {
      resize()
      seed()
    }
    window.addEventListener('resize', onResize)
    const io = new IntersectionObserver((e) => (running = e[0].isIntersecting), {
      threshold: 0.02,
    })
    io.observe(canvas)
    const onVisible = () => (running = !document.hidden)
    document.addEventListener('visibilitychange', onVisible)
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisible)
      io.disconnect()
    }
  }, [])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
