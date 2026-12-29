import { useEffect, useRef, useState } from "react";
import { NAME } from "../lib";

const DISHES = [
  { word: "Burger", search: "burger", line: "Stacked high and grilled to order.", bg: "#f2a516", ink: "#17211b" },
  { word: "Pizza", search: "pizza", line: "Hot from the oven with plenty of cheese.", bg: "#b9261a", ink: "#ffffff" },
  { word: "Drinks", search: "coffee", line: "Cold, sweet and poured over ice.", bg: "#0f5c3f", ink: "#ffffff" },
  { word: "Chowmein", search: "chow", line: "Wok-tossed noodles with crunchy vegetables.", bg: "#4d2275", ink: "#ffffff" },
];

export default function Hero({ onPick }: { onPick: (search: string) => void }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    const progress = () => {
      const box = section.current!.getBoundingClientRect();
      return Math.max(0, Math.min(1, -box.top / (box.height - innerHeight))) * (DISHES.length - 1);
    };
    const scroll = () => setIndex(Math.round(progress()));
    addEventListener("scroll", scroll, { passive: true });
    scroll();
    // Three.js loads only on this page. Without WebGL the text and colours still work.
    import("./scene").then(({ startScene }) => {
      if (!gone) stop = startScene(canvas.current!, progress);
    }).catch(() => {});
    return () => {
      gone = true;
      removeEventListener("scroll", scroll);
      stop?.();
    };
  }, []);

  const dish = DISHES[index];
  const goTo = (i: number) => {
    const box = section.current!;
    const top = box.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + (i / (DISHES.length - 1)) * (box.offsetHeight - innerHeight), behavior: "smooth" });
  };

  return (
    <section ref={section} className="hero" aria-label={`${NAME} favourites`}>
      <div className="hero-stage" style={{ background: dish.bg, color: dish.ink }}>
        <p key={dish.word} className="hero-word" style={{ fontSize: `min(${150 / dish.word.length}vw, 17rem)` }}>{dish.word}</p>
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
        <div className="relative mt-auto flex flex-col items-center gap-3 px-4 pb-8 text-center">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{dish.line}</h1>
          <button className="btn !bg-white !text-ink" onClick={() => onPick(dish.search)}>Order {dish.word.toLowerCase()}</button>
          <div className="flex gap-2">
            {DISHES.map((d, i) => (
              <button key={d.word} aria-label={`Show ${d.word}`} aria-current={i === index} onClick={() => goTo(i)}
                className="grid size-11 place-items-center">
                <span className={`h-2 rounded-full bg-current transition-all ${i === index ? "w-8" : "w-2 opacity-50"}`} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
