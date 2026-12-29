import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { api, rs, supabase, useSession, type Order } from "../lib";
import { Status } from "../ui";
import Pay from "./Pay";

const STEPS = [["placed", "Order placed"], ["accepted", "Accepted"], ["preparing", "Preparing"],
  ["out_for_delivery", "Out for delivery"], ["delivered", "Delivered"]];

export default function Track() {
  const { id } = useParams();
  const session = useSession();
  const { data: order, error, isLoading, refetch } = useQuery({
    queryKey: ["order", id, session?.user.id], queryFn: () => api<Order>(`/orders/${id}`),
    enabled: !!session, refetchInterval: 30_000, // backup if the live connection drops
  });

  useEffect(() => {
    if (!session) return;
    const channel = supabase.channel(`order-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` },
        () => void refetch())
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [id, session?.access_token, refetch]);

  if (session === null) return <p>Sign in with the account that placed this order.</p>;
  if (!order) return <Status loading={isLoading || session === undefined} error={error} />;
  const at = STEPS.findIndex(([key]) => key === order.status);
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-3xl font-extrabold">Order {order.order_number}</h1>
      {order.status === "cancelled" ? <p className="text-chili">This order was cancelled.</p> : (
        <ol aria-live="polite">
          {STEPS.map(([key, label], i) => (
            <li key={key} aria-current={i === at ? "step" : undefined}
              className={`border-l-4 py-2 pl-4 ${i <= at ? "border-leaf font-semibold" : "border-mist text-ink/50"}`}>
              {label}{i === at && " (now)"}
            </li>
          ))}
        </ol>
      )}
      <p>{order.items.map((i) => `${i.quantity} × ${i.product_name}`).join(", ")}</p>
      <p>{order.address_text}, {order.area_name}</p>
      <p className="font-bold">Total {rs(order.total)} (includes {rs(order.delivery_fee)} delivery)</p>
      <p>
        {order.payment_status === "paid" ? (order.status === "cancelled" ? "Paid. We will refund you." : "Payment received.")
          : order.payment_status === "refunded" ? "Payment refunded."
          : order.status === "cancelled" ? "Nothing was confirmed as paid. If money left your account, call us."
          : order.payment_method === "cod" ? "Pay in cash on delivery." : "Waiting for your payment."}
      </p>
      {order.status === "awaiting_payment" && <Pay order={order} done={() => void refetch()} />}
    </div>
  );
}
