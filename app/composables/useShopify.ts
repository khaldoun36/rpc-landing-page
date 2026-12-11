export class ShopifyError extends Error {
  override name = "ShopifyError";
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

/** Storefront API client: `shopify(query, variables)` POSTs GraphQL and throws a ShopifyError on GraphQL errors. */
export function useShopify() {
  const { storeDomain, storefrontToken, apiVersion } =
    useRuntimeConfig().public.shopify;

  return async function shopify<T>(
    query: string,
    variables?: Record<string, unknown>,
  ): Promise<T> {
    const res = await $fetch<GraphQLResponse<T>>(
      `https://${storeDomain}/api/${apiVersion}/graphql.json`,
      {
        method: "POST",
        headers: { "X-Shopify-Storefront-Access-Token": storefrontToken },
        body: { query, variables },
      },
    );
    if (res.errors?.length || !res.data)
      throw new ShopifyError(
        res.errors?.map((e) => e.message).join("; ") ?? "Empty response",
      );
    return res.data;
  };
}

/** Mutations report problems as userErrors instead of GraphQL errors; throw them so callers can't miss them. */
export function assertNoUserErrors(userErrors: { message: string }[]) {
  if (userErrors.length)
    throw new ShopifyError(userErrors.map((e) => e.message).join("; "));
}
