import * as THREE from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { DRINKS, type Drink } from './data'
import { WORDS } from './letters'
import { CARD, GLASS, H, SLOT, W, Y_LAST, Y_LEAVE, Y_MENU, MAX, cardX, frontAt } from './layout'
import { BACK, LETTER, LETTER_VERT, PAGE, QUAD, RELIEF, RELIEF_VERT, RING, ROOM, SHADOW } from './shaders'
import { clamp, lerp, outBack, outCubic, ramp, smooth } from './math'
import cafePhoto from './assets/cafe.webp'
import cafeDepth from './assets/cafe-depth.png'

/** Everything the picture depends on. The same numbers always give the same picture. */
export interface Frame {
  /** Seconds, for the things that keep flowing. */
  time: number
  /** Flavour on the page, the one pouring over it, and how far that is (0 to 1). */
  from: number
  to: number
  t: number
  /** Scroll position in page pixels. */
  y: number
  /** Opening: the pour down the page, the glass, the ring, the pieces of fruit, the letters. */
  open: { pour: number; glass: number; ring: number; bits: number; word: number }
  /** Pointer, -0.5 to 0.5. */
  lean: { x: number; y: number }
  /** How much each card is hovered, 0 to 1. */
  hover: number[]
  /** Glasses on their way into the bag. */
  flights: { drink: number; p: number; x: number; y: number; h: number }[]
}

const FOV = 28
const FAR = H / 2 / Math.tan((FOV / 2) * (Math.PI / 180))
const GLASS_RATIO = 1
export const BAG = { x: 1343, y: 47 }

/** Where the pieces float round the glass: cell of the sheet, place from the centre (y up), size, depth, turn, blur. */
interface Bit {
  cell: number
  x: number
  y: number
  s: number
  z: number
  r: number
  blur?: number
}
const BITS: Bit[] = [
  // over the top: fruit left and right, a bean between
  { cell: 0, x: -262, y: 232, s: 176, z: 60, r: 0.1 },
  { cell: 1, x: 286, y: 238, s: 184, z: -40, r: -0.12 },
  { cell: 6, x: -84, y: 262, s: 66, z: -90, r: 0.7 },
  { cell: 2, x: 306, y: 26, s: 138, z: 90, r: 0.3 },
  // leaves down both sides
  { cell: 3, x: -318, y: 62, s: 128, z: -30, r: 0.35 },
  { cell: 5, x: -236, y: -58, s: 104, z: 70, r: -0.5 },
  { cell: 8, x: -262, y: -298, s: 112, z: 30, r: -1.1 },
  { cell: 5, x: 246, y: -92, s: 96, z: -60, r: 1.5 },
  { cell: 8, x: 268, y: -300, s: 104, z: 60, r: 0.6 },
  { cell: 4, x: -186, y: 92, s: 116, z: -120, r: -0.2 },
  // far away and small, close by and out of focus
  { cell: 7, x: -520, y: 258, s: 58, z: -260, r: 0.5, blur: 5 },
  { cell: 6, x: 520, y: 292, s: 52, z: -260, r: -0.4, blur: 5 },
  { cell: 1, x: -668, y: -352, s: 300, z: 330, r: 0.5, blur: 13 },
  { cell: 3, x: 640, y: 322, s: 270, z: 330, r: 2.4, blur: 14 },
]
const CARD_BITS: Bit[] = [
  { cell: 3, x: 122, y: 128, s: 92, z: -40, r: 0.4 },
  { cell: 5, x: -134, y: -96, s: 86, z: -40, r: -0.6 },
  { cell: 0, x: -132, y: 112, s: 112, z: 60, r: 0 },
  { cell: 1, x: 130, y: -104, s: 108, z: 70, r: -0.2 },
]
const LEAVES = [3, 5, 8]

const load = async (src: string) => {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}
const col = (css: string) => new THREE.Color().setStyle(css, THREE.LinearSRGBColorSpace)
const toX = (x: number) => x - W / 2
const toY = (y: number) => H / 2 - y

export type World = Awaited<ReturnType<typeof createWorld>>

