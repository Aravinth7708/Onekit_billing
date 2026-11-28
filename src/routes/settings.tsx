import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useCompany } from "@/lib/store";
import type { Company } from "@/lib/invoice";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Business details — OneKit Billing" },
      { name: "description", content: "Business details printed on every OneKit invoice." },
      { property: "og:title", content: "Business details — OneKit Billing" },
      { property: "og:description", content: "Business details printed on every OneKit invoice." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Settings,
});

const FIELDS: [keyof Company, string][] = [
  ["brandName", "Brand / Unit name"], ["name", "Business name"], ["address", "Address"], ["state", "State (e.g. Tamil Nadu - 33)"],
  ["pan", "PAN"], ["gstin", "GSTIN"], ["cin", "CIN"], ["email", "Email"], ["phone", "Phone"],
  ["signatory", "Signatory title"], ["invoicePrefix", "Invoice number prefix"],
];

function Settings() {
  const { company, ready, save } = useCompany();
  const [form, setForm] = useState(company);
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (ready) setForm(company); }, [ready, company]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Business details</h1>
        <p className="text-sm text-muted-foreground">Printed at the top and bottom of every invoice.</p>
      </div>
      <div className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
        {FIELDS.map(([k, label]) => (
          <label key={k} className={`block space-y-1 ${k === "address" || k === "name" ? "sm:col-span-2" : ""}`}>
            <span className="text-xs font-medium text-muted-foreground">{label}</span>
            <input className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form[k]} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setSaved(false); }} />
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button onClick={() => { save(form); setSaved(true); }} className="h-10 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground">Save details</button>
        {saved && <span className="text-sm text-muted-foreground">Saved</span>}
      </div>
    </div>
  );
}
