import { useQuery } from "@tanstack/react-query";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type PanInfo } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../cart";
import { api, rs, type Product } from "../lib";
import CAFE_BG from "../showcase/assets/cafe.webp";
import { CAFE, DRINKS } from "../showcase/data";
import { ChocoWave, Drip } from "./Liquid";

/*
 * Three scenes on one pinned screen, driven by scrolling (p counts screens scrolled):
 *   0 to 1  the banner lifts away, sauce drips over the menu, the dish flies into its card
 *   1 to 2  the menu row slides sideways
 *   2 to 3  a chocolate wave rolls up and brings the café with it
 */

// Floating ingredients: cell of the 3x3 sheet, left %, top %, size in px.
const BITS = [[0, 1, 18, 58], [1, 80, 12, 66], [3, 3, 66, 52], [4, 82, 56, 56], [6, 14, 2, 36], [8, 72, 80, 46], [2, 44, -2, 34]];
const bit = (sheet: string, cell: number, size: number) => ({
  width: size, height: size, backgroundImage: `url(${sheet})`, backgroundSize: "300%",
  backgroundPosition: `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 50}%`,
});
const clamp = (v: number) => Math.min(1, Math.max(0, v));
type Box = { x: number; y: number; w: number };
const relative = (el: Element, to: Element): Box => {
  const a = el.getBoundingClientRect(), b = to.getBoundingClientRect();
  return { x: a.x - b.x, y: a.y - b.y, w: (el as HTMLElement).offsetWidth };
};

