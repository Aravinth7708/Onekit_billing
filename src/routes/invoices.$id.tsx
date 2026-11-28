import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { InvoiceDoc } from "@/components/InvoiceDoc";
import { amountInWords, calcTotals, fmtDate, inr } from "@/lib/invoice";
import { useCompany, useInvoices } from "@/lib/store";

export const Route = createFileRoute("/invoices/$id")({
  head: () => ({
    meta: [
      { title: "Invoice — OneKit Billing" },
      { name: "description", content: "View and print a OneKit tax invoice." },
      { property: "og:title", content: "Invoice — OneKit Billing" },
      { property: "og:description", content: "View and print a OneKit tax invoice." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InvoiceView,
});

function concatBytes(...parts: Uint8Array[]) {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}

function InvoiceView() {
  const { id } = Route.useParams();
  const { invoices, ready, remove } = useInvoices();
  const { company } = useCompany();
  const navigate = useNavigate();
  const [downloading, setDownloading] = useState(false);
  const inv = invoices.find((i) => i.id === id);
  if (!ready) return null;
  if (!inv) return <p className="py-10 text-center text-muted-foreground">Invoice not found. <Link to="/invoices" className="underline">Back to invoices</Link></p>;
  const downloadInvoice = async (format: "jpg" | "pdf") => {
    const invoice = document.querySelector<HTMLElement>(".invoice-doc");
    if (!invoice || downloading) return;
    setDownloading(true);
    try {
      await document.fonts.ready;
      const width = 794, padding = 38, content = width - padding * 2, scale = 2;
      const signatureResponse = await fetch("/invoice-signature.png", { cache: "force-cache" });
      if (!signatureResponse.ok) throw new Error("Could not load the invoice signature.");
      const signatureData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the signature."));
        reader.onerror = () => reject(new Error("Could not read the signature."));
        void signatureResponse.blob().then((blob) => reader.readAsDataURL(blob), reject);
      });
      const signature = new Image();
      signature.src = signatureData;
      await new Promise<void>((resolve, reject) => {
        signature.onload = () => resolve();
        signature.onerror = () => reject(new Error("Could not render the signature."));
      });
      const totals = calcTotals(inv, company.state);
      const chunks: string[] = [];
      let y = padding;
      const xml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
      const txt = (value: string, x: number, baseline: number, anchor = "start", bold = false, size = 13) => chunks.push(`<text x="${x}" y="${baseline}" text-anchor="${anchor}" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="#171717">${xml(value)}</text>`);
      const rule = (x1: number, y1: number, x2: number, y2: number) => chunks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#171717" stroke-width="1"/>`);
      const rect = (x: number, ry: number, w: number, h: number, fill = "none", stroke = "none") => chunks.push(`<rect x="${x}" y="${ry}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${stroke === "none" ? 0 : 1}"/>`);
      const wrap = (value: string, max: number) => {
        const out: string[] = [];
        let row = "";
        for (const word of value.split(/\s+/)) {
          if (word.length > max) {
            if (row) { out.push(row); row = ""; }
            for (let i = 0; i < word.length; i += max) out.push(word.slice(i, i + max));
          } else if (row && `${row} ${word}`.length > max) {
            out.push(row);
            row = word;
          } else {
            row = row ? `${row} ${word}` : word;
          }
        }
        if (row) out.push(row);
        return out;
      };

      // Company header
      const unitCompany = company.name === company.name.toUpperCase()
        ? company.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
        : company.name;
      if (company.brandName) {
        txt(company.brandName, padding, y + 26, "start", true, 28); y += 33;
        txt(`(A Unit of ${unitCompany})`, padding, y + 14, "start", true, 14); y += 21;
      } else {
        txt(company.name, padding, y + 17, "start", true, 17); y += 22;
      }
      for (const detail of [`Address: ${company.address}`, ...(company.pan ? [`PAN: ${company.pan}`] : []), ...(company.gstin ? [`GSTIN: ${company.gstin}`] : [])]) {
        for (const row of wrap(detail, 100)) { txt(row, padding, y + 14); y += 18; }
      }

      // Details table (TAX INVOICE)
      y += 18;
      const detailTop = y;
      const detailHeaderH = 28;
      rect(padding, detailTop, content, detailHeaderH, "#f1f5f9");
      txt("TAX INVOICE", width / 2, detailTop + 19, "middle", true, 15);
      y += detailHeaderH;
      rule(padding, y, width - padding, y);
      const middle = padding + content / 2;
      const details: [string, string][] = [
        ["Customer Details", [inv.customerName, inv.customerEmail, inv.customerPhone].filter(Boolean).join("/ ") || "—"],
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
      y += 4;
      for (const [label, value] of details) {
        const rows = wrap(value, 50);
        const h = Math.max(20, rows.length * 16 + 4);
        txt(label, padding + 6, y + 14);
        rows.forEach((row, i) => txt(row, middle + 6, y + 14 + i * 16));
        y += h;
      }
      y += 4;
      const detailBottom = y;
      rect(padding, detailTop, content, detailBottom - detailTop, "none", "#171717");
      rule(middle, detailTop + detailHeaderH, middle, detailBottom);

      // Items table
      y += 18;
      const itemsTop = y;
      const c1 = padding + 70, amountCol = width - padding - 190, amountX = width - padding - 6;
      txt("S No.", padding + 35, y + 17, "middle", true);
      txt("Description of Services", c1 + 6, y + 17, "start", true);
      txt("Amount", amountX, y + 17, "end", true);
      y += 26;
      rule(padding, y, width - padding, y);

      for (const [i, item] of inv.items.entries()) {
        const rows = wrap(`${item.service}${item.description ? ` - ${item.description}` : ""}`, 58);
        const sacGap = item.sac ? 8 : 0;
        const totalLines = rows.length + (item.sac ? 1 : 0);
        const rowH = Math.max(28, 6 + totalLines * 17 + sacGap + 6);
        txt(String(i + 1), padding + 35, y + 18, "middle");
        rows.forEach((row, j) => txt(row, c1 + 6, y + 18 + j * 17));
        if (item.sac) txt(`SAC: ${item.sac}`, c1 + 6, y + 18 + rows.length * 17 + sacGap);
        txt(inr(Number(item.amount) || 0), amountX, y + 18, "end");
        y += rowH;
        rule(padding, y, width - padding, y);
      }

      // Less: Discount
      txt("Less: Discount", c1 + 6, y + 17);
      txt(totals.discount ? inr(totals.discount) : "-", amountX, y + 17, "end");
      y += 26;
      rule(padding, y, width - padding, y);

      // Taxes
      const taxes: [string, number][] = totals.inter
        ? [[`IGST @${totals.rate.toFixed(2)}%`, totals.igst]]
        : [[`CGST @${(totals.rate / 2).toFixed(2)}%`, totals.cgst], [`SGST @${(totals.rate / 2).toFixed(2)}%`, totals.sgst]];
      const taxRowH = 6 + taxes.length * 22 + 6;
      taxes.forEach(([label, val], idx) => {
        const ty = y + 20 + idx * 22;
        txt(label, c1 + 6, ty);
        txt(inr(val), amountX, ty, "end");
      });
      y += taxRowH;
      const totalRowTop = y;
      rule(padding, y, width - padding, y);

      // Total Amount (colSpan=2)
      txt("Total Amount", padding + 6, y + 17, "start", true);
      txt(inr(totals.total), amountX, y + 17, "end", true);
      y += 26;
      const itemsBottom = y;
      rect(padding, itemsTop, content, itemsBottom - itemsTop, "none", "#171717");
      rule(c1, itemsTop, c1, totalRowTop);
      rule(amountCol, itemsTop, amountCol, itemsBottom);

      // Amount in Words
      y += 24;
      const wordsLabel = "Amount in Words: ";
      const wordsRows = wrap(`${wordsLabel}${amountInWords(totals.total)}`, 95);
      wordsRows.forEach((row, idx) => {
        if (idx === 0 && row.startsWith(wordsLabel)) {
          const rest = row.slice(wordsLabel.length);
          chunks.push(`<text x="${padding}" y="${y + 13}" text-anchor="start" font-family="Arial,Helvetica,sans-serif" font-size="13" fill="#171717"><tspan font-weight="700">${xml(wordsLabel)}</tspan><tspan font-weight="400">${xml(rest)}</tspan></text>`);
        } else {
          txt(row, padding, y + 13, "start", false);
        }
        y += 18;
      });

      // Signature block (compact, right-aligned)
      y += 40;
      const sigX = width - padding;
      txt(`For ${company.name}`, sigX, y + 13, "end", true, 13);
      y += 18;
      chunks.push(`<image x="${sigX - 175}" y="${y}" width="175" height="85" preserveAspectRatio="xMaxYMid meet" href="${signatureData}"/>`);
      y += 88;
      txt("Authorised Signatory", sigX, y + 13, "end", true, 13);
      y += 16;

      // CIN footer (pinned to bottom edge of A4 page for PDF)
      const a4Width = 595.28, a4Height = 841.89;
      const cinBlockH = 38;
      const bottomPad = format === "pdf" ? 14 : padding;
      const contentBottom = y + (company.cin ? 44 + cinBlockH : 0) + bottomPad;
      const height = format === "pdf" ? Math.max(contentBottom, Math.round((width * a4Height) / a4Width)) : contentBottom;
      if (company.cin) {
        const cinTop = height - bottomPad - cinBlockH;
        rule(padding, cinTop, width - padding, cinTop);
        txt(`CIN: ${company.cin}`, width / 2, cinTop + 23, "middle", true);
        rule(padding, cinTop + cinBlockH, width - padding, cinTop + cinBlockH);
      }

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="white"/>${chunks.join("")}</svg>`;
      const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image export is unavailable in this browser.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      const image = new Image();
      image.src = svgUrl;
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("Could not render the invoice image.")); });
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(svgUrl);
      const jpg = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not create the invoice image.")),"image/jpeg",0.95));
      let file = jpg;
      if (format === "pdf") {
        const jpegBytes = new Uint8Array(await jpg.arrayBuffer());
        const encoder = new TextEncoder();
        const pageWidth = a4Width, pageHeight = a4Height, inset = 12;
        const fit = Math.min((pageWidth - inset * 2) / canvas.width, (pageHeight - inset * 2) / canvas.height);
        const drawWidth = canvas.width * fit, drawHeight = canvas.height * fit;
        const drawX = (pageWidth - drawWidth) / 2;
        const drawY = pageHeight - inset - drawHeight;
        const commands = encoder.encode(`q ${drawWidth.toFixed(2)} 0 0 ${drawHeight.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm /Invoice Do Q`);
        const objects: Uint8Array[] = [];
        objects.push(encoder.encode("<< /Type /Catalog /Pages 2 0 R >>"));
        objects.push(encoder.encode("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
        objects.push(encoder.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Invoice 4 0 R >> >> /Contents 5 0 R >>`));
        objects.push(concatBytes(encoder.encode(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`), jpegBytes, encoder.encode("\nendstream")));
        objects.push(concatBytes(encoder.encode(`<< /Length ${commands.length} >>\nstream\n`), commands, encoder.encode("\nendstream")));
        const header = encoder.encode("%PDF-1.4\n%âãÏÓ\n");
        const chunks: Uint8Array[] = [header];
        const offsets = [0];
        let byteLength = header.length;
        objects.forEach((object, index) => {
          offsets.push(byteLength);
          const chunk = concatBytes(encoder.encode(`${index + 1} 0 obj\n`), object, encoder.encode("\nendobj\n"));
          chunks.push(chunk);
          byteLength += chunk.length;
        });
        const xrefOffset = byteLength;
        const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10,"0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
        chunks.push(encoder.encode(xref));
        file = new Blob(chunks, { type: "application/pdf" });
      }
      const jpgUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = jpgUrl;
      link.download = `${inv.number || "invoice"}.${format}`;
      link.click();
      URL.revokeObjectURL(jpgUrl);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not download the invoice as JPG.");
    } finally {
      setDownloading(false);
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Link to="/invoices" className="inline-flex h-10 items-center rounded-md border px-4 text-sm">← Back</Link>
        <div className="flex-1" />
        <Link to="/invoices/new" search={{ edit: inv.id }} className="inline-flex h-10 items-center rounded-md border px-4 text-sm">Edit</Link>
        <button onClick={() => { if (confirm("Delete this invoice?")) { remove(inv.id); navigate({ to: "/invoices" }); } }} className="inline-flex h-10 items-center rounded-md border px-4 text-sm text-destructive">Delete</button>
        <button onClick={() => downloadInvoice("pdf")} disabled={downloading} className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">{downloading ? "Preparing…" : "Download PDF"}</button>
        <button onClick={() => downloadInvoice("jpg")} disabled={downloading} className="inline-flex h-10 items-center rounded-md border px-4 text-sm disabled:opacity-50">{downloading ? "Preparing…" : "Download JPG"}</button>
      </div>
      <div className="rounded-xl border print:border-0"><InvoiceDoc inv={inv} company={company} /></div>
    </div>
  );
}
