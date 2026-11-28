import { amountInWords, calcTotals, fmtDate, inr, type Company, type Invoice } from "@/lib/invoice";

export function InvoiceDoc({ inv, company }: { inv: Invoice; company: Company }) {
  const t = calcTotals(inv, company.state);
  const customer = [inv.customerName, inv.customerEmail, inv.customerPhone].filter(Boolean).join("/ ");
  const rows: [string, string][] = [
    ["Customer Details", customer || "—"],
    ["Customer GSTIN", inv.customerGstin || "N/A"],
    ["Customer Address", inv.customerAddress || inv.placeOfSupply || "—"],
    ["Place of Supply", inv.placeOfSupply || "—"],
    ...(inv.orderId ? [["Order ID", inv.orderId] as [string, string]] : []),
    ["Invoice Number", inv.number],
    ["Invoice Date", fmtDate(inv.date)],
    ["Reverse Charge Applicability", inv.reverseCharge ? "Yes" : "No"],
    ["Payment Mode", inv.paymentMode || "—"],
    ...(inv.transactionRef ? [["Transaction Ref. No.", inv.transactionRef] as [string, string]] : []),
  ];
  const b = "border-x border-foreground";
  const taxRows: [string, number][] = t.inter
    ? [[`IGST @${t.rate.toFixed(2)}%`, t.igst]]
    : [[`CGST @${(t.rate / 2).toFixed(2)}%`, t.cgst], [`SGST @${(t.rate / 2).toFixed(2)}%`, t.sgst]];
  const unitCompany = company.name === company.name.toUpperCase()
    ? company.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : company.name;
  return (
    <div className="invoice-doc mx-auto flex w-full max-w-[820px] flex-col bg-card p-4 font-[Arial,Helvetica,sans-serif] text-[12px] leading-snug text-card-foreground sm:min-h-[1080px] sm:px-8 sm:pt-8 sm:pb-4 sm:text-[13px] print:min-h-[273mm] print:max-w-none print:p-0">
      {company.brandName ? (
        <>
          <h1 className="text-[24px] font-bold leading-tight sm:text-[28px]">{company.brandName}</h1>
          <p className="mt-0.5 text-[13px] font-bold sm:text-[14px]">(A Unit of {unitCompany})</p>
        </>
      ) : (
        <h1 className="text-[15px] font-bold sm:text-[17px]">{company.name}</h1>
      )}
      <p>Address: {company.address}</p>
      {company.pan && <p>PAN: {company.pan}</p>}
      {company.gstin && <p>GSTIN: {company.gstin}</p>}

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse border border-foreground">
          <thead>
            <tr><th colSpan={2} className="border-b border-foreground bg-muted py-1 text-center text-[15px] font-bold">TAX INVOICE</th></tr>
          </thead>
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}>
                <td className="w-1/2 border-r border-foreground px-1 py-0.5">{k}</td>
                <td className="break-all px-1 py-0.5">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse border border-foreground">
          <thead>
            <tr>
              <th className="w-[70px] border border-foreground px-1 py-1 text-center font-bold">S No.</th>
              <th className="border border-foreground px-1 py-1 text-left font-bold">Description of Services</th>
              <th className="w-[190px] border border-foreground px-1 py-1 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((it, i) => (
              <tr key={it.id}>
                <td className="border border-foreground px-1 py-1 text-center align-top">{i + 1}</td>
                <td className="border border-foreground px-1 py-1 align-top">
                  <div>{it.service}{it.description && ` - ${it.description}`}</div>
                  {it.sac && <div className="mt-2">SAC: {it.sac}</div>}
                </td>
                <td className="border border-foreground px-1 py-1 text-right align-top">{inr(Number(it.amount) || 0)}</td>
              </tr>
            ))}
            <tr>
              <td className="border border-foreground px-1 py-1" />
              <td className="border border-foreground px-1 py-1">Less: Discount</td>
              <td className="border border-foreground px-1 py-1 text-right">{t.discount ? inr(t.discount) : "-"}</td>
            </tr>
            <tr>
              <td className="border border-foreground px-1 py-1" />
              <td className="border border-foreground px-1 py-1">{taxRows.map(([l]) => <div key={l} className="py-1">{l}</div>)}</td>
              <td className="border border-foreground px-1 py-1 text-right">{taxRows.map(([l, v]) => <div key={l} className="py-1">{inr(v)}</div>)}</td>
            </tr>
            <tr className="font-bold">
              <td colSpan={2} className="border border-foreground px-1 py-1">Total Amount</td>
              <td className="border border-foreground px-1 py-1 text-right">{inr(t.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="mt-6"><span className="font-bold">Amount in Words:</span> {amountInWords(t.total)}</p>

      <div className="mt-8 flex justify-end sm:mt-10 print:mt-10">
        <div className="text-right">
          <p className="text-[12px] font-bold sm:text-[13px] print:text-[13px]">For {company.name}</p>
          <img
            src="/invoice-signature.png"
            alt={`Signed by ${company.signatory} for ${company.name}`}
            className="ml-auto mt-1 h-auto w-[160px] max-w-full object-contain mix-blend-multiply sm:w-[175px] print:w-[175px]"
          />
          <p className="mt-1 text-[12px] font-bold sm:text-[13px] print:text-[13px]">Authorised Signatory</p>
        </div>
      </div>

      {company.cin && (
        <div className="mt-auto pt-12">
          <div className="border-y border-foreground py-3 text-center font-bold">CIN: {company.cin}</div>
        </div>
      )}
    </div>
  );
}
