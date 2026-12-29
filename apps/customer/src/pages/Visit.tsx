import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, NAME } from "../lib";
import { CAFE } from "../showcase/data";
import "./Checkout.css";
import { motion } from "motion/react";
import CAFE_BG from "../showcase/assets/cafe.webp";

export default function Visit() {
  const { data } = useQuery({ queryKey: ["site"], queryFn: () => api<Record<string, string>>("/site") });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    try {
      await api("/reservations", { ...f, guests: Number(f.guests), phone: f.phone.replace(/[\s-]/g, "") });
      setMessage("Request sent. We will call you to confirm.");
      form.reset();
    } catch (err) {
      setMessage((err as Error).message);
    }
    setBusy(false);
  }
  const field = (label: string, name: string, extra: object) => (
    <label className="block font-semibold">{label}<input className="field font-normal" name={name} required {...extra} /></label>
  );

  return (
    <div className="cozy">
      <CafeHero />
      <h1>Visit {NAME}</h1>
      <div className="mt-5 grid items-start gap-5 md:grid-cols-2">
        <section className="panel space-y-2">
          <img src={CAFE.place.front} alt="The restaurant" loading="lazy" className="aspect-video w-full rounded-2xl object-cover" />
          <h2>{data?.address || CAFE.place.street}</h2>
          <p>{data?.area || CAFE.place.near}</p>
          <p>{data?.hours_text || CAFE.place.hours}</p>
          {data?.phone && <p><a className="underline" href={`tel:${data.phone}`}>{data.phone}</a></p>}
          {data?.map_url && <p><a className="font-bold underline" href={data.map_url} target="_blank" rel="noreferrer">Open in Google Maps</a></p>}
        </section>
        <form id="reserve" onSubmit={submit} className="scroll-mt-28 panel space-y-3">
          <h2>Reserve a table</h2>
          {field("Name", "name", { minLength: 2, maxLength: 120, autoComplete: "name" })}
          {field("Mobile number", "phone", { type: "tel", placeholder: "03001234567", autoComplete: "tel" })}
          {field("Guests", "guests", { type: "number", min: 1, max: 30, defaultValue: 2 })}
          {field("Date", "day", { type: "date", min: today })}
          {field("Time", "at", { type: "time" })}
          {field("Note (optional)", "note", { required: false, maxLength: 300 })}
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <button className="btn" disabled={busy}>Request reservation</button>
          <p role="status" className="font-semibold">{message}</p>
        </form>
      </div>
    </div>
  );
}

export function CafeHero({ id }: { id?: string }) {
  const { data } = useQuery({ queryKey: ["site"], queryFn: () => api<Record<string, string>>("/site") });
  return (
      <section id={id} className={`visit-hero relative flex ${id ? "min-h-[100svh] pb-8" : "-mt-6 mb-6 min-h-[calc(100svh-7rem)]"} flex-col justify-end overflow-hidden p-5 text-white`}
        style={{ marginInline: "calc(50% - 50vw)" }}>
        <motion.img src={CAFE_BG} alt="" className="absolute inset-0 h-full w-full object-cover"
          animate={{ scale: [1, 1.12], x: ["0%", "-3%"] }} transition={{ duration: 14, repeat: Infinity, repeatType: "reverse" }} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#2a1006] via-[#2a1006]/50 to-transparent" />
        <div className="relative space-y-3">
          <h2 className="!m-0 !text-5xl leading-none">{CAFE.title}</h2>
          <p>{CAFE.body}</p>
          <div className="flex gap-3 rounded-2xl bg-black/45 p-3 backdrop-blur">
            <img src={CAFE.place.aerial} alt="Restaurant area" className="size-20 rounded-xl object-cover" />
            <p className="text-sm"><strong className="block">{data?.address || CAFE.place.street}</strong>{data?.area || CAFE.place.near}<br />{data?.hours_text || CAFE.place.hours}</p>
          </div>
          <div className="flex gap-3">
            <Link to="/menu" className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-[#ffd9a0] font-bold text-[#2a1006]">Order now</Link>
            <Link to="/visit#reserve" className="flex min-h-12 flex-1 items-center justify-center rounded-full border border-white/80 font-bold">Reserve a table</Link>
          </div>
        </div>
      </section>
  );
}
