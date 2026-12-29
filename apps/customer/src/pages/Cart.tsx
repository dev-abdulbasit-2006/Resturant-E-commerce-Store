import { Link } from "react-router-dom";
import { useCart } from "../cart";
import { rs } from "../lib";

export default function Cart() {
  const { lines, setQty } = useCart();
  if (!lines.length) return <p>Your cart is empty. <Link to="/" className="font-semibold text-leaf underline">Browse the menu</Link></p>;
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-extrabold">Your cart</h1>
      <ul>
        {lines.map((l) => (
          <li key={l.key} className="border-b border-ink/10 py-4">
            <div className="flex justify-between gap-3"><b>{l.name}</b><span>{rs(l.price * l.qty)}</span></div>
            <p className="text-sm text-ink/70">{l.detail}</p>
            <div className="mt-2 flex items-center gap-3">
              <button className="btn" aria-label={`One less ${l.name}`} onClick={() => setQty(l.key, l.qty - 1)}>−</button>
              <span>{l.qty}</span>
              <button className="btn" aria-label={`One more ${l.name}`} onClick={() => setQty(l.key, l.qty + 1)}>+</button>
              <button className="ml-auto min-h-11 text-chili underline" onClick={() => setQty(l.key, 0)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      <p className="flex justify-between py-4 text-lg font-bold">
        <span>Subtotal</span><span>{rs(lines.reduce((s, l) => s + l.price * l.qty, 0))}</span>
      </p>
      <p className="text-sm text-ink/70">Delivery fee and final total are confirmed at checkout.</p>
      <Link className="btn mt-4 w-full" to="/checkout">Go to checkout</Link>
    </div>
  );
}
