import { useEffect, useRef, useState } from "react";
import { rs, supabase, useGet, useSend } from "./lib";

type Order = {
  id: string; order_number: number; status: string; created_at: string; customer_name: string; phone: string;
  auto_minutes: number | null; seconds_left: number | null; address_text: string; area_name: string; notes: string; total: number; payment_method: string; payment_status: string; payment_reference: string | null;
  items: { product_name: string; size_name: string | null; add_ons: string[]; quantity: number }[];
};
const NEXT: Record<string, [string, string]> = {
  placed: ["accepted", "Accept"], accepted: ["preparing", "Start preparing"],
  preparing: ["out_for_delivery", "Send out"], out_for_delivery: ["delivered", "Delivered, cash received"],
};

function beep(audio: AudioContext) {
  [0, 0.25, 0.5].forEach((at) => {
    const tone = audio.createOscillator();
    tone.frequency.value = 880;
    tone.connect(audio.destination);
    tone.start(audio.currentTime + at);
    tone.stop(audio.currentTime + at + 0.15);
  });
}

export default function Orders() {
  const [scope, setScope] = useState("active");
  const { data, error, refetch } = useGet<Order[]>(`/admin/orders?scope=${scope}`, 15_000);
  const [audio, setAudio] = useState<AudioContext | null>(null);
  const [printing, setPrinting] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const send = useSend();
  const [minutes, setMinutes] = useState<Record<string, string>>({});

  useEffect(() => {
    const channel = supabase.channel("board")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => void refetch())
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [refetch]);

  useEffect(() => {
    if (!data || scope !== "active") return;
    const keys = data.filter((o) => o.status === "placed" || o.payment_reference).map((o) => o.id + o.status);
    const fresh = seen.current && keys.some((k) => !seen.current!.has(k));
    seen.current = new Set([...(seen.current ?? []), ...keys]);
    if (fresh && audio) beep(audio);
  }, [data, audio, scope]);

  useEffect(() => {
    if (!printing) return;
    window.print();
    setPrinting(null);
  }, [printing]);

  return (
    <>
      <div className="noprint mb-4 flex flex-wrap gap-2">
        <button className={scope === "active" ? "btn" : "btn2"} onClick={() => setScope("active")}>Live orders</button>
        <button className={scope === "finished" ? "btn" : "btn2"} onClick={() => setScope("finished")}>Finished</button>
        <button className="btn2 ml-auto" onClick={() => { const a = audio ?? new AudioContext(); void a.resume(); beep(a); setAudio(a); }}>
          {audio ? "Sound is on (test)" : "Turn on sound"}
        </button>
      </div>
      {error && <p role="alert" className="text-chili">{error.message}</p>}
      {data?.length === 0 && <p>No orders here.</p>}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {data?.map((o) => (
          <article key={o.id} data-status={o.status} className={`card order ${printing === o.id ? "slip" : ""}`}>
            <h2 className="text-xl font-extrabold">#{o.order_number}, {o.status.replaceAll("_", " ")}</h2>
            <p className="text-sm">{new Date(o.created_at).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
            <ul className="my-2">
              {o.items.map((i, n) => (
                <li key={n}><b>{i.quantity} × {i.product_name}</b> {[i.size_name, ...i.add_ons].filter(Boolean).join(", ")}</li>
              ))}
            </ul>
            {o.notes && <p className="font-semibold">Note: {o.notes}</p>}
            <p>{o.customer_name}, <a className="underline" href={`tel:${o.phone}`}>{o.phone}</a></p>
            <p>{o.address_text}, {o.area_name}</p>
            <p className="font-bold">{rs(o.total)} ({o.payment_method.toUpperCase()}, {o.payment_status})</p>
            {o.status === "awaiting_payment" && <p className="font-semibold text-chili">Not paid. Do not cook yet.</p>}
            {o.payment_reference && <p>Transfer reference: <b>{o.payment_reference}</b></p>}
            {o.status === "cancelled" && o.payment_status === "paid" && (
              <button className="btn noprint !bg-chili" onClick={() => confirm("Have you sent the money back?") && send.mutate([`/admin/orders/${o.id}/refunded`, "PATCH"])}>
                Refund needed: mark refunded
              </button>
            )}
            {["placed", "accepted", "preparing"].includes(o.status) && !o.auto_minutes && (
              <div className="noprint mt-3 flex items-center gap-2">
                <input aria-label="Total minutes" type="number" min={5} max={180} className="field !w-24" value={minutes[o.id] ?? "15"}
                  onChange={(e) => setMinutes({ ...minutes, [o.id]: e.target.value })} />
                <button className="btn" disabled={send.isPending}
                  onClick={() => send.mutate([`/admin/orders/${o.id}/auto`, "PATCH", { minutes: Number(minutes[o.id] ?? 15) }])}>
                  Start auto (minutes)
                </button>
              </div>
            )}
            {o.auto_minutes && o.seconds_left != null && (
              <p className="font-semibold">Auto: about {Math.ceil(o.seconds_left / 60)} min left of {o.auto_minutes}</p>
            )}
            {o.status === "delivered" && o.payment_method === "cod" && o.payment_status === "unpaid" && (
              <button className="btn noprint" onClick={() => send.mutate([`/admin/orders/${o.id}/cash`, "PATCH"])}>Cash received</button>
            )}
            <div className="noprint mt-3 flex flex-wrap gap-2">
              {NEXT[o.status] && (
                <button className="btn" disabled={send.isPending}
                  onClick={() => send.mutate([`/admin/orders/${o.id}/status`, "PATCH", { status: NEXT[o.status][0] }])}>
                  {NEXT[o.status][1]}
                </button>
              )}
              {o.status === "awaiting_payment" && o.payment_method === "bank" && (
                <button className="btn" onClick={() => confirm(`Is Rs ${o.total} really in the bank account?`) && send.mutate([`/admin/orders/${o.id}/bank`, "PATCH", { received: true }])}>
                  Money received
                </button>
              )}
              {o.status === "awaiting_payment" && (
                <button className="min-h-11 text-chili underline" onClick={() => confirm(`Cancel order #${o.order_number}?`) && send.mutate([`/admin/orders/${o.id}/status`, "PATCH", { status: "cancelled" }])}>
                  Cancel
                </button>
              )}
              <button className="btn2" onClick={() => setPrinting(o.id)}>Print slip</button>
              {NEXT[o.status] && (
                <button className="min-h-11 text-chili underline"
                  onClick={() => confirm(`Cancel order #${o.order_number}?`) && send.mutate([`/admin/orders/${o.id}/status`, "PATCH", { status: "cancelled" }])}>
                  Cancel
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
