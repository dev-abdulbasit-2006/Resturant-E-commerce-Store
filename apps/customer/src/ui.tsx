import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "./cart";
import { imageUrl, rs, type Product } from "./lib";
import { DRINKS } from "./showcase/data";

export function Photo({ product, className }: { product: Product; className: string }) {
  const art = DRINKS.find((d) => d.slug === product.slug)?.art.thumb;
  const src = product.image_path ? imageUrl(product.image_path) : art;
  return src ? (
    <img src={src} alt={product.name} loading="lazy" className={`object-contain ${className}`} />
  ) : (
    <div aria-hidden className={`grid place-items-center bg-mist text-4xl font-extrabold text-leaf ${className}`}>
      {product.name[0]}
    </div>
  );
}

/** A dish leaps from its card into the cart button. */
function fly(from: Element | null | undefined) {
  const to = document.querySelector('a[href="/cart"]')?.getBoundingClientRect();
  if (!from || !to || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect();
  const copy = from.cloneNode() as HTMLElement;
  copy.style.cssText = `position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;z-index:40;pointer-events:none;object-fit:contain`;
  document.body.append(copy);
  copy.animate([{ transform: "none" }, { transform: `translate(${to.x + to.width / 2 - a.x - a.width / 2}px, ${to.y - a.y - a.height / 2}px) scale(.1) rotate(360deg)` }],
    { duration: 750, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => copy.remove();
}

function DishCard({ p, i }: { p: Product; i: number }) {
  const add = useCart((s) => s.add);
  const own = DRINKS.find((d) => d.slug === p.slug);
  const look = own ?? DRINKS[i % DRINKS.length];
  const t = look.theme;
  const size = p.sizes[0];
  const price = p.base_price + (size?.extra_price ?? 0);
  return (
    <li className="dish" data-slug={p.slug} style={{ color: t.ink, background: `radial-gradient(circle at 50% 35%, ${t.mid}, ${t.edge} 80%)` }}>
      <span aria-hidden className="dish-word" style={{ color: t.word, fontSize: `min(${125 / look.word.length}vw, 6rem)` }}>{own?.word}</span>
      <Link to={`/product/${p.slug}`} aria-label={p.name} className="dish-stage">
        <motion.span className="dish-drop" initial={{ y: -150, scale: 1.35, rotate: -30, opacity: 0 }}
          whileInView={{ y: 0, scale: 1, rotate: 0, opacity: 1 }} viewport={{ once: true, amount: "some" }}
          transition={{ type: "spring", stiffness: 80, damping: 13 }}>
          <span className="dish-3d">
            {own && !p.image_path ? <img src={own.art.cup} alt="" loading="lazy" className="h-full w-full object-contain" />
              : <Photo product={p} className="h-full w-full" />}
          </span>
        </motion.span>
        {own && [[0, 2, 8], [1, 78, 4], [4, 80, 70]].map(([cell, left, top]) => (
          <span key={cell} aria-hidden className="float dish-bit" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${-cell}s`,
            backgroundImage: `url(${own.art.bits})`, backgroundPosition: `${(cell % 3) * 50}% ${Math.floor(cell / 3) * 50}%` }} />
        ))}
      </Link>
      <div className="relative flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-extrabold leading-tight">{p.name}</h3>
          <span className="text-sm font-semibold">{p.sizes.length > 1 && "From "}{rs(price)}</span>
        </div>
        <button className="min-h-11 shrink-0 rounded-full px-5 font-bold disabled:opacity-60" style={{ background: t.button, color: t.onButton }}
          disabled={!p.is_available} onClick={(e) => {
            add({ productId: p.id, name: p.name, sizeId: size?.id ?? null, addOnIds: [], detail: size?.name ?? "", price, qty: 1 });
            fly(e.currentTarget.closest(".dish")?.querySelector(".dish-3d img"));
          }}>
          {p.is_available ? "Add +" : "Sold out"}
        </button>
      </div>
    </li>
  );
}

export function ProductList({ products }: { products: Product[] }) {
  return <ul className="rail">{products.map((p, i) => <DishCard key={p.id} p={p} i={i} />)}</ul>;
}

export function Status({ loading, error }: { loading?: boolean; error?: Error | null }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);
  if (error) return <p role="alert" className="py-6 text-chili">{error.message} Refresh the page to try again.</p>;
  return loading ? <p className="py-6">{slow ? "The server is waking up. This can take about a minute." : "Loading…"}</p> : null;
}
