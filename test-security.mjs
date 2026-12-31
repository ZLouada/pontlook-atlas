import assert from "node:assert/strict";
import { handle } from "./worker/gateway.ts";
const limit={limit:async()=>({success:true})};
const config={
  SUPABASE_URL:"https://fixture.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture",
  ATLAS_GATE:"a".repeat(64),LOGIN:limit,API:limit,
  OWNER_EMAIL:"owner@example.invalid",MEMBER_ONE_EMAIL:"one@example.invalid",MEMBER_TWO_EMAIL:"two@example.invalid"
};
const origin="https://atlas.invalid";
let user={email:config.MEMBER_ONE_EMAIL,email_confirmed_at:"date"};
let slot=2, sent;
global.fetch=async (url,init)=>{
 const p=new URL(url).pathname;
 assert.equal(new URL(url).origin,config.SUPABASE_URL);
 if(p.startsWith("/rest/"))assert.equal(init.headers.get("x-atlas-gate"),config.ATLAS_GATE);
 if(p==="/auth/v1/user" && init.headers.get("Authorization")==="Bearer bad.test.token")return Response.json({}, {status:401});
 if(p==="/auth/v1/user")return Response.json(user);
 if(p==="/auth/v1/token")return Response.json({access_token:"test",expires_in:7200});
 if(p.endsWith("/atlas_slot"))return Response.json(slot);
 if(p.endsWith("/atlas_online"))return Response.json([2]);
 if(p.endsWith("/atlas_audit"))return Response.json([]);
 if(p.endsWith("/atlas_time")){
   const query=new URL(url).searchParams;
   if(init.method==="PATCH"){
     assert.equal(query.get("slot"),"eq.2");
     assert.deepEqual(JSON.parse(init.body),{archived:true});
   }
   if(init.method==="POST")assert.equal(JSON.parse(init.body).slot,undefined);
   return Response.json(init.method==="GET"?[]:[{id:"example"}]);
 }
 if(p.endsWith("/atlas_work")){
   if(init.method==="PATCH")return Response.json([]);
   sent=JSON.parse(init.body||"{}");
   if(sent.payload?.title==="duplicate")return Response.json({code:"23505"},{status:409});
   return Response.json(init.method==="GET"?[]:[{...sent,id:"example"}]);
 }
 throw Error("unexpected endpoint");
};
let count=0;
async function check(status,path,body,headers={},env=config,method=body?"POST":"GET"){
 const req=new Request(origin+path,{method,headers:{origin,"content-type":"application/json","x-atlas-write":"1",cookie:"__Host-atlas=test",...headers},body:JSON.stringify(body)});
 const r=await handle(req,env,async()=>new Response("workspace"));
 assert.equal(r.status,status,path);
 assert.equal(r.headers.get("Cache-Control"),"private, no-store");
 count++;
 return r;
}
await check(303,"/",undefined,{cookie:""});
await check(401,"/api/workspace",undefined,{cookie:""});
for(const path of ["/api/sources","/api/marketing"]){
 await check(401,path,undefined,{cookie:""});
 assert.ok((await (await check(200,path)).json()).every(x=>x.state==="off"));
}
assert.deepEqual(await (await check(200,"/api/workspace")).json(),{state:"off",tasks:[]});
await check(401,"/api/work",undefined,{cookie:"","x-atlas-member":"owner"});
await check(503,"/api/work",undefined,{},{});
await check(429,"/auth/login",{},{},{...config,LOGIN:{limit:async()=>({success:false})}});
await check(403,"/api/work",{},{origin:"https://other.invalid"});
await check(413,"/api/work",{notes:"x".repeat(33000)});
await check(401,"/auth/login",{email:"other@example.invalid"});
await check(400,"/auth/verify",{type:"signup",hash:"a".repeat(64)});
const invite={email:user.email,type:"invite",access_token:"example.test.token"};
await check(401,"/auth/verify",{...invite,access_token:"bad.test.token"});
await check(403,"/auth/verify",{...invite,email:config.OWNER_EMAIL});
await check(400,"/auth/verify",{...invite,type:"signup"});
await check(400,"/auth/verify",{...invite,access_token:"invalid"});
await check(200,"/auth/verify",invite);
await check(200,"/auth/verify",{...invite,type:"recovery"});
await check(400,"/auth/password",{password:"short"});
const login=await check(200,"/auth/login",{email:user.email,password:"fixture"});
assert.match(login.headers.get("set-cookie"),/Secure; HttpOnly; SameSite=Lax; Max-Age=3600/);
assert.equal((await login.text()).includes("test"),false);
await check(200,"/");
await check(403,"/api/audit");
await check(403,"/api/requests",{},{},config,"DELETE");
await check(400,"/api/work",{kind:"bad"});
await check(400,"/api/requests",{});
const lead={kind:"lead",title:"Test",stage:"new",owner:"",due:"",notes:"",archived:false,contact:"",phone:"",email:"",action:"",source:"",country:"",notice:null};
await check(200,"/api/work",{...lead,history:["fake"],actor:"owner"});
assert.deepEqual(sent.payload,lead);
await check(409,"/api/work",{...lead,id:crypto.randomUUID(),revision:1});
await check(409,"/api/work",{...lead,title:"duplicate"});
assert.deepEqual(await (await check(200,"/api/online",{})).json(),[2]);
const log={category:"travel",label:"Client visit",started:"2025-12-01T01:00:00.000Z",ended:"2025-12-01T03:00:00.000Z"};
await check(401,"/api/time",undefined,{cookie:""});
await check(200,"/api/time");
await check(201,"/api/time",log);
await check(403,"/api/time",log,{origin:"https://other.invalid"});
await check(400,"/api/time",{...log,slot:1});
await check(400,"/api/time",{...log,ended:log.started});
await check(400,"/api/time",{...log,ended:"2025-12-03T02:00:00.000Z"});
await check(200,"/api/time",{id:crypto.randomUUID(),slot:1},{},config,"PATCH");
await check(405,"/api/time",{},{},config,"DELETE");
await check(400,"/api/work",{...lead,probability:"101"});
await check(400,"/api/work",{...lead,directCost:"-2"});
slot=null;
await check(403,"/api/time");
await check(403,"/api/work");
user.factors=[{factor_type:"totp",status:"verified",id:crypto.randomUUID()}];
assert.equal((await (await check(200,"/auth/login",{email:user.email,password:"fixture"})).json()).mfa,true);
slot=1;
await check(403,"/api/work");
user={email:config.OWNER_EMAIL};
await check(403,"/api/audit");
user.email_confirmed_at="date";
await check(200,"/api/audit");
console.log(count,"mock gateway checks passed");
const push=(key,files=[])=>handle(new Request(origin+"/api/drive-sync",{method:"POST",headers:{"x-atlas-sync":key,"content-type":"application/json"},body:JSON.stringify({files})}),{...config,TEAM_FOLDER:"testFolder" },async()=>new Response("unexpected"));
const key=crypto.randomUUID()+crypto.randomUUID();
global.fetch=async (url,init)=>{
 assert.ok(url.endsWith("/rpc/atlas_publish_drive"));
 assert.equal(init.headers.get("Authorization"),null);
 assert.equal(init.headers.get("x-atlas-gate"),config.ATLAS_GATE);
 assert.ok(!init.body.includes(key));
 const b=JSON.parse(init.body);
 assert.equal(b.folder_id,"testFolder");
 return Response.json(true);
};
assert.equal((await push("")).status,403);
assert.equal((await push(key,[{url:"untrusted"}])).status,400);
assert.equal((await push(key)).status,200);
console.log("Scoped Drive push checks passed");
