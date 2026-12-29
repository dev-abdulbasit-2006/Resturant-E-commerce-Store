import gsap from 'gsap'
import { DRINKS } from './data'
import { CARD, GLASS, H, MAX, SLOT, STOPS, W, Y_LAST, Y_LEAVE, Y_MENU, cardX, frontAt, type StopId } from './layout'
import { clamp, mod, outBack, outCubic } from './math'
import { createWorld, type World } from './world'

export interface EngineOptions {
  /** The flavour on the first screen changed (while it is still pouring in). */
  onDrink: (index: number) => void
  onStop: (id: StopId) => void
}

export type Engine = ReturnType<typeof createEngine>

const N = DRINKS.length

/** Moves the page: swiping between flavours, scrolling, the opening, and glasses flying into the bag. */
export function createEngine(root: HTMLElement, opts: EngineOptions) {
  const all = <T extends HTMLElement = HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)]
  const one = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const sides = (['left', 'right'] as const).map((side) => ({
    side,
    blocks: DRINKS.map((_, i) => {
      const el = one(`[data-side="${side}"][data-drink="${i}"]`)
      return { el, lines: [...el.querySelectorAll<HTMLElement>('[data-line]')] }
    }),
  }))
  const hero = one('[data-part="hero"]')
  const picker = one('[data-part="picker"]')
  const menu = one('[data-part="menu"]')
  const cards = all('[data-part="card"]')
  const cafe = one('[data-part="cafe"]')
  const cafeLines = [...cafe.querySelectorAll<HTMLElement>('[data-line]')]
  const inks = all('[data-ink]')

  let world: World | null = null
  let alive = true
  let onScreen = true

  /** Flavour position (whole numbers are flavours, it runs on for ever) and scroll position. */
  const pos = { s: 0, y: 0 }
  let target = 0
  const open = { pour: 0, glass: 0, ring: 0, bits: 0, word: 0, copy: 0 }
  const lean = { x: 0, y: 0, tx: 0, ty: 0 }
  const hover = DRINKS.map(() => 0)
  let hovered = -1
  let clock = 0
  const flights: { drink: number; p: number; x: number; y: number; h: number }[] = []

  // ---- opening ----------------------------------------------------------------------------------------------------
  let intro: gsap.core.Timeline | null = null
  function playIntro() {
    intro?.kill()
    Object.assign(open, { pour: 0.12, glass: 0, ring: 0, bits: 0, word: 0, copy: 0 })
    intro = gsap
      .timeline()
      .to(open, { pour: 1, duration: 1.55, ease: 'sine.inOut' }, 0)
      .to(open, { word: 1, duration: 1.5, ease: 'none' }, 0.5)
      .to(open, { glass: 1, duration: 1.25, ease: 'back.out(1.15)' }, 0.42)
      .to(open, { ring: 1, duration: 1.1, ease: 'power2.out' }, 1.05)
      .to(open, { bits: 1, duration: 1.5, ease: 'power1.out' }, 1.0)
      .to(open, { copy: 1, duration: 1.0, ease: 'none' }, 1.3)
    if (calm) intro.progress(1)
  }

  // ---- text -------------------------------------------------------------------------------------------------------
  function settle(el: HTMLElement, p: number, q: number, dir: number) {
    const rest = p >= 1 && q <= 0
    el.style.opacity = String(p * (1 - q))
    el.style.transform = rest ? 'none' : `translate3d(${((1 - p) * 46 * dir - q * 40 * dir).toFixed(2)}px, 0, 0)`
    el.style.filter = rest ? 'none' : `blur(${((1 - p) * 6 + q * 6).toFixed(2)}px)`
  }
  /** t at which the wave's edge is at page x. */
  const passes = (x: number) => (frontAt(0) - x) / (frontAt(0) - frontAt(1))

  let drink = -1
  let stop: StopId | '' = ''
  const inkNow = inks.map(() => '')
  function draw() {
    const { s, y } = pos
    const base = Math.floor(s + 1e-6)
    const t = clamp(s - base, 0, 1) < 1e-4 ? 0 : s - base
    const from = mod(base, N)
    const to = mod(base + 1, N)
    const m = clamp(y / Y_MENU)

    world?.render({ time: clock, from, to, t, y, open, lean, hover, flights })

    // ---- first screen: each side changes as the wave runs over it
    hero.style.visibility = m < 0.6 ? 'visible' : 'hidden'
    hero.style.transform = m > 0 ? `translate3d(0, ${(-m * 300).toFixed(2)}px, 0)` : 'none'
    hero.style.opacity = String(1 - clamp(m * 3.2))
    hero.style.pointerEvents = m > 0.05 ? 'none' : ''
    for (const { side, blocks } of sides) {
      blocks.forEach(({ el, lines }, i) => {
        const isFrom = i === from
        const isTo = t > 0 && i === to
        const live = (isFrom && t < 0.5) || (isTo && t >= 0.5)
        el.style.visibility = isFrom || isTo ? 'inherit' : 'hidden'
        el.style.pointerEvents = live ? 'auto' : 'none'
        el.toggleAttribute('inert', !live)
        if (!isFrom && !isTo) return
        lines.forEach((line, n) => {
          const k = n / lines.length
          // the old text makes room before the glass comes past, the new one arrives behind it
          if (isTo) settle(line, outCubic((t - (side === 'left' ? 0.7 : 0.6) - k * 0.1) / 0.2), 0, 1)
          else settle(line, outCubic(open.copy * 1.7 - k * 0.7), clamp((t - 0.03 - k * 0.05) / 0.14), 1)
        })
      })
    }
    picker.style.opacity = String(clamp(open.copy * 2 - 1))

    // ---- menu
    const away = Math.max(0, y - Y_LEAVE) * 0.55
    const pan = clamp((y - Y_MENU) / (Y_LAST - Y_MENU))
    const flood = clamp((y - Y_LEAVE) / (MAX - Y_LEAVE))
    menu.style.visibility = m > 0 && flood < 1 ? 'visible' : 'hidden'
    menu.style.transform = `translate3d(0, ${((1 - m) * H - away).toFixed(2)}px, 0)`
    menu.toggleAttribute('inert', m < 0.9 || flood > 0.3)
    cards.forEach((el, i) => {
      const place = mod(i - from + 1, N)
      el.style.transform = `translate3d(${cardX(place, pan).toFixed(2)}px, 0, 0) scale(${(1 + hover[i] * 0.012).toFixed(4)})`
    })

    // ---- café
    cafe.style.visibility = flood > 0.55 ? 'visible' : 'hidden'
    cafe.toggleAttribute('inert', flood < 0.9)
    cafeLines.forEach((line, n) => {
      const p = outCubic((flood - 0.66 - n * 0.035) / 0.24)
      line.style.opacity = String(p)
      line.style.transform = p >= 1 ? 'none' : `translate3d(0, ${((1 - p) * 34).toFixed(2)}px, 0)`
      line.style.filter = p >= 1 ? 'none' : `blur(${((1 - p) * 7).toFixed(2)}px)`
    })

    // the little map: down on the café, the pin lands, a ring opens round it
    if (flood > 0.5) {
      const near = clamp((flood - 0.72) / 0.28)
      cafe.style.setProperty('--near', (1 - (1 - near) * (1 - near)).toFixed(4))
      cafe.style.setProperty('--pin', outBack(clamp((flood - 0.9) / 0.08)).toFixed(4))
      cafe.style.setProperty('--ring', outCubic((flood - 0.965) / 0.035).toFixed(4))
    }

    // ---- the bar at the top takes the colour of what is under it
    inks.forEach((el, n) => {
      let ink: string
      if (flood > 0.86) ink = 'cafe'
      else if (m > 0.86) ink = 'menu'
      else if (open.pour < 0.2) ink = DRINKS[mod(from - 1, N)].id
      else ink = DRINKS[t >= passes(Number(el.dataset.ink)) ? to : from].id
      if (ink !== inkNow[n]) el.dataset.tone = inkNow[n] = ink
    })

    const nowDrink = t > 0.5 ? to : from
    if (nowDrink !== drink) opts.onDrink((drink = nowDrink))
    const here: StopId = y < Y_MENU * 0.5 ? 'home' : flood < 0.6 ? 'menu' : 'cafe'
    if (here !== stop) opts.onStop((stop = here))
  }

  // ---- moving -----------------------------------------------------------------------------------------------------
  let gliding: gsap.core.Tween | null = null
  let turning: gsap.core.Tween | null = null
  const glide = (y: number, duration = 1.5) => {
    gliding?.kill()
    target = clamp(y, 0, MAX)
    gliding = gsap.to(pos, { y: target, duration: calm ? 0.01 : duration, ease: 'power2.inOut', onComplete: () => (gliding = null) })
  }
  /** Finish a swipe: to flavour position `s`. */
  const turnTo = (s: number, byHand = false) => {
    turning?.kill()
    const d = Math.abs(s - pos.s)
    if (d < 1e-4) return void (pos.s = s)
    turning = gsap.to(pos, { s, duration: calm ? 0.01 : byHand ? 0.35 + 0.85 * Math.min(1, d) : 1.35 + 0.55 * (d - 1), ease: byHand ? 'power2.out' : 'sine.inOut', onComplete: () => (turning = null) })
  }
  const swipe = (dir: 1 | -1) => {
    const goal = turning ? Number(turning.vars.s) : Math.round(pos.s)
    if (Math.abs(goal - pos.s) > 1.2) return
    if (pos.y > 4) glide(0, 1.1)
    turnTo(goal + dir)
  }
  const pick = (index: number) => {
    const at = Math.round(pos.s)
    let d = mod(index - at, N)
    if (d > N / 2) d -= N
    if (d) turnTo(at + d)
  }

  // the wheel: sideways pours, up and down scrolls
  let push = { start: 0, sum: 0, at: -1 }
  let wheelAt = -1
  const release = () => {
    if (push.at < 0) return
    push.at = -1
    const moved = pos.s - push.start
    turnTo(Math.abs(moved) > 0.12 ? push.start + Math.sign(moved) : push.start, true)
  }
  const still = () => Math.abs(pos.s - Math.round(pos.s)) < 0.02
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    if (intro?.isActive() && open.pour < 1) return
    const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY)
    if (sideways && pos.y < 4) {
      if (turning && push.at < 0) return
      if (push.at < 0) push = { start: Math.round(pos.s), sum: 0, at: 0 }
      push.sum = clamp(push.sum + e.deltaX / 700, -0.98, 0.98)
      push.at = gsap.ticker.time
      turnTo(push.start + push.sum, true)
      return
    }
    if (sideways || !still()) return
    gliding?.kill()
    gliding = null
    wheelAt = gsap.ticker.time
    target = clamp(target + e.deltaY, 0, MAX)
  }

  // dragging: a finger or the mouse
  let drag: { id: number; x: number; y: number; s: number; top: number; way: '' | 'x' | 'y' } | null = null
  const scale = () => root.getBoundingClientRect().width / W || 1
  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, [data-part="bag"]') || open.pour < 1) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, s: Math.round(pos.s), top: pos.y, way: '' }
  }
  const onMove = (e: PointerEvent) => {
    const r = root.getBoundingClientRect()
    if (e.pointerType !== 'touch') {
      lean.tx = clamp((e.clientX - r.left) / r.width) - 0.5
      lean.ty = clamp((e.clientY - r.top) / r.height) - 0.5
      const card = (e.target as HTMLElement).closest?.('[data-part="card"]') as HTMLElement | null
      hovered = card ? cards.indexOf(card) : -1
    }
    if (!drag || drag.id !== e.pointerId) return
    const dx = (e.clientX - drag.x) / scale()
    const dy = (e.clientY - drag.y) / scale()
    if (!drag.way) {
      if (Math.hypot(dx, dy) < 8) return
      drag.way = Math.abs(dx) > Math.abs(dy) && pos.y < 4 ? 'x' : 'y'
      if (drag.way === 'x') turning?.kill()
      root.setPointerCapture(drag.id)
    }
    if (drag.way === 'x') {
      turning?.kill()
      turning = gsap.to(pos, { s: drag.s - clamp(dx / 760, -0.98, 0.98), duration: 0.22, ease: 'power2.out' })
    } else if (e.pointerType === 'touch' && still()) {
      gliding?.kill()
      gliding = null
      target = clamp(drag.top - dy * 1.5, 0, MAX)
    }
  }
  const onUp = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return
    const { way, s, x } = drag
    drag = null
    if (way === 'x') {
      const dx = (e.clientX - x) / scale()
      turnTo(Math.abs(dx) > 60 ? s - Math.sign(dx) : s, true)
    } else if (way === 'y') wheelAt = gsap.ticker.time
  }
  const onLeave = () => {
    lean.tx = lean.ty = 0
    hovered = -1
  }
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('[data-part="bag"]')) return
    const order = [0, Y_MENU, Y_LAST, MAX]
    if (e.key === 'ArrowRight' && pos.y < 4) swipe(1)
    else if (e.key === 'ArrowLeft' && pos.y < 4) swipe(-1)
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') glide(order.find((v) => v > target + 2) ?? MAX, 1.3)
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') glide([...order].reverse().find((v) => v < target - 2) ?? 0, 1.3)
    else if (e.key === 'Home') glide(0)
    else if (e.key === 'End') glide(MAX, 2.2)
    else return
    e.preventDefault()
  }
  root.addEventListener('wheel', onWheel, { passive: false })
  root.addEventListener('pointerdown', onDown)
  root.addEventListener('pointermove', onMove)
  root.addEventListener('pointerup', onUp)
  root.addEventListener('pointercancel', onUp)
  root.addEventListener('pointerleave', onLeave)
  root.addEventListener('keydown', onKey)

  const tick = (_: number, delta: number) => {
    if (!world || !onScreen) return
    const ms = Math.min(delta, 60)
    clock += (ms / 1000) * (calm ? 0 : 1)
    world.pace(delta)
    const now = gsap.ticker.time
    if (push.at >= 0 && now - push.at > 0.14) release()
    // a scroll that stops half way comes to rest on the nearer screen
    if (wheelAt >= 0 && now - wheelAt > 0.2 && !drag) {
      wheelAt = -1
      if (target < Y_MENU) target = target > Y_MENU * 0.4 ? Y_MENU : 0
      else if (target > Y_LAST) target = target > Y_LEAVE + (MAX - Y_LEAVE) * 0.35 ? MAX : Y_LAST
    }
    if (!gliding && Math.abs(target - pos.y) > 0.02) {
      pos.y += (target - pos.y) * (1 - Math.exp(-ms * 0.0068))
      if (Math.abs(target - pos.y) <= 0.05) pos.y = target
    }
    const e = 1 - Math.exp(-ms * 0.005)
    lean.x += (lean.tx - lean.x) * e
    lean.y += (lean.ty - lean.y) * e
    hover.forEach((v, i) => (hover[i] = v + ((i === hovered ? 1 : 0) - v) * (1 - Math.exp(-ms * 0.01))))
    draw()
  }
  gsap.ticker.add(tick)
  const watch = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting))
  watch.observe(root)

  draw()
  createWorld(one('[data-part="stage"]'))
    .then((w) => {
      if (!alive) return w.destroy()
      world = w
      // every picture once behind the curtain, so nothing has to be prepared in the middle of a swipe
      Object.assign(open, { pour: 1, glass: 1, ring: 1, bits: 1, word: 1 })
      for (let i = 0; i < N; i++) w.render({ time: 0, from: i, to: mod(i + 1, N), t: 0.5, y: 0, open, lean, hover, flights })
      w.render({ time: 0, from: 0, to: 1, t: 0, y: Y_LEAVE + 300, open, lean, hover, flights: DRINKS.map((_, i) => ({ drink: i, p: 0.5, x: 0, y: 0, h: 100 })) })
      playIntro()
      draw()
    })
    .catch((err) => console.error('The 3D page could not start:', err))

  return {
    swipe,
    pick,
    go: (id: StopId) => glide(STOPS[id], Math.abs(STOPS[id] - pos.y) > 900 ? 2.2 : 1.5),
    /** A glass of this drink flies into the bag; `landed` is called when it is in. */
    fly(index: number, landed: () => void) {
      const from = mod(Math.round(pos.s), N)
      const inMenu = pos.y > Y_MENU * 0.5
      const pan = clamp((pos.y - Y_MENU) / (Y_LAST - Y_MENU))
      const flight = inMenu
        ? { drink: index, p: 0, x: cardX(mod(index - from + 1, N), pan) + CARD.w / 2, y: SLOT.y - 34 + SLOT.h / 2, h: SLOT.h }
        : { drink: index, p: 0, x: GLASS.x, y: GLASS.y, h: GLASS.h }
      if (flights.filter((f) => f.drink === index).length > 1 || calm) return landed()
      flights.push(flight)
      gsap.to(flight, {
        p: 1,
        duration: 0.95,
        ease: 'power1.inOut',
        onComplete: () => {
          const at = flights.indexOf(flight)
          if (at < 0) return
          flights.splice(at, 1)
          landed()
        },
      })
    },
    destroy() {
      alive = false
      intro?.kill()
      turning?.kill()
      gliding?.kill()
      gsap.ticker.remove(tick)
      watch.disconnect()
      world?.destroy()
      root.removeEventListener('wheel', onWheel)
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('keydown', onKey)
    },
  }
}
