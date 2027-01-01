import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../cart";
import { api, rs, type Product } from "../lib";
import CAFE_BG from "../showcase/assets/cafe.webp";
import { CAFE, DRINKS } from "../showcase/data";

/* Three normal screens one under another. The phone does all the scrolling itself, so it stays smooth. */

// Floating ingredients: cell of the 3x3 sheet, left %, top %, size in px.
const BITS = [[0, 1, 18, 58], [1, 80, 12, 66], [3, 3, 66, 52], [4, 82, 56, 56], [6, 14, 2, 36], [8, 72, 80, 46], [2, 44, -2, 34]];
const bit = (sheet: string, cell: number, size: number) => ({
  width: size, height: size, backgroundImage: `url(${sheet})`, backgroundSize: "300%",
  backgroundPosition: `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 50}%`,
});
/* Three layers of sea that drift sideways. Only transforms move, so phones stay smooth. */
const Sea = ({ color }: { color: string }) => (
  <div aria-hidden className="sea">
    {[0.4, 0.65, 1].map((opacity) => (
      <svg key={opacity} viewBox="0 0 800 90" preserveAspectRatio="none" fill={color} opacity={opacity}>
        <path d="M0 40C50 0 150 0 200 40S350 80 400 40S550 0 600 40S750 80 800 40V90H0Z" />
      </svg>
    ))}
  </div>
);

export default function MobileHome() {
  const [{ index, prev }, setPage] = useState({ index: 0, prev: 0 });
  const d = DRINKS[index];
  const show = (i: number) => setPage((s) => ({ index: (i + DRINKS.length) % DRINKS.length, prev: s.index }));
  const all = useQuery({ queryKey: ["home-products"], queryFn: () => api<{ items: Product[] }>("/products?page_size=50"), retry: 2 });
  const site = useQuery({ queryKey: ["site"], queryFn: () => api<Record<string, string>>("/site") }).data;
  const found = (slug: string) => all.data?.items.find((x) => x.slug === slug);
  const add = useCart((s) => s.add);
  const [message, setMessage] = useState("");
  useEffect(() => { document.documentElement.style.setProperty("--hero-ink", d.theme.ink); }, [d]);
  useEffect(() => { DRINKS.forEach((x) => { new Image().src = x.art.cup; new Image().src = x.art.ring; }); }, []);

  function addToCart(slug: string) {
    const item = found(slug);
    if (!item?.is_available) {
      setMessage(item ? `${item.name} is sold out.` : all.isLoading ? "The server is waking up. Try again in a minute." : "Cannot reach the server. Check your internet and try again.");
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

  const item = found(d.slug);
  const splash = (front: boolean) => (
    <motion.img key={`${d.id}-${front}`} src={d.art.ring} alt="" aria-hidden draggable={false}
      className={`pointer-events-none absolute left-1/2 top-[38%] w-[132%] max-w-none ${front ? "z-20" : ""}`}
      style={{ x: "-50%", clipPath: front ? "inset(52% 0 0 0)" : undefined }}
      initial={{ scale: 0.3, rotate: -35, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
  );

  return (
    <div className="mstage" style={{ marginInline: "calc(50% - 50vw)" }}>
        {/* banner: stays still while the sea rises over it */}
        <div id="home" />
        <motion.section aria-roledescription="carousel" className="sticky top-0 h-[100svh]" style={{ color: d.theme.ink, touchAction: "pan-y" }}
          onPanEnd={(_, info) => Math.abs(info.offset.x) > 45 && Math.abs(info.offset.x) > Math.abs(info.offset.y) && show(index + (info.offset.x < 0 ? 1 : -1))}>
          <div className="flex h-full flex-col overflow-hidden px-4 pb-14 pt-28 text-center" style={{ background: DRINKS[prev].theme.edge }}>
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
              <div className="relative z-10 aspect-square max-h-full w-full max-w-sm">
                <motion.div key={d.id} className="h-full" initial={{ x: 280, rotate: 120, scale: 0.4 }}
                  animate={{ x: 0, rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 120, damping: 16 }}>
                  <motion.img src={d.art.cup} alt={d.name} draggable={false} className="float h-full w-full object-contain" />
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

        {/* menu */}
        <div id="our-menu" />
        <section aria-label="Our menu" className="sticky top-0 z-10 flex h-[100svh] flex-col bg-[#fff4e3] pb-14 pt-28 text-[#2a1006]">
          <Sea color="#fff4e3" />
          <div className="px-5">
            <h2 className="text-4xl font-extrabold">Our menu</h2>
            <p className="text-sm">Freshly made and delivered. Swipe to see more.</p>
          </div>
          <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-8 pt-4">
            {DRINKS.map((x, i) => {
              const dish = found(x.slug);
              return (
                <article key={x.id} className="mcard snap-center" style={{ color: x.theme.ink, background: `radial-gradient(circle at 50% 38%, ${x.theme.mid}, ${x.theme.edge})` }}>
                  <p className="mcard-word" style={{ color: x.theme.word, fontSize: `${Math.min(3.6, 21 / x.word.length)}rem` }}>{x.word}</p>
                  <div className="relative min-h-0 flex-1">
                    <img src={x.art.cup} alt="" loading="lazy" draggable={false} className="card-dish absolute inset-0 m-auto aspect-square max-h-full w-full object-contain" />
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
                </article>
              );
            })}
          </div>
          <div className="mt-auto px-5 text-center text-sm">
            <p role="status" className="min-h-5 font-semibold">{message}</p>
            <Link to="/menu" className="font-bold underline">Search the full menu</Link>
          </div>
        </section>

        {/* visit us */}
        <div id="visit-us" />
        <section aria-label="Visit us" className="relative z-20 min-h-[100svh] bg-[#35150a] text-[#fff4e3]">
            <Sea color="#35150a" />
            <img src={CAFE_BG} alt="" className="absolute inset-0 h-full w-full object-cover object-[35%_center]" />
            <div className="absolute inset-0" style={{ background: "linear-gradient(#35150a, rgb(53 21 10 / .25) 16%, rgb(53 21 10 / .5) 55%, rgb(53 21 10 / .85))" }} />
            <div className="relative flex min-h-[100svh] flex-col gap-4 px-5 pt-32">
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
                <button className="min-h-12 rounded-full bg-[#ffe2b8] px-6 font-bold text-[#35150a]" onClick={() => document.getElementById("our-menu")?.scrollIntoView({ behavior: "smooth" })}>Order now</button>
                <Link to="/visit" className="grid min-h-12 place-items-center rounded-full border-2 border-[#ffe2b8] px-6 font-bold">Reserve a table</Link>
              </div>
              <nav className="mt-auto flex flex-wrap justify-center gap-4 pb-6 text-sm underline">
                <Link to="/login">Account</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/refunds">Refunds</Link>
              </nav>
            </div>
        </section>
    </div>
  );
}
