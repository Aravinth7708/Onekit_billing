export type LineItem = { id: string; service: string; description: string; sac: string; amount: number };

export type Invoice = {
  id: string;
  number: string;
  orderId?: string;
  date: string; // YYYY-MM-DD
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerGstin: string;
  customerAddress: string;
  placeOfSupply: string;
  paymentMode: string;
  transactionRef: string;
  reverseCharge: boolean;
  discount: number;
  taxRate: number; // total GST %, e.g. 18
  items: LineItem[];
};

export type Company = {
  brandName: string;
  name: string;
  address: string;
  state: string;
  pan: string;
  gstin: string;
  cin: string;
  email: string;
  phone: string;
  signatory: string;
  invoicePrefix: string;
};

export const SERVICES = [
  "Digital Marketing",
  "Social Media Management",
  "Web Development",
  "Web Design",
  "SEO",
  "Branding & Design",
  "Content Creation",
  "Hosting & Maintenance",
  "Other",
];

export const DEFAULT_COMPANY: Company = {
  brandName: "Onekit Inc",
  name: "VELRONA TECHNOLOGIES PRIVATE LIMITED",
  address: "1st Floor 22B Kambar Street, Kamatchipuram, Ondipudur, Coimbatore, Tamil Nadu, 641016.",
  state: "Tamil Nadu - 33",
  pan: "AALCV3663L",
  gstin: "33AALCV3663L1ZV",
  cin: "U73100TZ2025PTC035834",
  email: "",
  phone: "",
  signatory: "Director",
  invoicePrefix: "VT/INV/",
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function isInterState(companyState: string, placeOfSupply: string) {
  const norm = (s: string) => s.trim().toLowerCase();
  return norm(placeOfSupply) !== "" && norm(companyState) !== norm(placeOfSupply);
}

export function calcTotals(inv: Pick<Invoice, "items" | "discount" | "taxRate" | "placeOfSupply">, companyState: string) {
  const subtotal = round2(inv.items.reduce((s, i) => s + (Number(i.amount) || 0), 0));
  const discount = round2(Math.min(Math.max(Number(inv.discount) || 0, 0), subtotal));
  const taxable = round2(subtotal - discount);
  const inter = isInterState(companyState, inv.placeOfSupply);
  const rate = Number(inv.taxRate) || 0;
  const igst = inter ? round2((taxable * rate) / 100) : 0;
  const cgst = inter ? 0 : round2((taxable * rate) / 200);
  const sgst = cgst;
  const total = round2(taxable + igst + cgst + sgst);
  return { subtotal, discount, taxable, inter, igst, cgst, sgst, total, rate };
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  return `${TENS[Math.floor(n / 10)] ?? ""}${n % 10 ? " " + (ONES[n % 10] ?? "") : ""}`;
}
function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h] ?? ""} Hundred` : "", r ? twoDigits(r) : ""].filter(Boolean).join(" ");
}

/** Indian numbering: crore, lakh, thousand. */
export function numberToWords(n: number): string {
  n = Math.floor(n);
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${numberToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(" ");
}

export function amountInWords(amount: number): string {
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  let s = `${numberToWords(rupees)} Rupees`;
  if (paise) s += ` and ${numberToWords(paise)} Paise`;
  return `${s} only`;
}

export const inr = (n: number) =>
  n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtDate = (d: string) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
