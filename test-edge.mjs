import assert from "node:assert/strict";
import edge from "./edge/_worker.js";
const req=host=>new Request("https://"+host+"/api/work",{method:"POST",headers:{origin:"https://external.invalid",cookie:"legacy=ignore; __Host-atlas=example","x-forwarded-host":"other.invalid","x-atlas-gate":"ignore"}});
const env={ATLAS:{fetch(r){
 assert.equal(r.headers.get("cookie"),"__Host-atlas=example");
 assert.equal(r.headers.get("origin"),"https://external.invalid");
 assert.equal(r.headers.get("x-forwarded-host"),null);
 assert.equal(r.headers.get("x-atlas-gate"),null);
 assert.equal(r.redirect,"manual");
 return new Response("",{status:403});
}}};
for(const host of ["datlas.runs-on.dev","pontlook-atlas-edge.pages.dev"]){
 assert.equal((await edge.fetch(req(host),{})).status,503);
 assert.equal((await edge.fetch(req(host),env)).status,403);
}
assert.equal((await edge.fetch(req("other.invalid"),env)).status,421);
console.log("Edge checks passed");
