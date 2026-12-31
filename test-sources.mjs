import assert from "node:assert/strict";
import {panels} from "./worker/sources.ts";
const env={GOOGLE_CLIENT_ID:"client",GOOGLE_CLIENT_SECRET:"fake",GOOGLE_REFRESH_TOKEN:"fixture",TEAM_FOLDER:"team",
 TEAM_CALENDAR:"team@example.invalid",TEAM_LABEL:"Label_32",GA4_PROPERTY:"42",GTM_CONTAINER_PATH:"accounts/42/containers/9",
 SEARCH_PROPERTY:"sc-domain:example.invalid",BREVO_API_KEY:"fixture-key"};
let requests=0;
global.fetch=async(url,init)=>{
 requests++;
 assert.equal(init.redirect,"manual");
 const u=new URL(url);
 const reply=Response.json;
 if(u.hostname==="oauth2.googleapis.com")return reply({access_token:"temporary"});
 if(u.hostname==="api.brevo.com"){
  assert.equal(init.headers["api-key"],"fixture-key");
  assert.equal(init.headers.Authorization,undefined);
  return reply({campaigns:[{name:"Launch",statistics:{globalStats:{uniqueClicks:4,delivered:99}}}]});
 }
 assert.equal(init.headers.Authorization,"Bearer temporary");
 if(u.pathname.includes("/drive/")){
  assert.equal(u.searchParams.get("q"),"'team' in parents and trashed=false");
  return reply({files:[{name:"Guide",id:"id",modifiedTime:"2026-12-31T12:00:00Z",description:"private"}]});
 }
 if(u.pathname.includes("/calendar/"))return reply({items:[{visibility:"private",summary:"private",start:{}},{summary:"Meeting",start:{date:"2027-01-02"}}]});
 if(u.hostname==="gmail.googleapis.com")return reply({messagesUnread:5,messagesTotal:42,name:"private"});
 if(u.hostname==="analyticsdata.googleapis.com")return reply({rows:[{metricValues:["1","2","3"].map(value=>({value}))}]});
 if(u.hostname==="tagmanager.googleapis.com")return reply({containerVersionId:"7",tag:[{html:"private"}]});
 if(u.pathname.includes("webmasters"))return reply({rows:[{clicks:1,impressions:20,ctr:0.05}]});
 throw Error();
};
const data=[...await panels(env,false),...await panels(env,true)];
assert.equal(requests,9);
assert.equal(data.length,7);
assert.ok(data.every(x=>x.state==="ready"));
assert.doesNotMatch(JSON.stringify(data),/private|temporary|fixture/);
assert.deepEqual(data.map(x=>x.lines[0].value),["2026-12-31","2027-01-02","5","1","1","7","4 / 99"]);
global.fetch=async()=>new Response("private",{status:403});
assert.ok((await panels(env,true)).every(x=>x.state==="error"&&!x.lines.length));
assert.ok((await panels({},false)).every(x=>x.state==="off"));
console.log("Source mapping, filtering, isolation and error checks passed");
const shortcuts=await panels({TEAM_FOLDER:"sampleFolderId",TEAM_NOTION_PAGE:"a".repeat(32)},false);
assert.equal(shortcuts[0].state,"off");
assert.equal(shortcuts[0].link,"https://drive.google.com/drive/folders/sampleFolderId");
assert.equal(shortcuts[0].notionPage,"https://www.notion.so/"+"a".repeat(32));
const bad=await panels({TEAM_FOLDER:"../test",TEAM_NOTION_PAGE:"javascript:test"},false);
assert.ok(!bad[0].link&&!bad[0].notionPage);
const configured=await panels({...env,GOOGLE_REFRESH_TOKEN:undefined,BREVO_API_KEY:undefined},true);
assert.deepEqual(configured.map(x=>x.state),["authorization","authorization","authorization","off"]);
assert.deepEqual(configured.map(x=>new URL(x.link).hostname),["analytics.google.com","search.google.com","tagmanager.google.com","app.brevo.com"]);
const {generateKeyPair,exportPKCS8,jwtVerify}=await import("jose");
const {privateKey,publicKey}=await generateKeyPair("RS256",{extractable:true});
const client_email="test@fixture.iam.gserviceaccount.com";
const GOOGLE_REPORTING_JSON=JSON.stringify({client_email,type:"service_account",private_key:await exportPKCS8(privateKey),token_uri:"https://invalid.example"});
let verified=false;
global.fetch=async(url,init)=>{
 if(url==="https://oauth2.googleapis.com/token"){
  const {payload}=await jwtVerify(init.body.get("assertion"),publicKey,{issuer:client_email,audience:url,algorithms:["RS256"]});
  assert.equal(payload.scope.split(" ").length,3);
  assert.ok(payload.scope.split(" ").every(s=>s.endsWith(".readonly")));
  verified=true;
  return Response.json({access_token:"fixture"});
 }
 return Response.json({rows:[]});
};
const signed=await panels({GOOGLE_REPORTING_JSON,GA4_PROPERTY:"42"},true);
assert.ok(verified&&signed[0].state==="ready");
assert.ok(!JSON.stringify(signed).includes("PRIVATE KEY"));
console.log("Read-only reporting identity checks passed");
global.fetch=async()=>new Response("private",{status:401});
const failure=(await panels({BREVO_API_KEY:"fixture"},true))[3];
assert.equal(failure.issue,"HTTP 401");
assert.doesNotMatch(JSON.stringify(failure),/private|fixture/);
global.fetch=async()=>Response.json({campaigns:[]});
assert.equal((await panels({BREVO_API_KEY:"fixture"},true))[3].state,"ready");
global.fetch=async()=>new Response(null,{status:204});
assert.deepEqual((await panels({BREVO_API_KEY:"fixture"},true))[3].lines,[]);
global.fetch=async(url,init)=>{
 assert.equal(init.redirect,"manual");
 return Response.redirect("https://untrusted.invalid",302);
};
assert.equal((await panels({BREVO_API_KEY:"fixture"},true))[3].issue,"HTTP 302");
