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

/** A `srcset` for a Shopify CDN image, so each screen downloads a size that fits it.
 *  The CDN resizes to the `width` parameter and picks AVIF or WebP itself. */
export function shopifySrcset(url: string) {
  return [400, 600, 800, 1000, 1200, 1600]
    .map((width) => {
      const sized = new URL(url);
      sized.searchParams.set("width", String(width));
      return `${sized.href} ${width}w`;
    })
    .join(", ");
}
