const aed = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  trailingZeroDisplay: "stripIfInteger",
});

/** Formats a price in fils (1/100 AED): "AED 150" for whole amounts, "AED 75.50" otherwise. */
export function formatPrice(fils: number) {
  return aed.format(fils / 100);
}
