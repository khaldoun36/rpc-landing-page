/** Shopify money amount ("99.0") to integer fils (9900), the unit every price on the site uses. */
export function toFils(amount: string) {
  return Math.round(Number(amount) * 100);
}

/** "House Blend · 250g" from a variant's Blend and Size options. */
export function variantSubtitle(options: { name: string; value: string }[]) {
  return ["Blend", "Size"]
    .map((name) => options.find((o) => o.name === name)?.value)
    .filter(Boolean)
    .join(" · ");
}
