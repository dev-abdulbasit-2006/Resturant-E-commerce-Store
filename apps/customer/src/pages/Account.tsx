import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, rs, supabase, useSession, type Order } from "../lib";
import { Status } from "../ui";

export function Login() {
  const session = useSession();
  const [signUp, setSignUp] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const login = { email: String(form.get("email")), password: String(form.get("password")) };
    setBusy(true);
    const { data, error } = signUp ? await supabase.auth.signUp(login) : await supabase.auth.signInWithPassword(login);
    setBusy(false);
    setMessage(error?.message ?? (data.session ? "" : "Check your email to confirm your account."));
  }

  if (session) return (
    <div className="space-y-4">
      <p>Signed in as {session.user.email ?? "guest"}.</p>
      <Link className="btn mr-3" to="/orders">Your orders</Link>
      <button className="min-h-11 underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
    </div>
  );
  return (
    <form onSubmit={submit} className="max-w-sm space-y-4">
      <h1 className="text-3xl font-extrabold">{signUp ? "Create account" : "Sign in"}</h1>
      <label className="block">Email<input className="field" name="email" type="email" required autoComplete="email" /></label>
      <label className="block">Password<input className="field" name="password" type="password" required minLength={8}
        autoComplete={signUp ? "new-password" : "current-password"} /></label>
      <button className="btn w-full" disabled={busy}>{signUp ? "Create account" : "Sign in"}</button>
      <p role="status">{message}</p>
      <button type="button" className="min-h-11 underline" onClick={() => { setSignUp(!signUp); setMessage(""); }}>
        {signUp ? "I already have an account" : "Create a new account"}
      </button>
    </form>
  );
}

export function Orders() {
  const session = useSession();
  const orders = useQuery({ queryKey: ["orders", session?.user.id], queryFn: () => api<Order[]>("/orders"), enabled: !!session });
  if (session === null) return <p><Link to="/login" className="underline">Sign in</Link> to see your orders.</p>;
  return (
    <>
      <h1 className="text-3xl font-extrabold">Your orders</h1>
      <Status loading={orders.isLoading} error={orders.error} />
      {orders.data?.length === 0 && <p className="py-4">No orders yet.</p>}
      {orders.data?.map((o) => (
        <div key={o.id} className="border-b border-ink/10 py-4">
          <Link to={`/orders/${o.id}`} className="font-bold underline">Order {o.order_number}</Link>, {o.status.replaceAll("_", " ")}
          <p>{o.items.map((i) => `${i.quantity} × ${i.product_name}`).join(", ")}</p>
          <p className="text-sm">{rs(o.total)}, {new Date(o.created_at).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
        </div>
      ))}
    </>
  );
}
