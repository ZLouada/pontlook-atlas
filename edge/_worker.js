// Pages terminates TLS for an externally delegated CNAME. Bind ATLAS to
// pontlook-atlas in the production environment only. Never proxy arbitrary hosts.
export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    const canonical = "datlas.runs-on.dev";
    const preview = "pontlook-atlas-edge.pages.dev";
    if(url.protocol!=="https:" || ![canonical,preview].includes(url.host))
      return new Response("Unknown host",{status:421});
    if(!env.ATLAS)return new Response("Atlas unavailable",{status:503});
    const headers=new Headers(request.headers);
    for(const name of ["forwarded","x-forwarded-host","x-forwarded-proto","authorization","x-atlas-gate","x-atlas-member"]) headers.delete(name);
    const session=(headers.get("cookie")||"").split(/; */).find(x=>x.startsWith("__Host-atlas="));
    headers.delete("cookie");
    if(session)headers.set("cookie",session);
    const response=await env.ATLAS.fetch(new Request(request,{headers,redirect:"manual"}));
    const out=new Response(response.body,response);
    out.headers.set("X-Content-Type-Options","nosniff");
    out.headers.set("X-Frame-Options","DENY");
    out.headers.set("Referrer-Policy","no-referrer");
    out.headers.set("Cache-Control","private, no-store");
    return out;
  }
};
