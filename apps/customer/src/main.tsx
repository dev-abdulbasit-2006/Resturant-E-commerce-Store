import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, StrictMode, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { useCart } from "./cart";
import Crash from "./Crash";
import Header from "./Header";
import Wave from "./Wave";
import "./index.css";
import { CONFIGURED } from "./lib";

// Each page is downloaded only when it is needed, so the first screen loads faster.
const Showcase = lazy(() => import("./showcase/CoffeePourWeb").then((m) => ({ default: m.CoffeePourWeb })));
const MobileHome = lazy(() => import("./pages/MobileHome"));
const Menu = lazy(() => import("./pages/Menu"));
const ProductPage = lazy(() => import("./pages/ProductPage"));
const Cart = lazy(() => import("./pages/Cart"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Track = lazy(() => import("./pages/Track"));
const Visit = lazy(() => import("./pages/Visit"));
const Legal = lazy(() => import("./pages/Legal"));
const Login = lazy(() => import("./pages/Account").then((m) => ({ default: m.Login })));
const Orders = lazy(() => import("./pages/Account").then((m) => ({ default: m.Orders })));

// The wide animated page is drawn for landscape screens.
const WIDE = "(min-width: 900px) and (min-aspect-ratio: 1/1)";
const loading = <div className="grid min-h-[60vh] place-items-center"><span className="spinner" aria-label="Loading" /></div>;

function useWide() {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const query = matchMedia(WIDE);
    const change = () => setWide(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return wide;
}

function App() {
  const count = useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
  const wide = useWide();
  // The new page is swapped in while the wave covers the screen.
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const { pathname, hash } = shown;
  useEffect(() => {
    if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView(), 150);
    else scrollTo(0, 0);
  }, [pathname, hash]);
  const wave = <Wave location={location} shown={shown} onCover={setShown} />;
  if (pathname === "/" && wide) return <>{wave}<Suspense fallback={loading}><Showcase /></Suspense></>;
  return (
    <div className={`mx-auto max-w-4xl px-4 ${pathname === "/" ? "" : "pb-16"}`}>
      {wave}
      <Header pathname={pathname} count={count} />
      <Suspense fallback={loading}>
        <main key={pathname} className="page">
          <Routes location={shown}>
            <Route path="/" element={<MobileHome />} />
            <Route path="/menu" element={<Menu />} />
            <Route path="/visit" element={<Visit />} />
            <Route path="/product/:slug" element={<ProductPage />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/orders/:id" element={<Track />} />
            <Route path="/login" element={<Login />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/privacy" element={<Legal page="privacy" />} />
            <Route path="/terms" element={<Legal page="terms" />} />
            <Route path="/refunds" element={<Legal page="refunds" />} />
            <Route path="*" element={<p>Page not found. <Link to="/" className="underline">Go home</Link></p>} />
          </Routes>
        </main>
      </Suspense>
      {pathname !== "/" && <footer className="mt-12 flex gap-4 border-t border-ink/10 py-4 text-sm">
        <Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/refunds">Refunds</Link>
      </footer>}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Crash>
      {CONFIGURED ? (
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })}>
          <BrowserRouter><App /></BrowserRouter>
        </QueryClientProvider>
      ) : <p className="p-6">This site is missing its settings (VITE_API_URL, VITE_SUPABASE_URL, VITE_SUPABASE_KEY). Add them and build again.</p>}
    </Crash>
  </StrictMode>,
);
