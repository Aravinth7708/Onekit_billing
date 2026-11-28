import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useCompany, useInvoices } from "@/lib/store";
import { calcTotals, fmtDate, inr } from "@/lib/invoice";

export const Route = createFileRoute("/invoices/")({
  head: () => ({
    meta: [
      { title: "Invoices — OneKit Billing" },
      { name: "description", content: "All invoices issued by OneKit." },
      { property: "og:title", content: "Invoices — OneKit Billing" },
      { property: "og:description", content: "All invoices issued by OneKit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InvoiceList,
});

function InvoiceList() {
  const { invoices, ready } = useInvoices();
  const { company } = useCompany();
  const [q, setQ] = useState("");
  const list = invoices.filter((i) =>
    `${i.customerName} ${i.number} ${i.items.map((x) => x.service).join(" ")}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Invoices</h1>
        <Link to="/invoices/new" className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">New invoice</Link>
      </div>
      <input placeholder="Search client, number or service" value={q} onChange={(e) => setQ(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      {ready && list.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No invoices found.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {list.map((inv) => (
            <li key={inv.id}>
              <Link to="/invoices/$id" params={{ id: inv.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 p-4 hover:bg-muted/50">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{inv.customerName || "—"}</span>
                  <span className="block truncate text-xs text-muted-foreground">{inv.number} · {fmtDate(inv.date)} · {inv.items.map((x) => x.service).join(", ")}</span>
                </span>
                <span className="font-medium tabular-nums">₹{inr(calcTotals(inv, company.state).total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
