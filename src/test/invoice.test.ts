import { describe, expect, it } from "vitest";
import { amountInWords, calcTotals } from "@/lib/invoice";

const item = (amount: number) => ({ id: "1", service: "SEO", description: "", sac: "", amount });

describe("invoice maths", () => {
  it("splits GST into CGST + SGST within the same state", () => {
    const t = calcTotals({ items: [item(1000)], discount: 0, taxRate: 18, placeOfSupply: "Tamil Nadu - 33" }, "Tamil Nadu - 33");
    expect(t.cgst).toBe(90);
    expect(t.sgst).toBe(90);
    expect(t.igst).toBe(0);
    expect(t.total).toBe(1180);
  });
  it("charges IGST for another state, after discount", () => {
    const t = calcTotals({ items: [item(1000)], discount: 100, taxRate: 18, placeOfSupply: "Karnataka - 29" }, "Tamil Nadu - 33");
    expect(t.igst).toBe(162);
    expect(t.total).toBe(1062);
  });
  it("writes amounts in Indian words", () => {
    expect(amountInWords(1)).toBe("One Rupees only");
    expect(amountInWords(125000.5)).toBe("One Lakh Twenty Five Thousand Rupees and Fifty Paise only");
  });
});
