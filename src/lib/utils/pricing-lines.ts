import type { PricingResult } from "@/lib/pricing";
import { formatRupiah } from "@/lib/utils/format";

/** Rincian harga dari mesin harga, dalam bentuk baris untuk email rincian pendaftaran. */
export function pricingToLines(pricing: PricingResult): { label: string; value: string }[] {
  const lines = [
    { label: "Harga per anak", value: formatRupiah(pricing.unitPrice) },
    {
      label: "Jumlah anak",
      value:
        pricing.freeChildrenCount > 0
          ? `${pricing.childrenCount} anak (${pricing.freeChildrenCount} gratis, di bawah 3 tahun)`
          : `${pricing.childrenCount} anak`,
    },
    { label: "Subtotal", value: formatRupiah(pricing.subtotal) },
  ];
  for (const discount of pricing.discounts) {
    lines.push({ label: discount.label, value: `- ${formatRupiah(discount.amount)}` });
  }
  if (pricing.voucher) {
    lines.push({ label: pricing.voucher.label, value: `- ${formatRupiah(pricing.voucher.amount)}` });
  }
  if (pricing.extraCompanions > 0) {
    lines.push({
      label: `Pendamping tambahan (${pricing.extraCompanions} × ${formatRupiah(pricing.extraCompanionPrice)})`,
      value: formatRupiah(pricing.extraCompanionTotal),
    });
  }
  return lines;
}
