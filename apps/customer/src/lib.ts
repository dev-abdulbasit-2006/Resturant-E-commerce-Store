import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

const env = import.meta.env;
export const NAME: string = env.VITE_RESTAURANT_NAME || "My Restaurant";
// Opened from a phone by IP address, "localhost" must become the computer's address.
const API_URL: string = String(env.VITE_API_URL).replace("localhost", location.hostname);
export const CONFIGURED = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_KEY && env.VITE_API_URL);
// A placeholder stops a blank white page when the host has no settings yet.
export const supabase = createClient(env.VITE_SUPABASE_URL || "http://not-set.invalid", env.VITE_SUPABASE_KEY || "not-set");

export type Size = { id: number; name: string; extra_price: number };
export type AddOn = { id: number; name: string; price: number; is_available: boolean };
export type Product = {
  id: number; category_id: number; name: string; slug: string; description: string; ingredients: string;
  image_path: string | null; base_price: number; is_available: boolean; sizes: Size[]; add_ons: AddOn[];
};
export type Category = { id: number; name: string };
export type Paged<T> = { items: T[]; total: number; page: number; page_size: number };
export type Order = {
  id: string; order_number: number; status: string; total: number; created_at: string;
  payment_method: string; payment_status: string; payment_reference: string | null; subtotal: number; delivery_fee: number; area_name: string; address_text: string;
  seconds_left: number | null; ride_seconds: number | null; ride_left: number | null; packing: boolean;
  items: { product_name: string; quantity: number }[];
};

export const rs = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;
export const imageUrl = (path: string) => `${env.VITE_SUPABASE_URL}/storage/v1/object/public/menu/${path}`;

// Render's free server sleeps. Wake it as soon as the site opens.
if (CONFIGURED) void fetch(`${API_URL}/health`).catch(() => {});

export async function api<T>(path: string, body?: unknown, retried = false): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(`${API_URL}/api/v1${path}`, {
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  }).catch(() => {
    throw new Error("Cannot reach the server. Check your internet and try again in a minute.");
  });
  if (res.status === 401 && token && !retried) {
    // The saved login is no longer accepted: drop it. A guest gets a new one and the request is sent again.
    const guest = data.session?.user.is_anonymous;
    await supabase.auth.signOut({ scope: "local" });
    if (guest) {
      const again = await supabase.auth.signInAnonymously();
      if (!again.error) return api<T>(path, body, true);
    }
  }
  if (!res.ok) {
    if (res.status === 404 && path.startsWith("/products/")) throw new Error("not in the database. Run: python add_dishes.py");
    const detail = (await res.json().catch(() => null))?.detail;
    throw new Error(typeof detail === "string" ? detail : "Check your details and try again.");
  }
  return res.json();
}

/** undefined while loading, null when signed out */
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}
