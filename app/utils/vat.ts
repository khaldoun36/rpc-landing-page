/** UAE VAT rate in percent. Every price on the site already includes it. */
export const VAT_RATE = 5;

/**
 * Splits a VAT-inclusive amount in fils (1/100 AED) into its net and VAT parts.
 * VAT is extracted (gross × 5/105), never added on top; `net + vat` always equals `grossFils`.
 */
export function splitVat(grossFils: number) {
  const vat = Math.round((grossFils * VAT_RATE) / (100 + VAT_RATE));
  return { net: grossFils - vat, vat };
}
