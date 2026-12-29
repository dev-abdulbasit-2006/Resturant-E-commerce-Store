import { useEffect, useState } from "react";
import type { Location } from "react-router-dom";

/** A sea wave that rises over the old page and rolls off to show the new one. */
export default function Wave({ location, shown, onCover }: { location: Location; shown: Location; onCover: (l: Location) => void }) {
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (location === shown) return;
    const samePage = location.pathname === shown.pathname && location.hash === shown.hash;
    if (samePage || matchMedia("(prefers-reduced-motion: reduce)").matches) return onCover(location);
    setRun((n) => n + 1);
    const timer = setTimeout(() => onCover(location), 460);
    return () => clearTimeout(timer);
  }, [location]);
  if (!run) return null;
  const color = location.pathname === "/visit" ? "#35150a" : "#ee4509";
  return (
    <div key={run} aria-hidden className="wave" style={{ background: color }} onAnimationEnd={() => setRun(0)}>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" fill={color} style={{ bottom: "100%" }}><path d="M0 10V6Q12 0 25 5T50 5Q62 9 75 4T100 5V10Z" /></svg>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" fill={color} style={{ top: "100%" }}><path d="M0 0V4Q12 10 25 5T50 5Q62 1 75 6T100 5V0Z" /></svg>
    </div>
  );
}
