import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useCart, type Line } from '../cart'
import { api, NAME, type Product } from '../lib'
import fontUrl from './assets/anybody.woff2'
import { CAFE, DRINKS, money, type Drink } from './data'
import { CARD, H, W, type StopId } from './layout'
import { createEngine, type Engine } from './engine'
import { IconClose, IconLeft, IconMinus, IconPin, IconPlus, IconRight } from './icons'
import { BasketIcon, PersonIcon } from '../icons'
import './coffee-pour.css'

const MOST = 9
const FONT = `@font-face{font-family:'Anybody';src:url(${fontUrl}) format('woff2');font-weight:100 900;font-stretch:50% 150%;font-display:block}`
const vars = (d: Drink) => {
  const t = d.theme
  return { '--mid': t.mid, '--edge': t.edge, '--word': t.word, '--ink': t.ink, '--soft': t.soft, '--line': t.line, '--button': t.button, '--on-button': t.onButton } as CSSProperties
}

/** A number that rolls to its new value, up when it grows and down when it shrinks. */
function Roll({ value, text }: { value: number; text: string }) {
  const last = useRef(value)
  const dir = value >= last.current ? 1 : -1
  useLayoutEffect(() => void (last.current = value), [value])
  return (
    <span className="cp-roll">
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.span
          key={text}
          custom={dir}
          variants={{ from: (d: number) => ({ y: `${d * 90}%`, opacity: 0 }), rest: { y: 0, opacity: 1 }, gone: (d: number) => ({ y: `${d * -90}%`, opacity: 0 }) }}
          initial="from"
          animate="rest"
          exit="gone"
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function Stepper({ qty, min = 1, label, onChange }: { qty: number; min?: number; label: string; onChange: (by: number) => void }) {
  return (
    <div className="cp-stepper" role="group" aria-label={label}>
      <button type="button" aria-label="One less" disabled={qty <= min} onClick={() => onChange(-1)}>
        <IconMinus />
      </button>
      <Roll value={qty} text={String(qty)} />
      <button type="button" aria-label="One more" disabled={qty >= MOST} onClick={() => onChange(1)}>
        <IconPlus />
      </button>
    </div>
  )
}

export function CoffeePourWeb() {
  const root = useRef<HTMLDivElement>(null)
  const engine = useRef<Engine | null>(null)
  const [drink, setDrink] = useState(0)
  const [stop, setStop] = useState<StopId>('home')
  const [chosen, setChosen] = useState<Record<number, number>>({})
  const [qty, setQty] = useState(1)
  const [bagOpen, setBagOpen] = useState(false)
  /** The number on the bag: it changes when a glass lands, not when the button is pressed. */
  const [flying, setFlying] = useState(0)
  const site = useQuery({ queryKey: ['site'], queryFn: () => api<Record<string, string>>('/site') }).data
  // The admin's description and ingredients replace the built-in text.
  const textOf = (i: number) => {
    const p = found[i].data
    const list = p?.ingredients.split(',').map((x) => x.trim()).filter(Boolean)
    return { about: p?.description || DRINKS[i].about, inside: list?.length ? list : DRINKS[i].inside }
  }
  const bag = useCart()
  const count = bag.lines.reduce((n, l) => n + l.qty, 0)
  const found = useQueries({ queries: DRINKS.map((d) => ({ queryKey: ['product', d.slug], queryFn: () => api<Product>(`/products/${d.slug}`), retry: 1 })) })
  const sizeOf = (i: number) => {
    const sizes = found[i].data?.sizes ?? []
    return sizes.find((s) => s.id === chosen[i]) ?? sizes[0]
  }
  const priceOf = (i: number) => (found[i].data?.base_price ?? DRINKS[i].price) + (sizeOf(i)?.extra_price ?? 0)
  const [problem, setProblem] = useState('')
  const why = (i: number) =>
    found[i].isLoading ? 'Still loading, try again in a moment.'
      : found[i].error ? `${DRINKS[i].name} could not be loaded: ${found[i].error.message}`
      : `${DRINKS[i].name} is sold out.`

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const e = createEngine(el, {
      onDrink: (i) => {
        setDrink(i)
        setQty(1)
      },
      onStop: setStop,
    })
    engine.current = e
    return () => {
      e.destroy()
      engine.current = null
    }
  }, [])

  // the page is drawn at 1440 x 810 and scaled to the window; a little of the empty margin may be cut off
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = frame.current
    const el = root.current
    if (!box || !el) return
    const size = () => {
      const { width, height } = box.getBoundingClientRect()
      const k = Math.min(Math.max(width / W, height / H), width / (W - 90), height / (H - 24))
      el.style.transform = `translate(-50%, -50%) scale(${k})`
    }
    size()
    el.focus({ preventScroll: true })
    const watch = new ResizeObserver(size)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])

  const put = (index: number, n: number) => {
    const product = found[index].data
    if (!product?.is_available) {
      setProblem(why(index))
      void found[index].refetch()
      return
    }
    setProblem('')
    const size = sizeOf(index)
    bag.add({ productId: product.id, name: product.name, sizeId: size?.id ?? null, addOnIds: [], detail: size?.name ?? '', price: priceOf(index), qty: n })
    setFlying((f) => f + n)
    engine.current?.fly(index, () => setFlying((f) => Math.max(0, f - n)))
    setQty(1)
  }

  const landed = Math.max(0, count - flying)
  const go = (id: StopId) => engine.current?.go(id)

  const page = (
    <div ref={root} className="cp-root" tabIndex={0} aria-label={NAME}>
      <style>{FONT}</style>

      {/* ───────── the menu lies under the 3D picture, so the glasses can stand out of their cards ───────── */}
      <section className="cp-menu" data-part="menu" aria-label="Menu">
        <h2 className="cp-h2">Our menu</h2>
        <p className="cp-menu-note">Freshly made and delivered to your door.</p>
        {DRINKS.map((d, i) => (
          <article key={d.id} className="cp-card" data-part="card" style={{ ...vars(d), top: CARD.y, width: CARD.w, height: CARD.h }}>
            <span className="cp-card-word" aria-hidden="true" style={{ fontSize: d.word.length > 6 ? 74 : 104, fontStretch: d.word.length > 6 ? '50%' : '72%' }}>
              {d.word}
            </span>
            <div className="cp-card-foot">
              <div>
                <h3>{d.name}</h3>
                <span className="cp-card-price">{money(priceOf(i))}</span>
              </div>
              <button type="button" className="cp-btn" aria-label={`Add ${d.name} to your bag`} onClick={() => put(i, 1)}>
                Add
                <IconPlus />
              </button>
            </div>
          </article>
        ))}
      </section>

      <div className="cp-stage" data-part="stage" />

      {/* ───────── first screen ───────── */}
      <section className="cp-hero" data-part="hero" aria-roledescription="carousel" aria-label="Our food">
        {DRINKS.map((d, i) => (
          <div key={d.id} style={vars(d)}>
            <div className="cp-side cp-left" data-side="left" data-drink={i}>
              <h1 data-line>{d.name}</h1>
              <p data-line>{textOf(i).about}</p>
              <ul data-line>
                {textOf(i).inside.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <div className="cp-side cp-right" data-side="right" data-drink={i}>
              <p data-line>{d.taste}</p>
              <div data-line>
              <div className="cp-sizes" role="radiogroup" aria-label="Size">
                {(found[i].data?.sizes ?? []).map((z) => (
                  <button key={z.id} type="button" role="radio" aria-checked={sizeOf(i)?.id === z.id} onClick={() => setChosen((c) => ({ ...c, [i]: z.id }))}>
                    {sizeOf(i)?.id === z.id && <motion.i layoutId={`size-${d.id}`} transition={{ type: 'spring', stiffness: 480, damping: 36 }} />}
                    <b>{z.name}</b>
                    <span>{money(priceOf(i) - (sizeOf(i)?.extra_price ?? 0) + z.extra_price)}</span>
                  </button>
                ))}
              </div>
              {!!found[i].data?.add_ons.length && <Link to={`/product/${d.slug}`}>Choose extras</Link>}
              </div>
              <hr data-line />
              <div className="cp-order" data-line>
                <Stepper qty={qty} label="How many" onChange={(by) => setQty((q) => Math.min(MOST, Math.max(1, q + by)))} />
                <button type="button" className="cp-btn cp-btn-big" onClick={() => put(i, qty)}>
                  Add
                  <Roll value={priceOf(i) * qty} text={money(priceOf(i) * qty)} />
                </button>
              </div>
            </div>
          </div>
        ))}
        <div className="cp-picker" data-part="picker" data-ink="720">
          <button type="button" aria-label="Previous dish" onClick={() => engine.current?.swipe(-1)}>
            <IconLeft />
          </button>
          {DRINKS.map((d, i) => (
            <button key={d.id} type="button" className="cp-dot" aria-label={d.name} aria-current={i === drink} onClick={() => engine.current?.pick(i)}>
              <i style={{ background: `linear-gradient(${d.theme.ribbon}, ${d.theme.liquid})` }} />
            </button>
          ))}
          <button type="button" aria-label="Next dish" onClick={() => engine.current?.swipe(1)}>
            <IconRight />
          </button>
        </div>
      </section>

      {/* ───────── the café ───────── */}
      <section className="cp-cafe" data-part="cafe" aria-label="Visit us">
        <h2 className="cp-h2" data-line>
          {CAFE.title}
        </h2>
        <p data-line>{CAFE.body}</p>
        <address className="cp-place-card" data-line>
          <span className="cp-map">
            <img src={CAFE.place.aerial} alt="Restaurant area" draggable={false} />
            <i />
            <IconPin size={26} />
          </span>
          <img className="cp-front" src={CAFE.place.front} alt="The restaurant" draggable={false} />
          <span className="cp-where">
            <strong>{site?.address || CAFE.place.street}</strong>
            <span>{site?.area || CAFE.place.near}</span>
            <span>{site?.hours_text || CAFE.place.hours}</span>
          </span>
        </address>
        <div data-line>
          <button type="button" className="cp-btn cp-btn-big" onClick={() => go('menu')}>
            Order now
          </button>
          <Link data-line className="cp-reserve" to="/visit">Reserve a table</Link>
        </div>
      </section>

      {/* ───────── the bar ───────── */}
      <header className="cp-bar">
        <button type="button" className="cp-logo" data-ink="110" aria-label="First screen" onClick={() => go('home')}>
          <span>{NAME}</span>
        </button>
        <nav data-ink="720" aria-label="Page">
          {(
            [
              ['home', 'Home'],
              ['menu', 'Menu'],
              ['cafe', 'Visit us'],
            ] as [StopId, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" aria-current={stop === id} onClick={() => go(id)}>
              {label}
            </button>
          ))}
        </nav>
        <Link to="/login" className="cp-account" data-ink="1270" aria-label="Your account"><PersonIcon /></Link>
        <motion.button
          key="bag"
          type="button"
          className="cp-bag"
          data-ink="1343"
          aria-label={`Your bag, ${count} items`}
          aria-expanded={bagOpen}
          onClick={() => setBagOpen((o) => !o)}
        >
          <motion.span key={landed} initial={landed ? { scale: 1.35, rotate: -10 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 13 }}>
            <BasketIcon />
          </motion.span>
          <b>
            <Roll value={landed} text={String(landed)} />
          </b>
        </motion.button>
              </header>
      <span className="cp-say" aria-live="polite">
        {count ? `${count} in your bag` : ''}
      </span>

      {problem && <button type="button" className="cp-problem" role="alert" onClick={() => setProblem('')}>{problem} (tap to close)</button>}

      <Bag open={bagOpen} onClose={() => setBagOpen(false)} />
    </div>
  )
  return (
    <div ref={frame} className="cp-fit" style={{ background: stop === 'home' ? DRINKS[drink].theme.edge : stop === 'menu' ? '#fff3e2' : '#35150a' }}>
      {page}
    </div>
  )
}

