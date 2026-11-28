import { useEffect, useState, useCallback } from "react";
import { DEFAULT_COMPANY, type Company, type Invoice } from "./invoice";
import { isSupabaseConfigured, supabaseRest } from "./supabase";

const INV_KEY = "onekit.invoices";
const CO_KEY = "onekit.company.v2";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useInvoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [ready, setReady] = useState(false);

  const persistLocal = useCallback((next: Invoice[]) => {
    localStorage.setItem(INV_KEY, JSON.stringify(next));
    setInvoices(next);
  }, []);

  useEffect(() => {
    const cached = read<Invoice[]>(INV_KEY, []);
    setInvoices(cached);
    if (!isSupabaseConfigured) {
      setReady(true);
      return;
    }
    let active = true;
    supabaseRest<{ data: Invoice }[]>("invoices?select=data&order=date.desc")
      .then((rows) => {
        if (!active) return;
        const remote = rows.map((r) => r.data);
        localStorage.setItem(INV_KEY, JSON.stringify(remote));
        setInvoices(remote);
      })
      .catch((err) => console.error("Failed to load invoices from Supabase:", err))
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const save = (inv: Invoice) => {
    const cur = read<Invoice[]>(INV_KEY, []);
    persistLocal([inv, ...cur.filter((i) => i.id !== inv.id)]);
    if (isSupabaseConfigured) {
      void supabaseRest("invoices?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({
          id: inv.id,
          number: inv.number,
          date: inv.date,
          data: inv,
        }),
      }).catch((err) => console.error("Failed to save invoice to Supabase:", err));
    }
  };

  const remove = (id: string) => {
    persistLocal(read<Invoice[]>(INV_KEY, []).filter((i) => i.id !== id));
    if (isSupabaseConfigured) {
      void supabaseRest(`invoices?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch((err) => console.error("Failed to delete invoice from Supabase:", err));
    }
  };

  return { invoices, ready, save, remove };
}

export function useCompany() {
  const [company, setCompany] = useState<Company>(DEFAULT_COMPANY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setCompany({ ...DEFAULT_COMPANY, ...read<Partial<Company>>(CO_KEY, {}) });
    if (!isSupabaseConfigured) {
      setReady(true);
      return;
    }
    let active = true;
    supabaseRest<{ data: Partial<Company> }[]>("company_settings?id=eq.default&select=data")
      .then((rows) => {
        if (!active || !rows[0]?.data) return;
        const merged = { ...DEFAULT_COMPANY, ...rows[0].data };
        localStorage.setItem(CO_KEY, JSON.stringify(merged));
        setCompany(merged);
      })
      .catch((err) => console.error("Failed to load company settings from Supabase:", err))
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const save = (c: Company) => {
    localStorage.setItem(CO_KEY, JSON.stringify(c));
    setCompany(c);
    if (isSupabaseConfigured) {
      void supabaseRest("company_settings?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({ id: "default", data: c }),
      }).catch((err) => console.error("Failed to save company settings to Supabase:", err));
    }
  };

  return { company, ready, save };
}
