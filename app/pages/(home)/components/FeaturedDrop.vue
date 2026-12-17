<script setup lang="ts">
const HANDLE = "drop-001";
const ROAST_STEPS = 7; // custom.roast_level runs 1–7

interface ProductResponse {
  product: {
    title: string;
    description: string;
    seo: { title: string | null; description: string | null };
    images: {
      nodes: {
        url: string;
        altText: string | null;
        width: number;
        height: number;
      }[];
    };
    variants: {
      nodes: {
        id: string;
        price: { amount: string };
        availableForSale: boolean;
        selectedOptions: { name: string; value: string }[];
      }[];
    };
    metafields: ({ key: string; value: string } | null)[];
  } | null;
}

// false: the product is the local one (shared/utils/product.ts) and the button goes to /checkout.
const fromShopify: boolean = import.meta.env.USE_SHOPIFY;
const shopify = useShopify();
const cart = useCartStore();

// Browser-only (server: false), so a static build never bakes in a stale price or stock level.
// Not run at all (immediate: false) while Shopify is off.
// Asked as a buyer in the UAE (@inContext), which is how every cart is created: Shopify then counts only the stock
// at locations that deliver there. Without it, it counts every location and offers what the cart will refuse.
const { data, status } = useLazyAsyncData(
  `shopify-product-${HANDLE}`,
  () =>
    shopify<ProductResponse>(
      `query Product($handle: String!) @inContext(country: AE) {
        product(handle: $handle) {
          title
          description
          seo { title description }
          images(first: 2) { nodes { url altText width height } }
          variants(first: 1) {
            nodes { id price { amount } availableForSale selectedOptions { name value } }
          }
          metafields(identifiers: [
            { namespace: "custom", key: "tasting_notes" }
            { namespace: "custom", key: "roast_level" }
            { namespace: "custom", key: "roast_label" }
          ]) { key value }
        }
      }`,
      { handle: HANDLE },
    ),
  { server: false, immediate: fromShopify },
);

const product = computed(() => {
  if (!fromShopify) return { ...localProduct, variantId: "" };
  const p = data.value?.product;
  const variant = p?.variants.nodes[0];
  if (!p || !variant) return null;
  const meta = (key: string) => p.metafields.find((m) => m?.key === key)?.value;
  const [box, bag] = p.images.nodes;
  let tastingNotes: string[] = [];
  try {
    tastingNotes = JSON.parse(meta("tasting_notes") ?? "[]"); // list.* metafields are a JSON string array
  } catch {}
  return {
    title: p.title,
    subtitle: variantSubtitle(variant.selectedOptions),
    variantId: variant.id,
    price: toFils(variant.price.amount),
    availableForSale: variant.availableForSale,
    tastingNotes,
    roastLevel: Number(meta("roast_level")) || null,
    roastLabel: meta("roast_label") ?? "",
    // Box first, bag second; a missing one keeps its placeholder.
    boxImage: box && { ...box, srcset: shopifySrcset(box.url) },
    bagImage: bag && { ...bag, srcset: shopifySrcset(bag.url) },
  };
});

// The page's title and description are the product's, wherever it comes from.
const seoSource = computed(() =>
  fromShopify ? data.value?.product : localProduct,
);
useSeoMeta({
  title: () => seoSource.value?.seo.title || seoSource.value?.title,
  description: () =>
    seoSource.value?.seo.description || seoSource.value?.description,
});

// Direct sales: stock is counted by the Worker, so the answer arrives after the page has loaded.
const inStock = fromShopify ? undefined : useInStock();
/** true: can be bought. false: out of stock. undefined: not known yet (the product or the stock is still loading). */
const canBuy = computed(() => {
  if (!fromShopify) return inStock?.value;
  const p = product.value;
  return p && "availableForSale" in p ? p.availableForSale : undefined;
});

function addToCart() {
  const p = product.value;
  if (!p || !canBuy.value) return;
  cart.addItem({
    variantId: p.variantId,
    name: p.title,
    subtitle: p.subtitle,
    price: p.price,
  });
  cart.isOpen = true;
}
</script>