export default function MobileHome() {
  const [{ index, prev }, setPage] = useState({ index: 0, prev: 0 });
  const d = DRINKS[index];
  const show = (i: number) => setPage((s) => ({ index: (i + DRINKS.length) % DRINKS.length, prev: s.index }));
  const all = useQuery({ queryKey: ["home-products"], queryFn: () => api<{ items: Product[] }>("/products?page_size=50"), retry: 2 });
  const site = useQuery({ queryKey: ["site"], queryFn: () => api<Record<string, string>>("/site") }).data;
  const found = (slug: string) => all.data?.items.find((x) => x.slug === slug);
  const add = useCart((s) => s.add);
  const [message, setMessage] = useState("");
  const still = useReducedMotion();

  const track = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), banner = useRef<HTMLDivElement>(null);
  const heroBox = useRef<HTMLDivElement>(null), row = useRef<HTMLDivElement>(null);
  // Screen measurements, refreshed when the screen or chosen dish changes.
  const geo = useRef({ h: 700, from: { x: 0, y: 0, w: 1 }, to: { x: 0, y: 0, w: 1 }, rowStart: 0, rowEnd: 0 });
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  const p = useTransform(scrollYProgress, (v) => v * 3);

  useLayoutEffect(() => {
    const measure = () => {
      const view = stage.current!, list = row.current!;
      const card = list.children[index] as HTMLElement;
      const max = Math.max(0, list.scrollWidth - view.clientWidth);
      const centred = Math.min(max, Math.max(0, card.offsetLeft - (view.clientWidth - card.offsetWidth) / 2));
      const inCard = relative(card.querySelector("img.card-dish")!, list);
      const listTop = list.offsetTop;
      geo.current = {
        h: view.clientHeight,
        from: relative(heroBox.current!, banner.current!),
        to: { x: inCard.x - centred, y: listTop + inCard.y, w: inCard.w },
        rowStart: -centred,
        rowEnd: index === DRINKS.length - 1 ? 0 : -max,
      };
      p.set(scrollYProgress.get() * 3 + 0.0001);
      p.set(scrollYProgress.get() * 3);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, [index]);

  const bannerY = useTransform(p, (v) => -clamp(v) * (geo.current.h + 190));
  const dripSize = useTransform(p, [0, 0.45, 1], [0.3, 1.25, 0.8]);
  const rowX = useTransform(p, (v) => geo.current.rowStart + (geo.current.rowEnd - geo.current.rowStart) * clamp(v - 1));
  const menuRise = useTransform(p, (v) => (still ? 0 : (1 - clamp(v)) * 90));
  const visitY = useTransform(p, (v) => (1 - clamp(v - 2)) * (geo.current.h + 180));
  const waveX = useTransform(p, (v) => `${-50 * clamp(v - 2)}%`);
  const visitText = useTransform(p, [2.6, 3], [0, 1]);

  // The banner dish flies into its menu card.
  const flying = useTransform(p, (v) => !still && v > 0.02 && v < 0.98);
  const t = useTransform(p, (v) => clamp(v));
  const mix = (key: "x" | "y" | "w") => (v: number) => geo.current.from[key] + (geo.current.to[key] - geo.current.from[key]) * v;
  const flyX = useTransform(t, mix("x")), flyY = useTransform(t, mix("y"));
  const flyScale = useTransform(t, (v) => mix("w")(v) / geo.current.from.w);
  const flyTurn = useTransform(t, (v) => Math.sin(v * Math.PI) * -22);
  const flyShow = useTransform(flying, (v) => (v ? 1 : 0));
  const realShow = useTransform(flying, (v) => (v ? 0 : 1));

  // If scrolling stops halfway through a liquid transition, finish it.
  const touching = useRef(false), direction = useRef(1), idle = useRef(0);
  const settle = () => {
    clearTimeout(idle.current);
    idle.current = window.setTimeout(() => {
      const v = p.get(), h = geo.current.h;
      if (touching.current || still) return;
      const start = v > 0.02 && v < 0.98 ? 0 : v > 2.02 && v < 2.98 ? 2 : null;
      if (start === null) return;
      const goal = direction.current > 0 ? start + 1 : start;
      scrollTo({ top: goal * h, behavior: "smooth" });
    }, 160);
  };
  useMotionValueEvent(p, "change", (v) => {
    const before = p.getPrevious() ?? v;
    if (v !== before) direction.current = v > before ? 1 : -1;
    settle();
  });
  useEffect(() => () => clearTimeout(idle.current), []);

  useEffect(() => { document.documentElement.style.setProperty("--hero-ink", d.theme.ink); }, [d]);
  useEffect(() => { DRINKS.forEach((x) => { new Image().src = x.art.cup; new Image().src = x.art.ring; }); }, []);

  function addToCart(slug: string) {
    const item = found(slug);
    if (!item?.is_available) {
      setMessage(item ? `${item.name} is sold out.` : all.isLoading ? "Still loading, try again." : "Cannot reach the restaurant. Check that the server is running.");
      void all.refetch();
      return;
    }
    const size = item.sizes[0];
    add({ productId: item.id, name: item.name, sizeId: size?.id ?? null, addOnIds: [], detail: size?.name ?? "", price: item.base_price + (size?.extra_price ?? 0), qty: 1 });
    setMessage(`${item.name} added to your bag.`);
  }
  const priceOf = (slug: string, fallback: number) => {
    const item = found(slug);
    return item ? item.base_price + (item.sizes[0]?.extra_price ?? 0) : fallback;
  };

  // A sideways swipe on the menu scrolls the page, which slides the row with the finger.
  const swipeMenu = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.delta.x) <= Math.abs(info.delta.y)) return;
    const length = Math.abs(geo.current.rowEnd - geo.current.rowStart) || 1;
    const sign = geo.current.rowEnd < geo.current.rowStart ? -1 : 1;
    scrollBy({ top: (sign * info.delta.x * geo.current.h) / length, behavior: "instant" });
  };
  const item = found(d.slug);
  const splash = (front: boolean) => (
    <motion.img key={`${d.id}-${front}`} src={d.art.ring} alt="" aria-hidden draggable={false}
      className={`pointer-events-none absolute left-1/2 top-[38%] w-[132%] max-w-none ${front ? "z-20" : ""}`}
      style={{ x: "-50%", clipPath: front ? "inset(52% 0 0 0)" : undefined }}
      initial={{ scale: 0.3, rotate: -35, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
  );

  return (
    <div ref={track} className="mstage relative h-[400svh]" style={{ marginInline: "calc(50% - 50vw)" }}
      onTouchStart={() => (touching.current = true)} onTouchEnd={() => { touching.current = false; settle(); }}>
      {/* targets for the header tabs */}
      <span id="home" className="absolute top-0" />
      <span id="our-menu" className="absolute top-[100svh]" />
      <span id="visit-us" className="absolute top-[300svh]" />
      <div ref={stage} className="sticky top-0 h-[100svh] overflow-hidden bg-[#fff4e3]">
        {/* scene 2: menu */}
        <motion.section aria-label="Our menu" className="absolute inset-0 text-[#2a1006]" style={{ touchAction: "pan-y" }} onPan={swipeMenu}>
          <motion.div className="px-5 pt-28" style={{ y: menuRise }}>
            <h2 className="text-4xl font-extrabold">Our menu</h2>
            <p className="text-sm">Freshly made and delivered. Swipe to see more.</p>
          </motion.div>
          <div ref={row} className="absolute left-0 top-48 flex gap-4 px-5" style={{ width: "max-content", transform: "none" }}>
            {DRINKS.map((x, i) => {
              const dish = found(x.slug);
              return (
                <motion.article key={x.id} className="mcard" style={{ x: rowX, color: x.theme.ink, background: `radial-gradient(circle at 50% 38%, ${x.theme.mid}, ${x.theme.edge})` }}>
                  <p className="mcard-word" style={{ color: x.theme.word, fontSize: `${Math.min(3.6, 21 / x.word.length)}rem` }}>{x.word}</p>
                  <div className="relative min-h-0 flex-1">
                    <motion.img src={x.art.cup} alt="" draggable={false} className="card-dish absolute inset-0 m-auto aspect-square max-h-full w-full object-contain"
                      style={{ opacity: i === index ? realShow : 1 }} />
                    {[[0, "2%", "4%"], [1, "78%", "12%"], [4, "80%", "72%"]].map(([cell, left, top], n) => (
                      <span key={n} aria-hidden className="float absolute bg-no-repeat" style={{ ...bit(x.art.bits, Number(cell), 42), left, top, animationDelay: `${-n}s` }} />
                    ))}
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <Link to={`/product/${x.slug}`} className="min-w-0">
                      <h3 className="text-lg font-extrabold leading-tight">{dish?.name ?? x.name}</h3>
                      <p className="text-sm">{rs(priceOf(x.slug, x.price))}</p>
                    </Link>
                    <button className="min-h-11 shrink-0 rounded-full px-5 font-bold" style={{ background: x.theme.button, color: x.theme.onButton }} onClick={() => addToCart(x.slug)}>
                      {dish && !dish.is_available ? "Sold out" : "Add +"}
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
          <div className="absolute inset-x-0 bottom-5 px-5 text-center text-sm">
            <p role="status" className="min-h-5 font-semibold">{message}</p>
            <Link to="/menu" className="font-bold underline">Search the full menu</Link>
          </div>
        </motion.section>

        {/* scene 1: banner, with the sauce hanging under it */}
        <motion.section ref={banner} aria-roledescription="carousel" className="absolute inset-0 z-10" style={{ y: bannerY, color: d.theme.ink, touchAction: "pan-y" }}
          onPanEnd={(_, info) => Math.abs(info.offset.x) > 45 && Math.abs(info.offset.x) > Math.abs(info.offset.y) && show(index + (info.offset.x < 0 ? 1 : -1))}>
          <motion.div aria-hidden className="absolute inset-x-0 top-[calc(100%-1px)] h-40 origin-top" style={{ scaleY: dripSize }}>
            <Drip color={d.theme.edge} />
          </motion.div>
          <div className="flex h-full flex-col overflow-hidden px-4 pb-3 pt-28 text-center" style={{ background: DRINKS[prev].theme.edge }}>
            {/* the sauce "sea" that rises with each new dish */}
            <motion.div key={d.id} aria-hidden className="absolute inset-0" initial={{ y: "105%" }} animate={{ y: 0 }}
              transition={{ duration: 0.7, ease: [0.3, 0.7, 0.2, 1] }}
              style={{ background: `radial-gradient(circle at 50% 42%, ${d.theme.mid}, ${d.theme.edge} 78%)` }}>
              <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="absolute bottom-full h-10 w-full" fill={d.theme.edge}>
                <path d="M0 10V6Q12 0 25 5T50 5Q62 9 75 4T100 5V10Z" />
              </svg>
            </motion.div>
            <motion.p key={`w-${d.id}`} initial={{ y: 50, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 0.15 }}
              className="mword relative" style={{ fontSize: `min(${125 / d.word.length}vw, 7rem)`, color: d.theme.word }}>
              {d.word}
            </motion.p>
            <div className="relative flex min-h-0 flex-1 items-center justify-center">
              {splash(false)}
              <div ref={heroBox} className="relative z-10 aspect-square max-h-full w-full max-w-sm">
                <motion.div key={d.id} className="h-full" initial={{ x: 280, rotate: 120, scale: 0.4 }}
                  animate={{ x: 0, rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 120, damping: 16 }}>
                  <motion.img src={d.art.cup} alt={d.name} draggable={false} className="float h-full w-full object-contain" style={{ opacity: realShow }} />
                </motion.div>
              </div>
              {splash(true)}
              {BITS.map(([cell, left, top, px], i) => (
                <motion.span key={`${d.id}-${i}`} aria-hidden className="pointer-events-none absolute z-30" style={{ left: `${left}%`, top: `${top}%` }}
                  initial={{ x: (50 - left) * 3, y: (50 - top) * 3, scale: 0, rotate: -180 }} animate={{ x: 0, y: 0, scale: 1, rotate: 0 }}
                  transition={{ delay: 0.1 + i * 0.04, type: "spring", stiffness: 90, damping: 14 }}>
                  <span className="float block bg-no-repeat" style={{ ...bit(d.art.bits, cell, px), animationDelay: `${-i * 0.6}s` }} />
                </motion.span>
              ))}
            </div>
            <div className="relative z-40">
              <h1 className="text-2xl font-extrabold">{item?.name ?? d.name}</h1>
              <p className="line-clamp-2 text-sm">{item?.description || d.about}</p>
              <button className="mt-2 min-h-11 rounded-full px-7 font-bold" style={{ background: d.theme.button, color: d.theme.onButton }} onClick={() => addToCart(d.slug)}>
                {item && !item.is_available ? "Out of stock" : `Add to bag, ${rs(priceOf(d.slug, d.price))}`}
              </button>
              <p role="status" className="min-h-5 text-sm font-semibold">{message}</p>
              <div className="flex items-center justify-center">
                <button className="size-10 text-2xl" aria-label="Previous dish" onClick={() => show(index - 1)}>‹</button>
                {DRINKS.map((x, i) => (
                  <button key={x.id} aria-label={x.name} aria-current={i === index} className="grid h-10 w-7 place-items-center" onClick={() => show(i)}>
                    <span className={`h-2 rounded-full bg-current transition-all ${i === index ? "w-5" : "w-2 opacity-50"}`} />
                  </button>
                ))}
                <button className="size-10 text-2xl" aria-label="Next dish" onClick={() => show(index + 1)}>›</button>
              </div>
            </div>
          </div>
        </motion.section>

        <motion.img aria-hidden src={d.art.cup} alt="" className="pointer-events-none absolute left-0 top-0 z-20 aspect-square origin-top-left object-contain"
          ref={(el) => { if (el) el.style.width = `${geo.current.from.w}px`; }}
          style={{ x: flyX, y: flyY, scale: flyScale, rotate: flyTurn, opacity: flyShow }} />

        {/* scene 3: visit us, rising behind the chocolate wave */}
        <motion.section aria-label="Visit us" className="absolute inset-0 z-30 text-[#fff4e3]" style={{ y: visitY }}>
          <div aria-hidden className="absolute bottom-[calc(100%-2px)] left-0 h-40 w-full overflow-visible">
            <motion.div className="h-full w-[200%]" style={{ x: waveX }}><ChocoWave /></motion.div>
          </div>
          <div className="relative h-full bg-[#35150a]">
            <img src={CAFE_BG} alt="" className="absolute inset-0 h-full w-full object-cover object-[35%_center]" />
            <div className="absolute inset-0" style={{ background: "linear-gradient(#35150a, rgb(53 21 10 / .25) 16%, rgb(53 21 10 / .5) 55%, rgb(53 21 10 / .85))" }} />
            <motion.div className="relative flex h-full flex-col gap-4 px-5 pt-32" style={{ opacity: visitText }}>
              <h2 className="text-5xl font-extrabold leading-none">{CAFE.title}</h2>
              <p>{CAFE.body}</p>
              <div className="flex items-center gap-3 rounded-2xl bg-black/45 p-2">
                <img src={CAFE.place.aerial} alt="" className="size-20 rounded-xl object-cover" />
                <img src={CAFE.place.front} alt="The restaurant" className="size-20 rounded-xl object-cover" />
                <p className="min-w-0 text-sm">
                  <b className="block text-base">{site?.address || CAFE.place.street}</b>
                  {site?.area || CAFE.place.near}<br />{site?.hours_text || CAFE.place.hours}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button className="min-h-12 rounded-full bg-[#ffe2b8] px-6 font-bold text-[#35150a]" onClick={() => scrollTo({ top: geo.current.h, behavior: "smooth" })}>Order now</button>
                <Link to="/visit" className="grid min-h-12 place-items-center rounded-full border-2 border-[#ffe2b8] px-6 font-bold">Reserve a table</Link>
              </div>
              <nav className="mt-auto flex flex-wrap justify-center gap-4 pb-6 text-sm underline">
                <Link to="/login">Account</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/refunds">Refunds</Link>
              </nav>
            </motion.div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