export async function createWorld(host: HTMLElement) {
  const canvas = document.createElement('canvas')
  canvas.className = 'cp-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  renderer.autoClear = false
  renderer.setClearColor(0x000000, 0)
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 200, 6000)
  const trash: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(o: T) => (trash.push(o), o)

  const texture = async (src: string, plain = false) => {
    const t = keep(new THREE.Texture(await load(src)))
    t.colorSpace = THREE.NoColorSpace
    t.premultiplyAlpha = !plain
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.anisotropy = 4
    t.needsUpdate = true
    renderer.initTexture(t)
    return t
  }
  const sheets = await Promise.all(
    DRINKS.map(async (d) => {
      const [cup, ring, bits, relief, deep] = await Promise.all([texture(d.art.cup), texture(d.art.ring), texture(d.art.bits), texture(d.art.relief, true), texture(d.art.deep, true)])
      return { cup, ring, bits, relief, deep }
    }),
  )
  const [photo, depth] = await Promise.all([texture(cafePhoto, true), texture(cafeDepth, true)])

  const quad = keep(new THREE.PlaneGeometry(2, 2))
  const glassGeo = keep(new THREE.PlaneGeometry(GLASS_RATIO, 1, 48, 24))
  const bitGeo = keep(new THREE.PlaneGeometry(1, 1, 24, 24))
  const ringGeo = keep(new THREE.PlaneGeometry(1, 1152 / 2040))
  const shadowGeo = keep(new THREE.PlaneGeometry(GLASS_RATIO * 1.5, 1.5))
  const flat = { transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true } as const

  function relief(map: THREE.Texture, height: THREE.Texture, cell: THREE.Vector4, px: [number, number], deep: number, bulge: number, theme: Drink['theme'], blur = 0) {
    return keep(
      new THREE.ShaderMaterial({
        ...flat,
        side: THREE.DoubleSide,
        vertexShader: RELIEF_VERT,
        fragmentShader: RELIEF,
        uniforms: {
          map: { value: map },
          relief: { value: height },
          cell: { value: cell },
          px: { value: new THREE.Vector2(...px) },
          deep: { value: deep },
          bulge: { value: bulge },
          blur: { value: blur },
          alpha: { value: 1 },
          around: { value: col(theme.mid) },
          drift: { value: 0 },
          time: { value: 0 },
        },
      }),
    )
  }
  type Relief = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  const whole = new THREE.Vector4(0, 0, 1, 1)
  const makeGlass = (i: number): Relief => {
    const m = relief(sheets[i].cup, sheets[i].deep, whole, [1 / 1200, 1 / 1200], 0.13, 19, DRINKS[i].theme)
    m.uniforms.drift.value = DRINKS[i].drift
    return new THREE.Mesh(glassGeo, m)
  }
  const makeBit = (i: number, b: Bit): Relief => {
    const cell = new THREE.Vector4((b.cell % 3) / 3, 1 - (Math.floor(b.cell / 3) + 1) / 3, 1 / 3, 1 / 3)
    const leaf = LEAVES.includes(b.cell)
    // the blur is given in page pixels: turn it into pixels of the sheet
    return new THREE.Mesh(bitGeo, relief(sheets[i].bits, sheets[i].relief, cell, [1 / 1920, 1 / 1920], leaf ? 0.07 : 0.2, leaf ? 4 : 9, DRINKS[i].theme, ((b.blur ?? 0) * 640) / b.s))
  }
  const makeShadow = (i: number, tint: string) => {
    const m = keep(new THREE.ShaderMaterial({ ...flat, vertexShader: LETTER_VERT.replace('varying vec3 vP;', 'varying vec3 vP;\n  varying vec2 vUv;').replace('vN =', 'vUv = uv;\n    vN ='), fragmentShader: SHADOW, uniforms: { map: { value: sheets[i].cup }, tint: { value: col(tint) }, alpha: { value: 0.5 } } }))
    return new THREE.Mesh(shadowGeo, m)
  }

  // ---- one world per flavour: `base` is the background and the letters, `top` everything that floats in front
  const loader = new SVGLoader()
  const worlds = DRINKS.map((d, i) => {
    const base = new THREE.Scene()
    const top = new THREE.Scene()
    const back = new THREE.Mesh(quad, keep(new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: BACK, depthTest: false, depthWrite: false, uniforms: { mid: { value: col(d.theme.mid) }, edge: { value: col(d.theme.edge) }, time: { value: 0 }, light: { value: new THREE.Vector2() } } })))
    back.frustumCulled = false
    back.renderOrder = -10
    base.add(back)

    const word = WORDS[d.word]
    const tall = 322
    const sx = 1300 / word.width
    const sy = tall / word.cap
    const letterMat = keep(
      new THREE.ShaderMaterial({
        vertexShader: LETTER_VERT,
        fragmentShader: LETTER,
        uniforms: { face: { value: col(d.theme.word) }, shade: { value: col(d.theme.shade) }, ground: { value: col(d.theme.mid).lerp(col(d.theme.edge), 0.42) }, foot: { value: 0 }, tall: { value: tall } },
      }),
    )
    const letters = word.letters.map((path) => {
      const shapes = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`).paths.flatMap((p) => p.toShapes())
      const geo = keep(new THREE.ExtrudeGeometry(shapes, { depth: 150, bevelEnabled: true, bevelThickness: 34, bevelSize: 20, bevelOffset: -20, bevelSegments: 5, curveSegments: 10 }))
      geo.scale(sx, sy, 0.26)
      geo.computeBoundingBox()
      const box = geo.boundingBox!
      const cx = (box.min.x + box.max.x) / 2
      geo.translate(-cx, -tall / 2, -box.max.z)
      const mesh = new THREE.Mesh(geo, letterMat)
      mesh.userData.x = cx - 650
      base.add(mesh)
      return mesh
    })

    const glass = makeGlass(i)
    const shadow = makeShadow(i, d.theme.edge)
    const ring = [0, 1].map((front) => {
      const m = keep(new THREE.ShaderMaterial({ ...flat, vertexShader: QUAD.replace('vec4(position.xy, 0.0, 1.0)', 'projectionMatrix * modelViewMatrix * vec4(position, 1.0)'), fragmentShader: RING, uniforms: { map: { value: sheets[i].ring }, time: { value: 0 }, shown: { value: 1 }, alpha: { value: 1 }, front: { value: front } } }))
      return new THREE.Mesh(ringGeo, m)
    })
    const bits = BITS.map((b) => {
      const mesh = makeBit(i, b)
      mesh.renderOrder = b.z < 0 ? 1 + b.z / 1000 : 6 + b.z / 1000
      top.add(mesh)
      return mesh
    })
    shadow.renderOrder = 2
    ring[0].renderOrder = 3
    glass.renderOrder = 4
    ring[1].renderOrder = 5
    top.add(shadow, glass, ...ring)
    return { base, top, back, letterMat, letters, glass, shadow, ring, bits }
  })

  // ---- the menu: a glass and a few pieces on every card
  const menu = new THREE.Scene()
  const cards = DRINKS.map((d, i) => {
    const glass = makeGlass(i)
    const shadow = makeShadow(i, d.theme.edge)
    const bits = CARD_BITS.map((b) => {
      const mesh = makeBit(i, b)
      mesh.renderOrder = b.z < 0 ? 1 : 6
      menu.add(mesh)
      return mesh
    })
    shadow.renderOrder = 2
    glass.renderOrder = 4
    menu.add(shadow, glass)
    return { glass, shadow, bits }
  })
  const flyScene = new THREE.Scene()
  const flyers = DRINKS.map((_, i) => {
    const pair = [makeGlass(i), makeGlass(i)]
    flyScene.add(...pair)
    return pair
  })

  // ---- the page itself
  const target = () => keep(new THREE.WebGLRenderTarget(16, 16, { samples: 4, depthBuffer: true, colorSpace: THREE.NoColorSpace }))
  const [now, next] = [target(), target()]
  const page = new THREE.Mesh(
    quad,
    keep(
      new THREE.ShaderMaterial({
        ...flat,
        vertexShader: QUAD,
        fragmentShader: PAGE,
        uniforms: {
          now: { value: now.texture },
          next: { value: next.texture },
          front: { value: 0 },
          down: { value: 0 },
          bottom: { value: 1000 },
          time: { value: 0 },
          two: { value: 0 },
          liquid: { value: new THREE.Color() },
          ribbon: { value: new THREE.Color() },
          dripBody: { value: new THREE.Color() },
          dripRibbon: { value: new THREE.Color() },
        },
      }),
    ),
  )
  // whatever the order of the flavours, it is coffee that rises into the café
  const coffee = DRINKS.find((d) => d.id === 'drink')!.theme
  const room = new THREE.Mesh(
    quad,
    keep(
      new THREE.ShaderMaterial({
        ...flat,
        vertexShader: QUAD,
        fragmentShader: ROOM,
        uniforms: { photo: { value: photo }, depth: { value: depth }, level: { value: 0 }, time: { value: 0 }, lean: { value: new THREE.Vector2() }, zoom: { value: 1.08 }, slide: { value: 0 }, liquid: { value: col(coffee.liquid) }, ribbon: { value: col(coffee.ribbon) } },
      }),
    ),
  )
  const pageScene = new THREE.Scene().add(page)
  const roomScene = new THREE.Scene().add(room)
  page.frustumCulled = room.frustumCulled = false

  host.appendChild(canvas)

  // ---- size: as many pixels as the page really has on screen
  let quality = 1
  let size = ''
  function fit() {
    const r = host.getBoundingClientRect()
    const full = (host.closest('.cp-fit') ?? host).getBoundingClientRect()
    // screen pixels per page pixel, and the empty margin on each side in page pixels
    const s = r.width / W || 1
    const ox = Math.max(0, Math.ceil((full.width - r.width) / 2 / s))
    const oy = Math.max(0, Math.ceil((full.height - r.height) / 2 / s))
    Object.assign(canvas.style, { position: 'absolute', left: `${-ox}px`, top: `${-oy}px`, width: `${W + ox * 2}px`, height: `${H + oy * 2}px` })
    camera.setViewOffset(W, H, -ox, -oy, W + ox * 2, H + oy * 2)
    const k = Math.min(window.devicePixelRatio || 1, 2) * quality
    const w = Math.max(2, Math.round((W + ox * 2) * s * k))
    const h = Math.max(2, Math.round((H + oy * 2) * s * k))
    if (`${w}x${h}` === size) return
    size = `${w}x${h}`
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    now.setSize(w, h)
    next.setSize(w, h)
  }

  const setGlass = (mesh: Relief, x: number, y: number, h: number, time: number, turn: { x?: number; y?: number; z?: number } = {}, z = 0, alpha = 1) => {
    mesh.position.set(toX(x), toY(y), z)
    mesh.scale.setScalar(Math.max(0.001, h))
    mesh.rotation.set(turn.x ?? 0, turn.y ?? 0, turn.z ?? 0)
    mesh.material.uniforms.time.value = time
    mesh.material.uniforms.alpha.value = alpha
    mesh.visible = alpha > 0.001 && h > 1
  }

  /** Lays out one flavour. `d` is where it is: 0 on the page, 1 about to arrive from the right, -1 gone to the left. */
  function pose(i: number, d: number, f: Frame, opening: boolean) {
    const w = worlds[i]
    const { time, lean, open } = f
    const m = clamp(f.y / Y_MENU)
    const calm = 1 - m
    const near = 1 - Math.abs(d)
    w.back.material.uniforms.time.value = time
    w.back.material.uniforms.light.value.set(d * 0.55 + lean.x * 0.05, 0.03 - lean.y * 0.04)

    // letters turn in one after another behind the glass
    const up = 116 + m * 210
    w.letterMat.uniforms.foot.value = up - 161
    w.letters.forEach((mesh, n) => {
      const p = opening ? outCubic(clamp(open.word * 1.5 - n * 0.07)) : d > 0 ? outCubic(clamp((near - 0.26 - n * 0.026) / 0.5)) : 1
      const q = d < 0 ? Math.pow(clamp(-d * 1.25 - n * 0.02), 1.6) : 0
      mesh.position.set(mesh.userData.x + (opening ? 0 : (1 - p) * 330) - q * 380, up - (opening ? (1 - p) * 190 : 0) + Math.sin(time * 0.7 + n * 0.7) * 3 * near, -150 - (1 - p) * 260)
      mesh.rotation.set(opening ? (1 - p) * -1.2 : lean.y * 0.08, (1 - p) * (opening ? 0 : -1.25) + q * 0.9 + lean.x * 0.14 + Math.sin(time * 0.5 + n * 0.55) * 0.035, 0)
      mesh.visible = p > 0.001 && q < 1
    })

    // the glass: on the page, or on its way down into its card
    const pan = clamp((f.y - Y_MENU) / (Y_LAST - Y_MENU))
    const away = Math.max(0, f.y - Y_LEAVE) * 0.55
    const fall = smooth(clamp((m - 0.08) / 0.92))
    const slotX = cardX(1, pan) + CARD.w / 2
    const slotY = SLOT.y - 34 + SLOT.h / 2 + (1 - m) * Y_MENU - away
    const hover = f.hover[i] * m
    const drop = opening ? open.glass : 1
    const bob = Math.sin(time * 1.1) * 5 * (1 - fall) * drop
    const gx = lerp(GLASS.x + d * 700, slotX, fall)
    const gy = lerp(GLASS.y - (1 - drop) * 900 + Math.sin(Math.abs(d) * Math.PI) * 26, slotY - hover * 12, fall) + bob
    const gh = lerp(GLASS.h, SLOT.h * (1 + hover * 0.05), fall)
    const sway = Math.sin(time * 0.8) * 0.05 * (1 - fall)
    const turn = { x: -lean.y * 0.16, y: lean.x * 0.55 * (0.4 + 0.6 * calm) + sway + d * 0.42 + Math.sin(fall * Math.PI * 2) * 0.32, z: -d * 0.2 + Math.sin(fall * Math.PI) * 0.17 + (opening ? (1 - drop) * 0.22 : 0) + Math.sin(time * 0.6) * 0.008 }
    setGlass(w.glass, gx, gy, gh, time, turn)
    w.shadow.position.set(toX(gx) + 16, toY(gy) - 26, 0)
    w.shadow.scale.setScalar(gh)
    w.shadow.rotation.z = turn.z
    w.shadow.material.uniforms.alpha.value = 0.62 * (opening ? clamp(drop * 2 - 1) : 1) * (1 - 0.45 * Math.sin(m * Math.PI))
    w.shadow.material.uniforms.tint.value.copy(col(DRINKS[i].theme.edge)).lerp(col('#4a2412'), clamp(m * 3) * (1 - clamp(m * 4 - 3)))

    // the ring of liquid: poured round once the glass has arrived, falls away with the page
    const shown = opening ? open.ring : d > 0 ? clamp((near - 0.42) / 0.58) : 1
    const lost = clamp(m * 2.6)
    w.ring.forEach((mesh, front) => {
      mesh.visible = shown > 0.001 && lost < 1
      mesh.position.set(toX(gx) - 2, toY(gy) - gh * 0.17 - lost * 120, 0)
      mesh.scale.setScalar(612 * (0.8 + 0.2 * outCubic(shown)) * (1 + lost * 0.5))
      mesh.rotation.set(0, 0, turn.z * 0.6 + Math.sin(time * 0.7) * 0.02)
      const u = mesh.material.uniforms
      u.time.value = time
      u.shown.value = shown
      u.alpha.value = 1 - lost
      u.front.value = front
    })

    // fruit, leaves and beans: thrown out from the glass, always drifting, the near ones move the most
    w.bits.forEach((mesh, n) => {
      const b = BITS[n]
      const far = 1 + b.z / 420
      const s = opening ? clamp(open.bits * 1.7 - n * 0.05) : d > 0 ? clamp((near - 0.2 - (n % 7) * 0.035) / 0.52) : 1
      const out = lerp(0.25, 1, outCubic(s))
      const spill = m * m
      const ph = n * 2.4 + i
      const x = b.x * out + d * 760 * far + b.x * spill * 1.1 + Math.sin(time * 0.55 + ph) * 7
      const y = b.y * out + Math.sin(time * 0.9 + ph * 1.3) * 10 + m * 120 * far - spill * (420 + 60 * (n % 4)) + (d > 0 ? Math.sin(d * Math.PI) * -40 * far : 0)
      mesh.position.set(toX(GLASS.x) + x, toY(GLASS.y) + y, b.z)
      mesh.scale.setScalar(Math.max(0.001, b.s * outBack(s) * (1 - b.z / FAR)))
      mesh.rotation.set(Math.sin(time * 0.7 + ph) * 0.3 - lean.y * 0.4, Math.cos(time * 0.6 + ph) * 0.38 + lean.x * 0.7 + d * 0.9, b.r + Math.sin(time * 0.4 + ph) * 0.14 + d * 1.3 + (1 - s) * 1.6 + spill * (n % 2 ? 1.5 : -1.5))
      mesh.material.uniforms.alpha.value = clamp(s * 3) * (1 - clamp(m * 2.6 - 0.65))
      mesh.visible = s > 0.001 && m < 0.65
    })
  }

  function poseMenu(f: Frame) {
    const m = clamp(f.y / Y_MENU)
    const pan = clamp((f.y - Y_MENU) / (Y_LAST - Y_MENU))
    const away = Math.max(0, f.y - Y_LEAVE) * 0.55
    cards.forEach((c, i) => {
      const place = (i - f.from + 1 + DRINKS.length) % DRINKS.length
      const x = cardX(place, pan) + CARD.w / 2
      const y = SLOT.y - 34 + SLOT.h / 2 + (1 - m) * Y_MENU - away
      const come = place >= 3 ? clamp(pan * 1.5 - 0.1) : clamp(m * 2.3 - 1 - Math.abs(place - 1) * 0.12)
      const mine = place === 1
      const h = f.hover[i]
      const s = outBack(come)
      const sway = Math.sin(f.time * 0.8 + i) * 0.04
      setGlass(c.glass, x, y - h * 12 + (1 - outCubic(come)) * 90, SLOT.h * (0.7 + 0.3 * s) * (1 + h * 0.05), f.time + i * 1.7, { y: sway + h * f.lean.x * 0.5 + (1 - come) * 0.9, z: (1 - come) * 0.2 }, 0, mine ? 0 : clamp(come * 3))
      c.shadow.visible = !mine && come > 0.02
      c.shadow.position.set(toX(x) + 14, toY(y) - 22, 0)
      c.shadow.scale.setScalar(SLOT.h * (0.7 + 0.3 * s))
      c.shadow.material.uniforms.alpha.value = 0.5 * come
      c.bits.forEach((mesh, n) => {
        const b = CARD_BITS[n]
        const p = outBack(clamp((mine ? clamp(m * 3 - 2) : come) * 1.5 - n * 0.12))
        const k = (0.5 + 0.5 * p) * (1 + h * 0.14)
        const ph = n * 2.1 + i * 1.3
        mesh.visible = p > 0.01
        mesh.position.set(toX(x) + b.x * k, toY(y) + b.y * k + Math.sin(f.time * 0.9 + ph) * 6, b.z)
        mesh.scale.setScalar(Math.max(0.001, b.s * p * (1 - b.z / FAR)))
        mesh.rotation.set(Math.sin(f.time * 0.7 + ph) * 0.25, Math.cos(f.time * 0.6 + ph) * 0.35, b.r + Math.sin(f.time * 0.4 + ph) * 0.12 + h * 0.25)
      })
    })
  }

  function render(f: Frame) {
    const opening = f.open.pour < 1 || f.open.glass < 1 || f.open.ring < 1 || f.open.bits < 1 || f.open.word < 1
    const m = clamp(f.y / Y_MENU)
    camera.position.set(f.lean.x * 110 * (1 - m), -f.lean.y * 60 * (1 - m), FAR)
    camera.lookAt(0, 0, 0)
    const two = f.t > 0 && f.t < 1
    const scrolled = f.y > 0
    const u = page.material.uniforms
    u.time.value = f.time

    renderer.setRenderTarget(now)
    if (m < 1) {
      if (f.open.pour < 1) {
        // the opening: the flavour before is already on the page, and the first one floods down over it
        const before = (f.from + DRINKS.length - 1) % DRINKS.length
        renderer.clear()
        pose(before, 0, f, false)
        renderer.render(worlds[before].base, camera)
        renderer.render(worlds[before].top, camera)
        renderer.setRenderTarget(next)
        renderer.clear()
        pose(f.from, 0, f, opening)
        renderer.render(worlds[f.from].base, camera)
        renderer.render(worlds[f.from].top, camera)
      } else {
        renderer.clear()
        pose(f.from, -f.t, f, opening)
        renderer.render(worlds[f.from].base, camera)
        if (!scrolled) renderer.render(worlds[f.from].top, camera)
        if (two) {
          renderer.setRenderTarget(next)
          renderer.clear()
          pose(f.to, 1 - f.t, f, false)
          renderer.render(worlds[f.to].base, camera)
          renderer.render(worlds[f.to].top, camera)
        }
      }
    } else pose(f.from, 0, f, false)

    renderer.setRenderTarget(null)
    renderer.clear()
    if (m < 1) {
      const pouring = f.open.pour < 1
      const flood = DRINKS[pouring ? f.from : f.to].theme
      u.two.value = two || pouring ? 1 : 0
      u.down.value = pouring ? 1 : 0
      u.front.value = pouring ? lerp(-60, H + 260, f.open.pour) : frontAt(f.t)
      u.liquid.value.copy(col(flood.liquid))
      u.ribbon.value.copy(col(flood.ribbon))
      u.dripBody.value.copy(col(DRINKS[f.from].theme.liquid))
      u.dripRibbon.value.copy(col(DRINKS[f.from].theme.ribbon))
      u.bottom.value = scrolled ? H + 20 - m * (H + 190) : 1000
      renderer.render(pageScene, camera)
    }
    if (scrolled) {
      if (f.y < MAX) {
        poseMenu(f)
        renderer.render(menu, camera)
        renderer.render(worlds[f.from].top, camera)
      }
      const c = clamp((f.y - Y_LEAVE) / (MAX - Y_LEAVE))
      if (c > 0) {
        const r = room.material.uniforms
        r.level.value = lerp(H + 190, -300, c)
        r.time.value = f.time
        r.lean.value.set(-f.lean.x * 0.035 + Math.sin(f.time * 0.3) * 0.004, f.lean.y * 0.024)
        r.zoom.value = 1.2 - 0.12 * outCubic(c)
        r.slide.value = (1 - c) * 0.03
        renderer.render(roomScene, camera)
      }
    }
    if (f.flights.length) {
      flyers.forEach((pair) => pair.forEach((g) => (g.visible = false)))
      const used = DRINKS.map(() => 0)
      for (const fl of f.flights) {
        const g = flyers[fl.drink][used[fl.drink]++ % 2]
        const e = ramp(0, 1, fl.p)
        const x = lerp(fl.x, BAG.x, e)
        const y = lerp(fl.y, BAG.y, e) - Math.sin(fl.p * Math.PI) * 120
        const h = fl.h * (1 + 0.08 * Math.sin(Math.min(1, fl.p * 4) * Math.PI)) * (1 - 0.92 * smooth(clamp((fl.p - 0.06) / 0.94)))
        setGlass(g, x, y, h, f.time, { y: Math.sin(fl.p * Math.PI) * 0.9, z: -Math.sin(fl.p * Math.PI) * 0.7 }, 0, 1 - clamp((fl.p - 0.94) / 0.06))
      }
      renderer.render(flyScene, camera)
    }
  }

  // ---- slower machines get fewer pixels instead of fewer frames
  let slow = 0
  function pace(ms: number) {
    if (quality < 0.6) return
    slow = ms > 26 && ms < 200 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 45) {
      quality *= 0.8
      slow = 0
    }
  }

  fit()
  return {
    render(f: Frame) {
      fit()
      render(f)
    },
    pace,
    destroy() {
      canvas.remove()
      trash.forEach((o) => o.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