<template>
  <!-- Spans the breakout track so border-y stops at the container edges (meeting the vertical breakout lines from xl);
       the subgrid inherits the page's named lines so the content still sits in the content column. -->
  <!-- aria-label, not aria-labelledby: the title only exists once the product has loaded. -->
  <section
    aria-label="Featured drop"
    class="breakout grid grid-cols-subgrid border-y text-primary"
  >
    <!-- Editorial split: box photo (2fr) | product card (1fr) from lg; stacked below.
         Padding lives in the columns so the card's border-l meets the section's top and bottom borders. -->
    <div class="col-[content-container] grid lg:grid-cols-[2fr_1fr]">
      <div class="pt-8 lg:pr-8 lg:pb-8">
        <!-- First product image (the box); the placeholder stays until one is uploaded in Shopify. -->
        <img
          v-if="product?.boxImage"
          :src="product.boxImage.url"
          :srcset="product.boxImage.srcset"
          sizes="(min-width: 64rem) min(55vw, 780px), 100vw"
          :alt="product.boxImage.altText ?? `${product.title} coffee box`"
          :width="product.boxImage.width"
          :height="product.boxImage.height"
          class="aspect-[4/3] w-full border object-cover lg:aspect-auto lg:h-full"
        />
        <div
          v-else
          role="img"
          aria-label="Coffee box"
          class="grid aspect-[4/3] place-items-center border bg-primary/5 lg:aspect-auto lg:h-full"
        >
          <span aria-hidden="true" class="text-sm uppercase">
            Coffee Box Image Placeholder
          </span>
        </div>
      </div>

      <article class="flex flex-col gap-6 py-8 lg:border-l lg:pl-8">
        <!-- Second product image (the bag), same fallback. Shown whole on a tinted, bordered tile; the tint shows through a transparent image. -->
        <img
          v-if="product?.bagImage"
          :src="product.bagImage.url"
          :srcset="product.bagImage.srcset"
          sizes="(min-width: 64rem) min(27vw, 372px), 100vw"
          :alt="product.bagImage.altText ?? `${product.title} coffee bag`"
          :width="product.bagImage.width"
          :height="product.bagImage.height"
          class="aspect-[4/3] w-full border bg-primary/5 object-contain lg:aspect-[4/5]"
        />
        <div
          v-else
          role="img"
          aria-label="Coffee bag"
          class="grid aspect-[4/3] place-items-center border bg-primary/5 lg:aspect-[4/5]"
        >
          <span aria-hidden="true" class="text-sm uppercase">
            Coffee Bag Image Placeholder
          </span>
        </div>

        <p
          v-if="status === 'error' || (status === 'success' && !product)"
          role="alert"
          class="border-t pt-6 text-md"
        >
          We couldn't load this drop. Please refresh the page.
        </p>

        <!-- Loading: bars the size of the title and price, so the card doesn't jump when the product arrives. -->
        <div
          v-else-if="!product"
          aria-busy="true"
          class="flex animate-pulse items-start justify-between gap-4 border-t pt-6 motion-reduce:animate-none"
        >
          <span class="sr-only">Loading…</span>
          <div class="flex flex-col gap-2">
            <span class="block h-8 w-40 bg-primary/10" />
            <span class="block h-4 w-28 bg-primary/10" />
          </div>
          <span class="block h-6 w-16 bg-primary/10" />
        </div>

        <template v-else>
          <header class="flex items-start justify-between gap-4 border-t pt-6">
            <div>
              <h2 class="text-display-xs font-medium">
                {{ product.title }}
              </h2>
              <p class="text-xs tracking-wider uppercase">
                {{ product.subtitle }}
              </p>
            </div>
            <p class="font-heading text-lg whitespace-nowrap tabular-nums">
              {{ formatPrice(product.price) }}
            </p>
          </header>

          <dl
            v-if="product.tastingNotes.length || product.roastLevel"
            class="flex flex-col gap-4 border-t pt-6"
          >
            <div v-if="product.tastingNotes.length">
              <dt class="text-xs tracking-wider uppercase">Tasting notes</dt>
              <dd class="text-md">{{ product.tastingNotes.join(", ") }}</dd>
            </div>
            <div v-if="product.roastLevel">
              <dt class="text-xs tracking-wider uppercase">Roast</dt>
              <dd>
                <p class="text-md">{{ product.roastLabel }}</p>
                <div
                  role="img"
                  :aria-label="`Roast level ${product.roastLevel} of ${ROAST_STEPS}, from light to dark`"
                  class="mt-2 flex gap-1"
                >
                  <span
                    v-for="step in ROAST_STEPS"
                    :key="step"
                    class="h-2 flex-1"
                    :class="
                      step === product.roastLevel
                        ? 'bg-accent-001'
                        : step < product.roastLevel
                          ? 'bg-primary'
                          : 'bg-primary/15'
                    "
                  />
                </div>
                <div
                  aria-hidden="true"
                  class="mt-1 flex justify-between text-xs uppercase"
                >
                  <span>Light</span>
                  <span>Dark</span>
                </div>
              </dd>
            </div>
          </dl>
        </template>

        <!-- With Shopify the button fills the cart; without it, it is a link to the checkout page.
             Until stock is known it is disabled but keeps its buying label, so only a real "no" says "Out of Stock". -->
        <UButton
          variant="cta"
          class="mt-auto disabled:pointer-events-none disabled:opacity-50"
          :to="!fromShopify && canBuy ? '/checkout' : undefined"
          :disabled="!canBuy"
          @click="fromShopify && addToCart()"
        >
          {{
            canBuy === false
              ? "Out of Stock"
              : fromShopify
                ? "Add to Cart"
                : "Buy Now"
          }}
        </UButton>
      </article>
    </div>
  </section>
</template>
