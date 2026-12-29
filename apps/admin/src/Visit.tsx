import type { FormEvent } from "react";
import { useGet, useSend } from "./lib";

type Booking = { id: number; name: string; phone: string; guests: number; day: string; at: string; note: string; status: string };

export function Reservations() {
  const { data, error } = useGet<Booking[]>("/admin/reservations", 20_000);
  const send = useSend();
  const set = (id: number, status: string) => send.mutate([`/admin/reservations/${id}`, "PATCH", { status }]);
  return (
    <section>
      <h2 className="mb-3 text-2xl font-extrabold">Table reservations</h2>
      {error && <p className="text-chili">{error.message}</p>}
      {data?.length === 0 && <p>No upcoming reservations.</p>}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {data?.map((b) => (
          <article key={b.id} className="card order" data-status={b.status === "new" ? "placed" : b.status === "cancelled" ? "awaiting_payment" : ""}>
            <h3 className="text-lg font-extrabold">{b.day} at {b.at.slice(0, 5)}</h3>
            <p>{b.name}, {b.guests} guests</p>
            <a className="underline" href={`tel:${b.phone}`}>{b.phone}</a>
            {b.note && <p>Note: {b.note}</p>}
            <p className="font-semibold capitalize">{b.status}</p>
            <div className="mt-2 flex gap-2">
              {b.status !== "confirmed" && <button className="btn" onClick={() => set(b.id, "confirmed")}>Confirm</button>}
              {b.status !== "cancelled" && <button className="btn2" onClick={() => confirm("Cancel this reservation?") && set(b.id, "cancelled")}>Cancel</button>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

const FIELDS = [["address", "Street address"], ["area", "Area and city"], ["hours_text", "Opening hours to show"], ["phone", "Phone"], ["map_url", "Google Maps link (https://…)"]];

export function Location() {
  const { data } = useGet<Record<string, string>>("/site");
  const send = useSend();
  if (!data) return <p>Loading…</p>;
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    send.mutate(["/admin/site", "PUT", Object.fromEntries(new FormData(e.currentTarget))], { onSuccess: () => alert("Saved.") });
  }
  return (
    <form onSubmit={save} className="card max-w-xl space-y-3">
      <h2 className="text-2xl font-extrabold">Restaurant location</h2>
      {FIELDS.map(([key, label]) => (
        <label key={key} className="block">{label}<input className="field" name={key} defaultValue={data[key]} /></label>
      ))}
      <button className="btn">Save</button>
    </form>
  );
}
