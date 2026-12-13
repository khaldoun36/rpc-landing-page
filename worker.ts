// The site is static files. This Worker only sends the other hostnames to the canonical one, then hands over to the files.

const CANONICAL_HOST = "roastedpositivity.club";
const OTHER_HOSTS = new Set([
  "www.roastedpositivity.club",
  "roastedpositivityclub.com",
  "www.roastedpositivityclub.com",
]);

/** A redirect to the same path and query on the canonical host, or nothing for a hostname that isn't listed
 *  (so localhost, workers.dev and preview URLs are served as they are). */
export function canonicalRedirect(request: Request): Response | undefined {
  const url = new URL(request.url);
  if (!OTHER_HOSTS.has(url.hostname)) return;
  url.protocol = "https:";
  url.hostname = CANONICAL_HOST;
  url.port = "";
  // A 301 lets clients turn a POST into a GET and drop its body; a 308 doesn't.
  const isRead = request.method === "GET" || request.method === "HEAD";
  return Response.redirect(url.href, isRead ? 301 : 308);
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  fetch(request: Request, env: Env) {
    return canonicalRedirect(request) ?? env.ASSETS.fetch(request);
  },
};
