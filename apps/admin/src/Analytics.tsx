import { useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, rs, useGet } from "./lib";

type Point = { name: string | number; value: number };
type Data = {
  today: number; week: number; month: number; revenue: number; paid_orders: number; average: number;
  orders: number; cancelled: number; customers: { new: number; repeat: number };
  daily: Point[]; hours: Point[]; areas: Point[]; methods: Point[]; categories: Point[]; best: Point[];
};
const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });

async function downloadCsv(range: string) {
  const list = await api<Record<string, unknown>[]>(`/admin/analytics/export?${range}`);
  if (!list.length) return alert("No orders in these dates.");
  // A leading quote stops spreadsheet programs from running a cell as a formula.
  const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const csv = [Object.keys(list[0]), ...list.map(Object.values)].map((r) => r.map(cell).join(",")).join("\n");
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "orders.csv" });
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function Analytics() {
  const [start, setStart] = useState(day(new Date(Date.now() - 29 * 86_400_000)));
  const [end, setEnd] = useState(day(new Date()));
  const range = `start=${start}&end=${end}`;
  const { data, error } = useGet<Data>(`/admin/analytics?${range}`, 60_000);
  const card = (label: string, value: string | number) => (
    <div className="card" key={label}><p className="text-sm">{label}</p><p className="text-2xl font-extrabold">{value}</p></div>
  );
  const chart = (title: string, points: Point[], money = true) => (
    <section className="card">
      <h3 className="mb-2 font-bold">{title}</h3>
      {points.length === 0 ? <p>No sales in these dates.</p> : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={points}>
            <XAxis dataKey="name" /><YAxis width={60} allowDecimals={false} />
            <Tooltip formatter={(v) => (money ? rs(Number(v)) : String(v))} />
            <Bar dataKey="value" name={money ? "Sales" : "Sold"} fill="#0f5c3f" />
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label>From<input className="field" type="date" value={start} max={end} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
        <label>To<input className="field" type="date" value={end} min={start} onChange={(e) => e.target.value && setEnd(e.target.value)} /></label>
        <button className="btn2" onClick={() => downloadCsv(range).catch((e) => alert(e.message))}>Download CSV</button>
      </div>
      {error && <p role="alert" className="text-chili">{error.message}</p>}
      {data && <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {card("Today", rs(data.today))}{card("This week", rs(data.week))}{card("This month", rs(data.month))}
          {card("Sales in these dates", rs(data.revenue))}{card("Orders", data.orders)}{card("Average paid order", rs(data.average))}
          {card("Cancelled", data.cancelled)}{card("New customers", data.customers.new)}{card("Repeat customers", data.customers.repeat)}
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {chart("Sales by day", data.daily)}{chart("Best sellers (quantity)", data.best, false)}
          {chart("Food sales by category", data.categories)}{chart("Sales by area", data.areas)}
          {chart("Sales by hour of day", data.hours)}{chart("Sales by payment method", data.methods)}
        </div>
      </>}
    </div>
  );
}
