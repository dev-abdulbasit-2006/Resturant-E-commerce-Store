import { useEffect, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { BasketIcon, PersonIcon } from "./icons";
import { NAME } from "./lib";

const TABS = [["Home", "/", "home"], ["Menu", "/menu", "our-menu"], ["Visit us", "/visit", "visit-us"]];

/** The PC header, arranged in two rows for phones. On the home page it floats over the three sections. */
export default function Header({ pathname, count }: { pathname: string; count: number }) {
  const home = pathname === "/";
  const [section, setSection] = useState("home");
  useEffect(() => {
    if (!home) return;
    const spy = () => {
      const passed = (id: string) => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < innerHeight * 0.4;
      setSection(passed("visit-us") ? "visit-us" : passed("our-menu") ? "our-menu" : "home");
    };
    spy();
    addEventListener("scroll", spy, { passive: true });
    return () => removeEventListener("scroll", spy);
  }, [home]);
  // On the home page the tabs glide to their section, so the transitions play.
  const go = (id: string) => (e: MouseEvent) => {
    const target = home && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: "smooth" });
  };
  const active = (to: string, id: string) => (home ? section === id : pathname === to);
  return (
    <header className={`pchead ${home ? `over at-${section}` : ""}`}>
      <Link to="/" onClick={go("home")} className="brand">{NAME}</Link>
      <Link to="/login" aria-label="Your account" className="pill !w-10 justify-center !px-0"><PersonIcon /></Link>
      <Link to="/cart" aria-label={`Your basket, ${count} items`} className="pill"><BasketIcon /> <b>{count}</b></Link>
      <nav>
        {TABS.map(([label, to, id]) => <Link key={id} to={to} onClick={go(id)} aria-current={active(to, id) || undefined}>{label}</Link>)}
      </nav>
    </header>
  );
}
