/** The product on sale while Shopify is off (USE_SHOPIFY is not "true"). The homepage, the checkout page and the
 *  order message all read it from here. Prices are in fils (1/100 AED), like everywhere else on the site. */
export const localProduct = {
  title: "Drop 001",
  subtitle: "House Blend · 250g",
  // Must equal the fixed amount of the Ziina link below: the link, not this number, is what charges the customer.
  price: 8900,
  paymentUrl: "https://pay.ziina.com/roastedpositivi/fNgbGICf1?source=app",
  tastingNotes: ["Creamy", "Cacao Nibs", "Chocolate Finish"],
  roastLevel: 5, // 1 (light) to 7 (dark)
  roastLabel: "Medium-Dark Roast",
  description:
    "Our first drop. A smooth House Blend that tastes like cocoa and finishes like chocolate, roasted medium-dark and sent as whole beans so it stays fresh until you grind it. You don't need to know anything about coffee to enjoy this one. Just grind, brew, share, and leave the rest to us. 250g bag of whole beans. Limited run, so once it's gone, it's gone.",
  seo: {
    title:
      "Drop 001 House Blend Whole Bean Coffee, 250g | Roasted Positivity Club",
    description:
      "Our first limited drop: smooth medium-dark House Blend whole bean coffee with cocoa and chocolate notes. 250g, delivered across the UAE.",
  },
  // Web-sized copies of public/images/coffee_box.jpeg and coffee_bag.png, made with `cwebp -q 80 -resize <width> 0`.
  // A new photo needs new copies; `url` is the fallback for a browser that ignores `srcset`.
  boxImage: {
    url: "/images/products/coffee-box-1600.webp",
    srcset:
      "/images/products/coffee-box-800.webp 800w, /images/products/coffee-box-1200.webp 1200w, /images/products/coffee-box-1600.webp 1600w",
    altText: null as string | null,
    width: 1600,
    height: 1600,
  },
  bagImage: {
    url: "/images/products/coffee-bag-1200.webp",
    srcset:
      "/images/products/coffee-bag-400.webp 400w, /images/products/coffee-bag-800.webp 800w, /images/products/coffee-bag-1200.webp 1200w",
    altText: null as string | null,
    width: 1200,
    height: 1600,
  },
};

/** How many bags can be ordered. The Worker takes `quantity` orders placed from `since` (UTC) onwards and then
 *  refuses the rest; the pages ask it (GET /api/stock) and switch to "Out of Stock" by themselves.
 *  To restock: set `quantity` to the number of bags you have and `since` to the current time, then redeploy.
 *  0 closes the shop. An order takes a bag as soon as it is placed, paid or not; deleting its row gives it back.
 *  Its own export, not part of localProduct, so that the pages' JavaScript doesn't carry the number. */
export const productStock = { quantity: 10, since: "2026-12-17T08:44:45.858Z" };
