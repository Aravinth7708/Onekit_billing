const DEFAULT_REST_URL = "https://gufjqolcdodphplhwidj.supabase.co/rest/v1";

export const SUPABASE_REST_URL = (
  import.meta.env.VITE_SUPABASE_URL || DEFAULT_REST_URL
).replace(/\/+$/, "");

export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(SUPABASE_REST_URL && SUPABASE_ANON_KEY);

export async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("apikey", SUPABASE_ANON_KEY);
  if (SUPABASE_ANON_KEY.startsWith("eyJ")) {
    headers.set("Authorization", `Bearer ${SUPABASE_ANON_KEY}`);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${SUPABASE_REST_URL}/${path.replace(/^\/+/, "")}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase error (${res.status}): ${text || res.statusText}`);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
