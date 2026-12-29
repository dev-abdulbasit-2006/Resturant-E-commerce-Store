import type { Session } from "@supabase/supabase-js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router-dom";
import "./index.css";
import { NAME, supabase, useGet } from "./lib";
import Orders from "./Orders";
import Products from "./Products";
import { Hours, People } from "./Settings";
import Simple from "./Simple";
import Crash from "./Crash";
import { Location, Reservations } from "./Visit";
const Analytics = lazy(() => import("./Analytics"));

const client = new QueryClient();

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") client.clear();
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <p className="p-4">Loading…</p>;
  return session ? <Panel key={session.user.id} myId={session.user.id} /> : <Login />;
}

function Login() {
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const result = await supabase.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    setError(result.error?.message ?? "");
  }
  return (
    <form onSubmit={submit} className="mx-auto mt-16 max-w-sm space-y-4 px-4">
      <h1 className="text-3xl font-extrabold">Staff sign in</h1>
      <label className="block">Email<input className="field" name="email" type="email" required /></label>
      <label className="block">Password<input className="field" name="password" type="password" required /></label>
      <button className="btn w-full">Sign in</button>
      <p role="alert" className="text-chili">{error}</p>
    </form>
  );
}

function Panel({ myId }: { myId: string }) {
  const { data: me, error } = useGet<{ role: string }>("/me");
  const out = <button className="min-h-11 underline" onClick={() => supabase.auth.signOut()}>Sign out</button>;
  if (error) return <div className="p-4">{error.message} {out}</div>;
  if (!me) return <p className="p-4">Loading…</p>;
  if (me.role === "customer") return <div className="p-4">This account is not staff. {out}</div>;
  const isAdmin = me.role === "admin";
  const pages = [["/", "Orders"], ["/menu", "Menu"], ["/reservations", "Reservations"], ...(isAdmin ? [["/areas", "Areas"], ["/hours", "Hours"], ["/people", "People"], ["/restaurant", "Restaurant"], ["/analytics", "Analytics"]] : [])];
  return (
    <div className="shell">
      <nav className="side noprint">
        <b className="px-2 py-2 text-lg">{NAME}</b>
        {pages.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
        <button className="out underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </nav>
      <main className="main">
      <Routes>
        <Route path="/" element={<Orders />} />
        <Route path="/menu" element={<>
          <Products isAdmin={isAdmin} />
          {isAdmin && <>
            <Simple title="Categories" path="/admin/categories" fields={[
              { key: "name", label: "Name", type: "text", start: "" }, { key: "sort_order", label: "Order", type: "number", start: 0 },
              { key: "is_active", label: "Shown", type: "checkbox", start: true }]} />
            <Simple title="Extras" path="/admin/add-ons" fields={[
              { key: "name", label: "Name", type: "text", start: "" }, { key: "price", label: "Price", type: "number", start: 0 },
              { key: "is_available", label: "Available", type: "checkbox", start: true }]} />
          </>}
        </>} />
        {isAdmin && <Route path="/areas" element={<Simple title="Delivery areas" path="/admin/delivery-areas" fields={[
          { key: "name", label: "Area", type: "text", start: "" }, { key: "fee", label: "Fee (Rs)", type: "number", start: 0 },
          { key: "min_order", label: "Minimum (Rs)", type: "number", start: 0 }, { key: "is_active", label: "Active", type: "checkbox", start: true }]} />} />}
        {isAdmin && <Route path="/hours" element={<Hours />} />}
        {isAdmin && <Route path="/people" element={<People myId={myId} />} />}
        {isAdmin && <Route path="/analytics" element={<Suspense fallback={<p>Loading…</p>}><Analytics /></Suspense>} />}
        <Route path="/reservations" element={<Reservations />} />
        {isAdmin && <Route path="/restaurant" element={<Location />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <Crash><QueryClientProvider client={client}><BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}><App /></BrowserRouter></QueryClientProvider></Crash>,
);
