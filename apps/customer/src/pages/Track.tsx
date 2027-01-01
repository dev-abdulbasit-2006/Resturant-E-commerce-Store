import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { api, rs, supabase, useSession, type Order } from "../lib";
import { DRINKS } from "../showcase/data";
import { Status } from "../ui";
import Pay from "./Pay";

const icons = {
  flame: <path d="M12 22c4.1 0 7-2.7 7-6.2 0-2.9-1.9-5.2-4-6.8.2 2-1 2.8-1 2.8.4-4-2-7.3-4.3-9.3.3 3.3-.9 5.5-2.3 7.4C6 11.8 5 13.4 5 15.8 5 19.3 7.9 22 12 22Zm0 0c-1.7 0-2.8-1.2-2.8-2.6 0-1.6 1.1-2.6 2.8-4.1 1.7 1.5 2.8 2.5 2.8 4.1 0 1.4-1.1 2.6-2.8 2.6Z"/>,
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  clipboard: <><rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1" fill="currentColor" stroke="none"/><path d="m9 13 2 2 4-4"/></>,
  pan: <><path d="M3 13h13v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-2Zm13 1 5-3M7 10c-2-1.4 2-2.5 0-4m4 4c-2-1.4 2-2.5 0-4"/><path d="M15 8h.01"/></>,
  scooter: <><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h4a3 3 0 0 0 3-3V6h-3m3 3h3l2 2M3 11h6l3 6M3 8h5"/></>,
  bag: <><path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></>,
  pin: <><path d="M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
  cash: <><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.4"/><path d="M3 10a4 4 0 0 0 4-4m10 0a4 4 0 0 0 4 4m0 4a4 4 0 0 0-4 4M7 18a4 4 0 0 0-4-4"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  download: <path d="M12 3v12m-4-4 4 4 4-4M5 15v5h14v-5"/>,
  home: <><path d="m3 11 9-7 9 7M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></>,
  phone: <path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2-2-5Z"/>,
  chat: <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H4l1.6-3.2A7.5 7.5 0 1 1 20 11.5Z"/>,
  spark: <><path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/></>,
}

function Icon({ name, size = 22, className }: { name: keyof typeof icons; size?: number; className?: string }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className}>{icons[name]}</svg>
}

function ScooterArt() {
  return <svg aria-hidden="true" viewBox="0 0 450 250" className="h-full w-full overflow-visible">
    <path d="M-15 213c53-44 105-34 153-11 89 43 182 30 234-28 58-66 36-144-20-159-35-9-63 2-80 22" fill="none" stroke="#f0a06a" strokeOpacity=".48" strokeWidth="1.5" strokeDasharray="4 7"/>
    <circle cx="343" cy="131" r="99" fill="#7a2e0e" opacity=".7"/>
    <circle cx="343" cy="131" r="81" fill="none" stroke="#f0a06a" strokeOpacity=".28"/>
    <path d="M132 78v24m-12-12h24m225-53v25m-12-12h24m-4 155v15m-7.5-7.5h15" stroke="#ffc53d" strokeWidth="2" strokeLinecap="round"/>
    <path d="M116 139h63m-72 14h50m-24 14h37" stroke="#ffd2a8" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="214" cy="42" r="3" fill="#ffc53d"/><circle cx="409" cy="100" r="3" fill="#ffc53d"/><circle cx="108" cy="183" r="2" fill="#ffd2a8"/>
    <g className="motion-safe:animate-[scoot_3s_ease-in-out_infinite]" stroke="#2a1006" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="270" cy="197" rx="119" ry="8" fill="#1f0b03" stroke="none"/>
      <circle cx="197" cy="169" r="24" fill="#2a1006" stroke="#f8ebce"/><circle cx="197" cy="169" r="10" fill="#f8ebce"/>
      <circle cx="333" cy="169" r="24" fill="#2a1006" stroke="#f8ebce"/><circle cx="333" cy="169" r="10" fill="#f8ebce"/>
      <path d="M170 153c3-17 17-26 37-26h29c7 0 12 4 15 11l5 16h27c9 0 13-4 15-13l10-40h19l-10 54c-3 13-15 22-31 22h-50c-11 0-15-4-19-11l-4-7h-42Z" fill="#f7e9cb"/>
      <path d="M237 159h49m25-48h15m-144 37c7-5 18-7 28-7" fill="none" stroke="#a0623a"/>
      <path d="M311 152c4-12 13-18 23-18 12 0 24 7 27 19Z" fill="#ee4509"/>
      <path d="m326 109-10-26h-21m20 0 8-9" fill="none" stroke="#f7e9cb" strokeWidth="4"/>
      <rect x="318" y="91" width="19" height="14" rx="6" fill="#ee4509"/>
      <path d="M209 124c0-4 3-6 7-6h35c5 0 8 2 8 5 0 4-3 7-8 7h-42Z" fill="#ee4509"/>
      <rect x="171" y="80" width="49" height="48" rx="7" fill="#ee4509"/>
      <path d="M171 92h49m-24 5c3 4 6 7 6 11a7 7 0 0 1-14 0c0-3 2-5 4-7 0 2 2 3 2 3 2-2 2-4 2-7Z" fill="none" strokeWidth="2"/>
    </g>
  </svg>
}