function Bag({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lines, setQty } = useCart()
  const art = (l: Line) => DRINKS.find((d) => d.name === l.name) ?? DRINKS[0]
  return (
    <AnimatePresence>
      {open && (
        <motion.aside className="cp-drawer" data-part="bag" role="dialog" aria-label="Your bag" initial={{ x: 460 }} animate={{ x: 0 }} exit={{ x: 460 }}
          transition={{ type: 'spring', stiffness: 260, damping: 32 }} onWheel={(e) => e.stopPropagation()}>
          <div className="cp-drawer-top">
            <h2>Your bag</h2>
            <button type="button" aria-label="Close" onClick={onClose}><IconClose /></button>
          </div>
          {lines.length === 0 ? (
            <div className="cp-empty"><h3>Nothing in here yet</h3><p>Add something tasty and it lands here.</p></div>
          ) : (
            <>
              <ul className="cp-lines">
                <AnimatePresence initial={false}>
                  {lines.map((l) => (
                    <motion.li key={l.key} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }}>
                      <span className="cp-thumb" style={{ background: `linear-gradient(${art(l).theme.mid}, ${art(l).theme.edge})` }}>
                        <img src={art(l).art.thumb} alt="" draggable={false} />
                      </span>
                      <div>
                        <strong>{l.name}</strong>
                        <span>{l.detail} {money(l.price)}</span>
                        <Stepper qty={l.qty} min={0} label={`${l.name}, how many`} onChange={(by) => setQty(l.key, l.qty + by)} />
                      </div>
                      <em>{money(l.qty * l.price)}</em>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              <div className="cp-total"><span>Subtotal</span><Roll value={lines.reduce((t, l) => t + l.qty * l.price, 0)} text={money(lines.reduce((t, l) => t + l.qty * l.price, 0))} /></div>
              <Link className="cp-place" to="/checkout"><i /><span>Checkout</span></Link>
            </>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
