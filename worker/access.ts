// Checks the token Cloudflare Access adds to every request it lets through (the Cf-Access-Jwt-Assertion header).
// Access in front is the main lock; this is the second one, so a request that reaches the Worker some other way,
// or with a made-up header, still gets nothing. `ctx.access` would do this for us, but Cloudflare doesn't pass it
// to Workers that serve static assets, so the token is verified here with jose, as Cloudflare's docs do.
import { createRemoteJWKSet, jwtVerify } from "jose";

export interface AccessConfig {
  /** "<team>.cloudflareaccess.com", from Zero Trust > Settings. */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Access application's AUD tag. */
  ACCESS_AUD?: string;
}

// One key set per isolate: jose caches Access's public keys and refetches them when they rotate.
let keySet:
  { url: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;

/** Who is signed in (their email, or "service token"), or null if the request has no valid Access token for this
 *  application. Null too when the two settings are missing, so the page stays shut until Access is set up. */
export async function accessIdentity(request: Request, env: AccessConfig) {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return null;
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
  const url = `${issuer}/cdn-cgi/access/certs`;
  if (keySet?.url !== url)
    keySet = { url, keys: createRemoteJWKSet(new URL(url)) };
  try {
    // Signature, expiry and not-before are always checked; issuer and audience pin the token to this team and app.
    const { payload } = await jwtVerify(token, keySet.keys, {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ["RS256"],
    });
    return typeof payload.email === "string" ? payload.email : "service token";
  } catch {
    return null;
  }
}