function DeliveryMap({ left, total }: { left: number; total: number }) {
  const route = useRef<SVGPathElement>(null)
  const rider = useRef<SVGGElement>(null)
  useEffect(() => {
    const path = route.current
    if (!path) return
    const length = path.getTotalLength(), arrive = performance.now() + left * 1000
    let frame = 0
    const move = () => {
      const done = Math.min(1, Math.max(0, 1 - (arrive - performance.now()) / (total * 1000)))
      const at = path.getPointAtLength(length * done)
      rider.current?.setAttribute('transform', `translate(${at.x} ${at.y})`)
      if (done < 1) frame = requestAnimationFrame(move)
    }
    move()
    return () => cancelAnimationFrame(frame)
  }, [left, total])
  const streets = ['M-10 35 130 28l98 27 155-9 157 16','M-5 192l140-13 168 19 230-25','M91-10 102 74 68 161l9 79','M187-10l-19 72 21 69-8 119','M279-10l-19 78 22 67-21 112','M384-8l-23 77 11 76 35 83','M476-8l-29 100 19 49-12 99','M-10 103l135 9 86-20 104 11 69-4 150 15','M-5 153l111-19 95 24 136-12 192 11']
  return <svg role="img" aria-label="Illustrated route from the restaurant to your home" viewBox="0 0 520 216" className="w-full bg-[#fbeedb]">
    <path d="M0 0h81l12 37-15 36H0ZM405 148l45 9 31 59h-74l-13-34Z" fill="#f6ddbb"/>
    {streets.map((street) => <path key={street} d={street} fill="none" stroke="#fffdf7" strokeWidth="7"/>)}
    <path ref={route} d="M87 139 122 135 167 146 186 133 176 105 211 94 261 99 273 126 315 144 369 143 362 102 389 100 431 106" fill="none" stroke="#ee4509" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="6 7"/>
    <circle cx="87" cy="139" r="14" fill="#35150a"/><circle cx="431" cy="106" r="14" fill="#35150a"/>
    <path d="M82 144v-9h10v9m-12-8 7-5 7 5m333-28 4-4 4 4m-7 0v5h6v-5" fill="none" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    <g ref={rider}>
      <circle r="16" fill="#ffc53d" stroke="white" strokeWidth="3"/>
      <g transform="translate(-10 -10)"><Icon name="scooter" size={20}/></g>
    </g>
    <g fill="#2a1006" fontSize="15" fontWeight="700"><text x="29" y="112">Restaurant</text><text x="404" y="78">Your home</text></g>
  </svg>
}

