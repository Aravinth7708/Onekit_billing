import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { InvoiceDoc } from "@/components/InvoiceDoc";
import { useCompany, useInvoices } from "@/lib/store";
import { SERVICES, type Invoice, type LineItem } from "@/lib/invoice";

export const Route = createFileRoute("/invoices/new")({
  validateSearch: (s: Record<string, unknown>): { edit?: string } =>
    typeof s["edit"] === "string" ? { edit: s["edit"] } : {},
  head: () => ({
    meta: [
      { title: "New invoice" },
      { name: "description", content: "Create a GST tax invoice for a OneKit service." },
      { property: "og:title", content: "New invoice" },
      { property: "og:description", content: "Create a GST tax invoice for a OneKit service." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewInvoice,
});

const newItem = (): LineItem => ({ id: crypto.randomUUID(), service: SERVICES[0] ?? "Service", description: "", sac: "998361", amount: 0 });

const blank = (): Invoice => ({
  id: crypto.randomUUID(),
  number: "",
  date: new Date().toISOString().slice(0, 10),
  customerName: "", customerEmail: "", customerPhone: "", customerGstin: "", customerAddress: "",
  placeOfSupply: "Tamil Nadu - 33",
  paymentMode: "Bank Transfer", transactionRef: "",
  reverseCharge: false, discount: 0, taxRate: 18,
  items: [newItem()],
});

const input = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`block space-y-1 ${className}`}><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</label>;
}

function NewInvoice() {
  const { edit } = Route.useSearch();
  const { invoices, ready, save } = useInvoices();
  const { company, ready: coReady } = useCompany();
  const navigate = useNavigate();
  const [inv, setInv] = useState<Invoice | null>(null);

  useEffect(() => {
    if (!ready || !coReady || inv) return;
    const existing = edit ? invoices.find((i) => i.id === edit) : undefined;
    if (existing) return setInv(existing);
    const b = blank();
    b.number = `${company.invoicePrefix}${String(invoices.length + 1).padStart(4, "0")}`;
    setInv(b);
  }, [ready, coReady, edit, invoices, company.invoicePrefix, inv]);

  if (!inv) return null;
  const set = <K extends keyof Invoice>(k: K, v: Invoice[K]) => setInv({ ...inv, [k]: v });
  const setItem = (id: string, patch: Partial<LineItem>) => set("items", inv.items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const submit = () => {
    if (!inv.customerName.trim()) return alert("Please enter the client name.");
    save(inv);
    navigate({ to: "/invoices/$id", params: { id: inv.id } });
  };

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{edit ? "Edit invoice" : "New invoice"}</h1>

        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="font-semibold">Client</h2>
          <Field label="Client name"><input className={input} value={inv.customerName} onChange={(e) => set("customerName", e.target.value)} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Email"><input className={input} type="email" value={inv.customerEmail} onChange={(e) => set("customerEmail", e.target.value)} /></Field>
            <Field label="Phone"><input className={input} value={inv.customerPhone} onChange={(e) => set("customerPhone", e.target.value)} /></Field>
            <Field label="Client GSTIN"><input className={input} value={inv.customerGstin} onChange={(e) => set("customerGstin", e.target.value)} /></Field>
            <Field label="Place of supply"><input className={input} value={inv.placeOfSupply} onChange={(e) => set("placeOfSupply", e.target.value)} /></Field>
          </div>
          <Field label="Client address"><input className={input} value={inv.customerAddress} onChange={(e) => set("customerAddress", e.target.value)} /></Field>
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="font-semibold">Invoice</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Invoice number"><input className={input} value={inv.number} onChange={(e) => set("number", e.target.value)} /></Field>
            <Field label="Order ID"><input className={input} value={inv.orderId ?? ""} onChange={(e) => set("orderId", e.target.value)} /></Field>
            <Field label="Invoice date"><input className={input} type="date" value={inv.date} onChange={(e) => set("date", e.target.value)} /></Field>
            <Field label="Payment mode"><input className={input} value={inv.paymentMode} onChange={(e) => set("paymentMode", e.target.value)} /></Field>
            <Field label="Transaction ref. no."><input className={input} value={inv.transactionRef} onChange={(e) => set("transactionRef", e.target.value)} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inv.reverseCharge} onChange={(e) => set("reverseCharge", e.target.checked)} /> Reverse charge applicable</label>
        </section>

        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="font-semibold">Services</h2>
          {inv.items.map((it, idx) => (
            <div key={it.id} className="space-y-2 rounded-lg bg-muted/50 p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Item {idx + 1}</span>
                {inv.items.length > 1 && <button className="text-xs text-destructive" onClick={() => set("items", inv.items.filter((x) => x.id !== it.id))}>Remove</button>}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Service">
                  <select className={input} value={it.service} onChange={(e) => setItem(it.id, { service: e.target.value })}>
                    {SERVICES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Amount (₹, before tax)"><input className={input} type="number" min="0" step="0.01" value={it.amount || ""} onChange={(e) => setItem(it.id, { amount: Number(e.target.value) })} /></Field>
                <Field label="Description" className="sm:col-span-2"><input className={input} placeholder="e.g. Instagram campaign – March" value={it.description} onChange={(e) => setItem(it.id, { description: e.target.value })} /></Field>
                <Field label="SAC code"><input className={input} value={it.sac} onChange={(e) => setItem(it.id, { sac: e.target.value })} /></Field>
              </div>
            </div>
          ))}
          <button className="h-10 w-full rounded-md border border-dashed text-sm" onClick={() => set("items", [...inv.items, newItem()])}>+ Add service</button>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Discount (₹)"><input className={input} type="number" min="0" step="0.01" value={inv.discount || ""} onChange={(e) => set("discount", Number(e.target.value))} /></Field>
            <Field label="GST rate (%)"><input className={input} type="number" min="0" step="0.01" value={inv.taxRate} onChange={(e) => set("taxRate", Number(e.target.value))} /></Field>
          </div>
          <p className="text-xs text-muted-foreground">Same state as your business ({company.state}) → CGST + SGST. Other states → IGST.</p>
        </section>

        <button onClick={submit} className="h-11 w-full rounded-md bg-primary text-sm font-medium text-primary-foreground">Save invoice</button>
      </div>

      <div className="min-w-0">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Live preview</p>
        <div className="rounded-xl border xl:sticky xl:top-20"><InvoiceDoc inv={inv} company={company} /></div>
      </div>
    </div>
  );
}
