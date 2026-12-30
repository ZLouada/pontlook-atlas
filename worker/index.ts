import handler from "vinext/server/fetch-handler";
import { betaUser, type AccessConfig } from "./access";

export default {
  async fetch(
    request: Request,
    env: AccessConfig & { DB: D1Database },
    ctx: ExecutionContext,
  ) {
    const email = import.meta.env.DEV
      ? "preview@example.invalid"
      : await betaUser(request, env);
    if (!email) {
      return new Response(
        "PontLook Atlas is in private beta. Sign in with an invited email.",
        {
          status: 403,
          headers: {
            "Cache-Control": "private, no-store",
            "Content-Type": "text/plain; charset=utf-8",
          },
        },
      );
    }
    const forwarded = new Request(request);
    forwarded.headers.delete("cf-access-jwt-assertion");
    forwarded.headers.set("x-atlas-member", encodeURIComponent(email));
    const response = await handler.fetch(forwarded, env, ctx);
    const output = new Response(response.body, response);
    output.headers.set("Cache-Control", "private, no-store");
    output.headers.set("X-Frame-Options", "DENY");
    output.headers.set("X-Robots-Tag", "noindex, nofollow");
    return output;
  },
};