function CardHeading({ icon, title, aside }: { icon: keyof typeof icons; title: string; aside?: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ffedd5] text-[#9a3412]"><Icon name={icon} size={20}/></span>
      <h2 className="text-xl font-extrabold leading-tight tracking-[-0.035em]">{title}</h2>
    </div>
    {aside}
  </div>
}

const STEPS = [
  ["placed", "Order placed", "We have received your order.", "check"],
  ["accepted", "Accepted", "The kitchen has confirmed your order.", "clipboard"],
  ["preparing", "Cooking", "Your food is being made fresh.", "pan"],
  ["packing", "Packing", "We are packing your food.", "bag"],
  ["out_for_delivery", "Out for delivery", "Your rider is on the way to you.", "scooter"],
  ["delivered", "Delivered", "Your food has arrived. Enjoy!", "home"],
] as const;
const panel = "rounded-3xl border border-[#f0dcc0] bg-white p-5 shadow-sm";

export default function Track() {
  const { id } = useParams();
  const session = useSession();
  const { data: order, error, isLoading, refetch } = useQuery({
    queryKey: ["order", id, session?.user.id], queryFn: () => api<Order>(`/orders/${id}`),
    enabled: !!session, refetchInterval: 10_000, // this also moves an automatic order along
  });
  const site = useQuery({ queryKey: ["site"], queryFn: () => api<Record<string, string>>("/site") }).data;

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

  const cancelled = order.status === "cancelled";
  const delivered = order.status === "delivered";
  const current = order.packing ? "packing" : order.status;
  const at = STEPS.findIndex(([key]) => key === current);
  const minutes = order.seconds_left == null ? null : Math.max(1, Math.ceil(order.seconds_left / 60));
  const headline = cancelled ? "Cancelled" : delivered ? "Delivered!" : minutes ? `${minutes} min` : "Confirming";
  const note = cancelled ? "This order was cancelled." : STEPS[at]?.[2] ?? "Waiting for your payment.";
  const payment = order.payment_status === "paid" ? (cancelled ? "Paid. We will refund you." : "Payment received.")
    : order.payment_status === "refunded" ? "Payment refunded."
    : cancelled ? "Nothing was confirmed as paid. If money left your account, call us."
    : order.payment_method === "cod" ? "Pay in cash on delivery." : "Waiting for your payment.";

  return (
    <div className="space-y-5 pt-3 text-[#2a1006]">
      <div>
        <h1 className="text-4xl font-extrabold">Track your order</h1>
        <p className="text-sm text-[#6b4a38]">Order #{order.order_number}</p>
      </div>
      <section aria-label="Estimated arrival" className="relative isolate overflow-hidden rounded-3xl bg-[#35150a] p-6 text-[#fff4e3] sm:min-h-52">
        <div className="absolute right-0 top-0 -z-10 hidden h-full w-1/2 sm:block"><ScooterArt /></div>
        <p className="text-sm font-bold uppercase tracking-widest text-[#ffd9a0]">{delivered || cancelled ? "Your order" : "Estimated arrival"}</p>
        <p className="mt-2 text-5xl font-extrabold">{headline}</p>
        <p aria-live="polite" className="mt-3 max-w-xs text-sm font-semibold">{note}</p>
      </section>

      {order.status === "out_for_delivery" && order.ride_seconds != null && order.ride_left != null && (
        <section className={`${panel} overflow-hidden !p-0`}>
          <div className="p-5">
            <CardHeading icon="scooter" title="Your rider is on the way" />
            <p className="mt-2 text-sm text-[#6b4a38]">Illustrated route, not live GPS.</p>
          </div>
          <DeliveryMap left={order.ride_left} total={order.ride_seconds} />
        </section>
      )}

      <div className="grid items-start gap-5 md:grid-cols-2">
        {!cancelled && (
          <section className={panel}>
            <CardHeading icon="clipboard" title="Order status" />
            <ol className="mt-4 space-y-1">
              {STEPS.map(([key, label, text, icon], i) => (
                <li key={key} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-3 rounded-2xl p-2 ${i === at ? "bg-[#ffedd5]" : ""}`}>
                  <span className={`grid size-10 shrink-0 place-items-center rounded-full ${i === at ? "bg-[#c2410c] text-white" : i < at ? "bg-[#35150a] text-white" : "bg-[#f3ece2] text-[#6b4a38]"}`}>
                    <Icon name={i < at || (delivered && i === at) ? "check" : icon} size={20} />
                  </span>
                  <div><p className="font-extrabold">{label}</p><p className="text-sm text-[#6b4a38]">{text}</p></div>
                </li>
              ))}
            </ol>
          </section>
        )}
        <div className="grid gap-4">
          <section className={panel}>
            <CardHeading icon="bag" title="Order summary" />
            <ul className="mt-3 space-y-2">
              {order.items.map((item, n) => {
                const art = DRINKS.find((x) => x.name === item.product_name)?.art.thumb;
                return (
                  <li key={n} className="flex items-center gap-3">
                    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#ffedd5]">
                      {art ? <img src={art} alt="" className="size-full object-contain" /> : <Icon name="bag" />}
                    </span>
                    <b>{item.quantity} × {item.product_name}</b>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-4 space-y-1 border-t border-[#f0dcc0] pt-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{rs(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Delivery fee</dt><dd>{rs(order.delivery_fee)}</dd></div>
              <div className="flex justify-between text-base font-extrabold"><dt>Total</dt><dd>{rs(order.total)}</dd></div>
            </dl>
          </section>
          <section className={panel}>
            <CardHeading icon="pin" title="Delivery address" />
            <p className="mt-2 text-sm">{order.address_text}, {order.area_name}</p>
          </section>
          <section className={panel}>
            <CardHeading icon="cash" title="Payment" />
            <p className="mt-2 text-sm font-semibold">{payment}</p>
          </section>
          {site?.phone && (
            <a href={`tel:${site.phone}`} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#35150a] font-bold text-white">
              <Icon name="phone" size={18} /> Call the restaurant
            </a>
          )}
        </div>
      </div>
      {order.status === "awaiting_payment" && <Pay order={order} done={() => void refetch()} />}
    </div>
  );
}
