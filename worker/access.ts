import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export interface AccessConfig {
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  BETA_EMAILS?: string;
}

let cache: { issuer: string; keys: JWTVerifyGetKey } | undefined;

function remoteKeys(issuer: string) {
  if (cache?.issuer !== issuer) {
    cache = {
      issuer,
      keys: createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs")),
    };
  }
  return cache.keys;
}

// A signed Access application token and an exact email match are both required.
// Never trust a forwarding header or an email supplied in the request body.
export async function betaUser(
  request: Request,
  env: AccessConfig,
  keysFor: (issuer: string) => JWTVerifyGetKey = remoteKeys,
): Promise<string | null> {
  const team = env.ACCESS_TEAM?.trim();
  const audience = env.ACCESS_AUD?.trim();
  const allowed = new Set(
    (env.BETA_EMAILS || "")
      .split(/[,\n]/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => /^[^\s@*]+@[^\s@*]+\.[^\s@*]+$/.test(s)),
  );
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (
    !team ||
    !/^[a-z0-9-]{1,63}$/.test(team) ||
    !audience ||
    !allowed.size ||
    !token
  )
    return null;

  const issuer = "https://" + team + ".cloudflareaccess.com";
  try {
    const { payload } = await jwtVerify(token, keysFor(issuer), {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub", "email"],
    });
    const email =
      typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    return allowed.has(email) ? email : null;
  } catch {
    return null;
  }
}
