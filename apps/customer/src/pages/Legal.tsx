import { NAME } from "../lib";

// Draft text. The restaurant owner must check and approve it before launch.
const PAGES = {
  privacy: ["Privacy", [
    "We collect your name, mobile number, delivery address, email (if you make an account) and order history.",
    "We use them to take, deliver and support your orders. We do not sell them.",
    "Our hosting and database providers process this data for us, and payment providers handle your payment. We do not store card numbers.",
    "Your cart and sign-in are saved in your browser. Contact us to see, correct or delete your data."]],
  terms: ["Terms", [
    "Orders depend on opening hours, delivery area and item availability.",
    "Prices are in Pakistani rupees. The total shown at checkout includes the delivery fee.",
    "Please give a correct phone number and address. We may call to confirm and may refuse suspicious orders.",
    "Online and bank orders are prepared only after payment is confirmed."]],
  refunds: ["Refunds and cancellations", [
    "To cancel, call us as soon as possible. Food that is already being prepared may not be cancellable.",
    "If we cancel a paid order, we return the money to you.",
    "If your food is wrong or damaged, contact us the same day."]],
} as const;

export default function Legal({ page }: { page: keyof typeof PAGES }) {
  const [title, lines] = PAGES[page];
  return (
    <article className="max-w-xl space-y-3">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <p>{NAME}</p>
      {lines.map((line) => <p key={line}>{line}</p>)}
    </article>
  );
}
