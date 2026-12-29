import { useState, type FormEvent } from "react";
import { rs, useGet, useSend } from "./lib";

type Store = { is_open: boolean; opens_at: string; closes_at: string };

export function Hours() {
  const { data } = useGet<Store>("/store");
  const send = useSend();
  if (!data) return <p>Loading…</p>;
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    send.mutate(["/admin/store", "PUT", { is_open: f.get("open") === "on", opens_at: f.get("opens"), closes_at: f.get("closes") }]);
  }
  return (
    <form onSubmit={save} key={JSON.stringify(data)} className="max-w-xs space-y-3">
      <h2 className="text-2xl font-extrabold">Opening hours</h2>
      <label className="flex gap-2"><input type="checkbox" name="open" defaultChecked={data.is_open} />Taking orders</label>
      <label className="block">Opens<input className="field" type="time" name="opens" required defaultValue={data.opens_at.slice(0, 5)} /></label>
      <label className="block">Closes<input className="field" type="time" name="closes" required defaultValue={data.closes_at.slice(0, 5)} /></label>
      <p className="text-sm">Pakistan time. The same opening and closing time means 24 hours.</p>
      <button className="btn">Save hours</button>
    </form>
  );
}

type Person = { id: string; email: string | null; full_name: string | null; phone: string | null; role: string; orders: number; spent: number };

export function People({ myId }: { myId: string }) {
  const [q, setQ] = useState("");
  const { data } = useGet<Person[]>(`/admin/people?q=${encodeURIComponent(q)}`);
  const send = useSend();
  return (
    <section>
      <h2 className="mb-2 text-2xl font-extrabold">Customers and staff</h2>
      <input className="field max-w-sm" type="search" placeholder="Search name, phone or email" aria-label="Search people" maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="overflow-x-auto">
        <table className="mt-3 w-full text-left">
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Orders</th><th>Delivered value</th><th>Role</th></tr></thead>
          <tbody>
            {data?.map((p) => (
              <tr key={p.id} className="border-t border-ink/10">
                <td className="py-2">{p.full_name ?? "No name"}</td><td>{p.phone}</td><td>{p.email ?? "Guest"}</td>
                <td>{p.orders}</td><td>{rs(p.spent)}</td>
                <td>
                  <select className="field" aria-label="Role" value={p.role} disabled={p.id === myId || !p.email}
                    onChange={(e) => confirm(`Make ${p.email} ${e.target.value}?`) && send.mutate([`/admin/people/${p.id}/role`, "PATCH", { role: e.target.value }])}>
                    <option>customer</option><option>staff</option><option>admin</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
