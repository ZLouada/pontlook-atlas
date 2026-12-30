import assert from "node:assert/strict";
import { SignJWT, generateKeyPair } from "jose";
import { betaUser } from "./worker/access.ts";
const env = {
  ACCESS_TEAM: "atlas-test",
  ACCESS_AUD: "atlas-app",
  BETA_EMAILS: " member@example.invalid, second@example.invalid ",
};
const { privateKey, publicKey } = await generateKeyPair("RS256");
const sign = (email, audience = env.ACCESS_AUD, expiry = "5m") =>
  new SignJWT({ email })
    .setProtectedHeader({ alg: "RS256" })
    .setSubject("test-member")
    .setIssuer("https://atlas-test.cloudflareaccess.com")
    .setAudience(audience)
    .setExpirationTime(expiry)
    .sign(privateKey);
function check(token, config = env) {
  const headers = { "x-atlas-member": "member@example.invalid" };
  if (token) headers["Cf-Access-Jwt-Assertion"] = token;
  return betaUser(
    new Request("https://example.invalid/api/work", { headers }),
    config,
    () => async () => publicKey,
  );
}
const token = await sign("Member@example.invalid");
assert.equal(await check(token), "member@example.invalid");
assert.equal(
  await check(await sign("second@example.invalid")),
  "second@example.invalid",
);
assert.equal(await check(), null);
assert.equal(await check(token, { ...env, BETA_EMAILS: "" }), null);
assert.equal(
  await check(token, { ...env, BETA_EMAILS: "*@example.invalid" }),
  null,
);
assert.equal(await check(token, { ...env, ACCESS_TEAM: "another-team" }), null);
assert.equal(await check(await sign("stranger@example.invalid")), null);
assert.equal(
  await check(await sign("member@example.invalid", "other-app")),
  null,
);
assert.equal(
  await check(await sign("member@example.invalid", env.ACCESS_AUD, 1)),
  null,
);
assert.equal(await check("invalid"), null);
console.log("10 beta access checks passed");
