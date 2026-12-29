import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, rs, type Order } from "../lib";

type Options = { bank: { name: string; title: string; iban: string } | null; test_mode: boolean };

export default function Pay({ order, done }: { order: Order; done: () => void }) {
  const { data } = useQuery({ queryKey: ["methods"], queryFn: () => api<Options>("/payment-methods") });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(path: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      await api(`/orders/${order.id}/${path}`, body);
      done();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function payOnline() {
    setError("");
    try {
      const page = await api<{ url: string; fields: Record<string, string> }>(`/orders/${order.id}/pay`, {});
      const form = Object.assign(document.createElement("form"), { method: "POST", action: page.url });
      for (const [name, value] of Object.entries(page.fields)) {
        form.append(Object.assign(document.createElement("input"), { type: "hidden", name, value }));
      }
      document.body.append(form);
      form.submit();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!data) return null;
  return (
    <section className="space-y-3 rounded-xl bg-mist p-4">
      {order.payment_method === "bank" ? (
        <form className="space-y-3" onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          void send("bank-reference", { reference: String(new FormData(e.currentTarget).get("reference")).trim() });
        }}>
          <p>Send exactly <b>{rs(order.total)}</b> to:</p>
          {data.bank && <p>{data.bank.name}<br />{data.bank.title}<br /><b className="break-all">{data.bank.iban}</b></p>}
          {order.payment_reference ? <p>We received reference <b>{order.payment_reference}</b> and are checking it.</p> : (
            <>
              <label className="block">Transaction reference<input className="field" name="reference" required minLength={4} maxLength={60} pattern="[A-Za-z0-9 \-\/]+" /></label>
              <button className="btn" disabled={busy}>I have sent the money</button>
            </>
          )}
        </form>
      ) : data.test_mode ? (
        <>
          <p>Test payment. No real money moves.</p>
          <button className="btn mr-3" disabled={busy} onClick={() => send("mock-pay", { success: true })}>Pay (succeed)</button>
          <button className="min-h-11 underline" disabled={busy} onClick={() => send("mock-pay", { success: false })}>Make it fail</button>
          {order.payment_status === "failed" && <p className="text-chili">Payment failed. You can try again.</p>}
        </>
      ) : <button className="btn" onClick={payOnline}>Pay {rs(order.total)}</button>}
      <p role="alert" className="text-chili">{error}</p>
    </section>
  );
}
