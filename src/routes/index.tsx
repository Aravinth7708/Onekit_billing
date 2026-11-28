import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useCompany, useInvoices } from "@/lib/store";
import { calcTotals, fmtDate, inr } from "@/lib/invoice";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Reports — OneKit Billing" },
      { name: "description", content: "Revenue and service reports for OneKit invoices." },
      { property: "og:title", content: "Reports — OneKit Billing" },
      { property: "og:description", content: "Revenue and service reports for OneKit invoices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reports,
});

function Reports() {
  const { invoices, ready } = useInvoices();
  const { company } = useCompany();
  const [month, setMonth] = useState("all");

  const months = useMemo(
    () => Array.from(new Set(invoices.map((i) => i.date.slice(0, 7)))).sort().reverse(),
    [invoices],
  );
  const filtered = month === "all" ? invoices : invoices.filter((i) => i.date.startsWith(month));

  const stats = useMemo(() => {
    let revenue = 0, tax = 0, taxable = 0;
    const byService = new Map<string, number>();
    const byClient = new Map<string, number>();
    for (const inv of filtered) {
      const t = calcTotals(inv, company.state);
      revenue += t.total;
      tax += t.cgst + t.sgst + t.igst;
      taxable += t.taxable;
      const ratio = t.subtotal ? t.taxable / t.subtotal : 0;
      for (const it of inv.items) byService.set(it.service, (byService.get(it.service) ?? 0) + (Number(it.amount) || 0) * ratio);
      byClient.set(inv.customerName || "—", (byClient.get(inv.customerName || "—") ?? 0) + t.total);
    }
    const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]);
    return { revenue, tax, taxable, services: sort(byService), clients: sort(byClient).slice(0, 5) };
  }, [filtered, company.state]);

  const maxService = stats.services[0]?.[1] ?? 1;
  const monthLabel = (m: string) => new Date(m + "-01T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:flex sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Reports</h1>
          <p className="text-sm text-muted-foreground">Billing overview across your services.</p>
        </div>
        <select
          aria-label="Period"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">All time</option>
          {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total billed" value={`₹${inr(stats.revenue)}`} />
        <Stat label="Taxable value" value={`₹${inr(stats.taxable)}`} />
        <Stat label="GST collected" value={`₹${inr(stats.tax)}`} />
        <Stat label="Invoices" value={String(filtered.length)} />
      </div>

      {ready && invoices.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <p className="font-medium">No invoices yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Create your first invoice to see reports here.</p>
          <Link to="/invoices/new" className="mt-4 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">New invoice</Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border p-5">
            <h2 className="font-semibold">Revenue by service</h2>
            <p className="text-xs text-muted-foreground">Before tax, after discounts</p>
            <ul className="mt-4 space-y-3">
              {stats.services.map(([name, val]) => (
                <li key={name}>
                  <div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{name}</span><span className="shrink-0 tabular-nums">₹{inr(val)}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(val / maxService) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border p-5">
            <h2 className="font-semibold">Top clients</h2>
            <ul className="mt-4 divide-y">
              {stats.clients.map(([name, val]) => (
                <li key={name} className="flex justify-between gap-3 py-2 text-sm"><span className="min-w-0 truncate">{name}</span><span className="shrink-0 tabular-nums">₹{inr(val)}</span></li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Recent invoices</h2>
              <Link to="/invoices" className="text-sm underline underline-offset-4">View all</Link>
            </div>
            <ul className="mt-3 divide-y">
              {filtered.slice(0, 6).map((inv) => (
                <li key={inv.id}>
                  <Link to="/invoices/$id" params={{ id: inv.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 text-sm hover:bg-muted/50">
                    <span className="min-w-0"><span className="block truncate font-medium">{inv.customerName || "—"}</span><span className="text-xs text-muted-foreground">{inv.number} · {fmtDate(inv.date)}</span></span>
                    <span className="tabular-nums">₹{inr(calcTotals(inv, company.state).total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold tabular-nums sm:text-2xl">{value}</p>
    </div>
  );
}
