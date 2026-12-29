import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useCart } from "../cart";
import { api, rs, type Product } from "../lib";
import { Photo, Status } from "../ui";

export default function ProductPage() {
  const { slug } = useParams();
  const { data, error, isLoading } = useQuery({ queryKey: ["product", slug], queryFn: () => api<Product>(`/products/${slug}`) });
  return data ? <Details key={data.id} p={data} /> : <Status loading={isLoading} error={error} />;
}

function Details({ p }: { p: Product }) {
  const [sizeId, setSizeId] = useState(p.sizes[0]?.id ?? null);
  const [picked, setPicked] = useState<number[]>([]);
  const [qty, setQty] = useState(1);
  const add = useCart((s) => s.add);
  const navigate = useNavigate();
  const size = p.sizes.find((s) => s.id === sizeId);
  const extras = p.add_ons.filter((a) => picked.includes(a.id));
  const price = p.base_price + (size?.extra_price ?? 0) + extras.reduce((sum, a) => sum + a.price, 0);

  return (
    <article className="grid gap-6 md:grid-cols-2">
      <Photo product={p} className="aspect-square w-full rounded-2xl" />
      <div className="space-y-5">
        <h1 className="text-3xl font-extrabold">{p.name}</h1>
        <p className="text-ink/70">{p.description}</p>
        {p.ingredients && <p><b>Ingredients:</b> {p.ingredients}</p>}
        {p.sizes.length > 0 && (
          <fieldset>
            <legend className="font-semibold">Size</legend>
            {p.sizes.map((s) => (
              <label key={s.id} className="flex min-h-11 items-center gap-3">
                <input type="radio" name="size" checked={sizeId === s.id} onChange={() => setSizeId(s.id)} />
                {s.name} ({rs(p.base_price + s.extra_price)})
              </label>
            ))}
          </fieldset>
        )}
        {p.add_ons.length > 0 && (
          <fieldset>
            <legend className="font-semibold">Extras</legend>
            {p.add_ons.map((a) => (
              <label key={a.id} className="flex min-h-11 items-center gap-3">
                <input type="checkbox" disabled={!a.is_available} checked={picked.includes(a.id)}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, a.id] : picked.filter((i) => i !== a.id))} />
                {a.name} (+{rs(a.price)}){!a.is_available && ", sold out"}
              </label>
            ))}
          </fieldset>
        )}
        <label className="block font-semibold">Quantity
          <input className="field mt-1" type="number" min={1} max={50} value={qty}
            onChange={(e) => setQty(Math.max(1, Math.min(50, Math.floor(Number(e.target.value)) || 1)))} />
        </label>
        <button className="btn w-full" disabled={!p.is_available} onClick={() => {
          add({ productId: p.id, name: p.name, sizeId, addOnIds: picked, price, qty,
            detail: [size?.name, ...extras.map((a) => a.name)].filter(Boolean).join(", ") });
          navigate("/cart");
        }}>
          {p.is_available ? `Add to cart, ${rs(price * qty)}` : "Sold out"}
        </button>
      </div>
    </article>
  );
}
