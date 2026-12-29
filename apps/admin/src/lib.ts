import { createClient } from "@supabase/supabase-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const env = import.meta.env;
export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_KEY);
export const NAME: string = env.VITE_RESTAURANT_NAME || "My Restaurant";
export const rs = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;

export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`${env.VITE_API_URL}/api/v1${path}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
    headers: { Authorization: `Bearer ${data.session?.access_token}`, "Content-Type": "application/json" },
  });
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.detail;
    throw new Error(typeof detail === "string" ? detail : "Check the values you entered.");
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const useGet = <T,>(path: string, every?: number) =>
  useQuery({ queryKey: [path], queryFn: () => api<T>(path), refetchInterval: every, refetchIntervalInBackground: true });

/** Sends a change, then reloads what is on screen. Errors show in an alert. */
export function useSend() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ([path, method, body]: [string, string, unknown?]) => api(path, method, body),
    onSuccess: () => client.invalidateQueries(),
    onError: (error) => alert(error.message),
  });
}
