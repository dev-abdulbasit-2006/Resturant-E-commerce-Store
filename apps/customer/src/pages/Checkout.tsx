import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useCart } from "../cart";
import { api, rs, supabase, type Order } from "../lib";
import { Status } from "../ui";
import { DRINKS } from "../showcase/data";
import "./Checkout.css";

const METHODS: Record<string, string> = { cod: "Cash on Delivery", bank: "Bank transfer", jazzcash: "JazzCash", easypaisa: "Easypaisa", card: "Debit or credit card" };
type Area = { id: number; name: string; fee: number; min_order: number };

export default function Checkout() {
  const { lines, startCheckout, clear } = useCart();
  const areas = useQuery({ queryKey: ["areas"], queryFn: () => api<Area[]>("/delivery-areas") });
  const [areaId, setAreaId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();
  const [method, setMethod] = useState("cod");
  const options = useQuery({ queryKey: ["methods"], queryFn: () => api<{ methods: string[]; test_mode: boolean }>("/payment-methods") });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const area = areas.data?.find((a) => String(a.id) === areaId);
  const short = area ? area.min_order - subtotal : 0;

  if (!lines.length && !done) return <Navigate to="/cart" replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!area) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const guest = await supabase.auth.signInAnonymously();
        if (guest.error) throw guest.error;
      }
      const order = await api<Order>("/orders", {
        idempotency_key: startCheckout(),
        name: f.get("name"), phone: String(f.get("phone")).replace(/[\s-]/g, ""),
        address: f.get("address"), notes: f.get("notes"), delivery_area_id: area.id,
        payment_method: method, expected_total: subtotal + area.fee,
        lines: lines.map((l) => ({ product_id: l.productId, size_id: l.sizeId, add_on_ids: l.addOnIds, quantity: l.qty })),
      });
      setDone(true);
      clear();
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place the order. Try again.");
      setBusy(false);
    }
  }

  const field = (label: string, name: string, extra: object) => (
    <label className="block font-semibold">{label}<input className="field font-normal" name={name} {...extra} /></label>
  );
  return (
    <form onSubmit={submit} className="cozy">
      <h1>Almost on its way</h1>
      <p className="mb-6 mt-2">Tell us where to bring your food.</p>
      <Status loading={areas.isLoading} error={areas.error} />
      <div className="grid items-start gap-5 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <section className="panel space-y-3">
            <h2>Delivery details</h2>
            {field("Name", "name", { required: true, minLength: 2, maxLength: 120, autoComplete: "name" })}
            {field("Mobile number", "phone", { required: true, type: "tel", placeholder: "03001234567", autoComplete: "tel" })}
            <label className="block font-semibold">Delivery area
              <select className="field font-normal" required value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                <option value="">Choose your area</option>
                {areas.data?.map((a) => <option key={a.id} value={a.id}>{a.name} (delivery {rs(a.fee)})</option>)}
              </select>
            </label>
            <label className="block font-semibold">Full address<textarea className="field py-2 font-normal" name="address" rows={3} required minLength={10} maxLength={300} autoComplete="street-address" /></label>
            {field("Notes for the kitchen (optional)", "notes", { maxLength: 500 })}
          </section>
          <fieldset className="panel space-y-2">
            <legend className="sr-only">Payment</legend>
            <h2>How will you pay?</h2>
            {(options.data?.methods ?? ["cod"]).map((id) => (
              <label key={id} className="pay">
                <input type="radio" name="method" checked={method === id} onChange={() => setMethod(id)} />
                <span className="font-semibold">{METHODS[id]}{options.data?.test_mode && !["cod", "bank"].includes(id) && " (test, no real money)"}</span>
              </label>
            ))}
          </fieldset>
        </div>
        <aside className="panel md:sticky md:top-20">
          <h2>Your order</h2>
          {lines.map((l) => {
            const dish = DRINKS.find((d) => d.name === l.name);
            return (
              <div key={l.key} className="flex items-center gap-3 border-b border-dashed border-[#eccfae] py-2">
                {dish && <img src={dish.art.thumb} alt="" className="size-14" />}
                <span className="mr-auto"><b>{l.qty} × {l.name}</b><span className="block text-sm">{l.detail}</span></span>
                <span>{rs(l.price * l.qty)}</span>
              </div>
            );
          })}
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 py-3">
            <dt>Subtotal</dt><dd>{rs(subtotal)}</dd>
            <dt>Delivery</dt><dd>{area ? rs(area.fee) : "Choose area"}</dd>
            <dt className="text-xl font-extrabold">Total</dt><dd className="text-xl font-extrabold">{area ? rs(subtotal + area.fee) : ""}</dd>
          </dl>
          {short > 0 && <p className="text-chili">Add {rs(short)} more to reach the minimum for this area.</p>}
          <p role="alert" className="text-chili">{error}</p>
          <button className="btn" disabled={busy || !area || short > 0}>{busy ? "Placing order…" : "Place order"}</button>
        </aside>
      </div>
    </form>
  );
}
