import {drivePayload,fingerprint,restored,notionSnapshot} from "./feed.ts";
import { timeEntry } from "../lib/performance.ts";
import {panels,type Sources} from "./sources.ts";
import { notionTasks } from "./notion.ts";
import { valid } from "../lib/atlas.ts";
import { validate } from "../lib/work.ts";
import { z } from "zod";

type Limit = {limit(a:{key:string}):Promise<{success:boolean}>};
export type Config = Sources & {
  NOTION_TOKEN?:string; NOTION_TEAM_SOURCE?:string;
  SUPABASE_URL:string; SUPABASE_PUBLISHABLE_KEY:string;
  OWNER_EMAIL:string; MEMBER_ONE_EMAIL:string; MEMBER_TWO_EMAIL:string;
  ATLAS_GATE:string; LOGIN:Limit; API:Limit;
};
type Factor = {id:string;status:string;factor_type:string};
type Account = {email:string;email_confirmed_at?:string;factors?:Factor[]};
type Session = {access_token:string;expires_in:number;user?:Account};
type Row = {payload:Record<string,unknown>;id:string;kind:string;created:number;updated:number;revision:number};
const unpack = ({payload,...meta}:Row)=>({...payload,...meta});
const json = (x:unknown,status=200)=>Response.json(x,{status});
const fail = (status:number)=>json({error:status},status);
const cookie = "__Host-atlas";
const names = ["Zakaria","Said","Aymen"];
function session(token:string,ttl:number,body:unknown) {
  const r=json(body);
  r.headers.set("Set-Cookie",cookie+"="+token+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+ttl);
  return r;
}
async function read(req:Request) {
  const reader=req.body?.getReader();
  if(!reader) throw fail(400);
  let size=0;
  const chunks:Uint8Array[]=[];
  for(;;){
    const {value,done}=await reader.read();
    if(done) break;
    size+=value.length;
    if(size>32768){void reader.cancel();throw fail(413)}
    chunks.push(value);
  }
  const bytes=new Uint8Array(size);
  let pos=0;
  for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length}
  return z.record(z.unknown()).parse(JSON.parse(new TextDecoder().decode(bytes)));
}

export async function gateway(req:Request,env:Config,render:()=>Promise<Response>) {
  const {pathname:path,origin}=new URL(req.url);
  const auth=path.startsWith("/auth/");
  const api=path.startsWith("/api/");
  const method=req.method;
  const denied=()=>api||auth?fail(401):Response.redirect(origin+"/login",303);
  const token=req.headers.get("cookie")?.split(/; */).find(x=>x.startsWith(cookie+"="))?.slice(cookie.length+1);
  const intake=path==="/api/drive-sync"&&method==="POST"&&!token&&!req.headers.has("origin")&&
    /^application\/json(?:;.*)?$/i.test(req.headers.get("content-type")??"")&&!!env.TEAM_FOLDER;
  if(!auth&&!token&&!intake) return denied();
  if(auth && method!=="POST") return fail(405);
  if(!intake&&method!=="GET" && (req.headers.get("origin")!==origin || req.headers.get("x-atlas-write")!=="1" ||
    req.headers.get("content-type")!=="application/json" || (!auth&&!api))) return fail(403);
  const roster=[env.OWNER_EMAIL,env.MEMBER_ONE_EMAIL,env.MEMBER_TWO_EMAIL];
  if(!env.ATLAS_GATE?.match(/^[0-9a-f]{64}$/)||!env.SUPABASE_URL?.match(/^https:\/\/[a-z0-9-]+\.supabase\.co$/) ||
    !env.SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_") ||
    roster.some(x=>!x||x!==x.trim().toLowerCase())||new Set(roster).size!==3) return fail(503);
  const limiter=auth?env.LOGIN:env.API;
  if(!limiter || !(await limiter.limit({key:req.headers.get("CF-Connecting-IP")||"local"})).success) return fail(429);
  const b=method==="GET"?{}:await read(req);
  async function call<T>(endpoint:string,verb="GET",body?:unknown,jwt=token):Promise<T>{
    const headers=new Headers({"apikey":env.SUPABASE_PUBLISHABLE_KEY,"Content-Type":"application/json"});
    if(jwt) headers.set("Authorization","Bearer "+jwt);
    if(endpoint.startsWith("/rest/")) {headers.set("Prefer","return=representation");headers.set("x-atlas-gate",env.ATLAS_GATE)}
    const r=await fetch(env.SUPABASE_URL+endpoint,{method:verb,headers,body:JSON.stringify(body),redirect:"manual",signal:AbortSignal.timeout(9000)});
    if(!r.ok){
      if(r.status===409) throw json({duplicate:(await r.json() as {code:string}).code==="23505"},409);
      throw fail(r.status===429?429:r.status>=500?503:r.status===403?403:r.status===401?401:400);
    }
    const raw=await r.text();
    return (raw?JSON.parse(raw):null) as T;
  }
  if(intake){
    const key=req.headers.get("x-atlas-sync");
    if(!key||!/^([0-9a-f-]{36}){2}$/i.test(key))return fail(403);
    const {files}=drivePayload.parse(b);
    const ok=await call("/rest/v1/rpc/atlas_publish_drive","POST",{folder_id:env.TEAM_FOLDER,proof:await fingerprint(key),files});
    return ok===true?json({ok:true}):fail(403);
  }
  const account=(jwt:string)=>call<Account>("/auth/v1/user","GET",undefined,jwt);
  const slot=(u:Account)=>u.email_confirmed_at?roster.indexOf(u.email.toLowerCase())+1:0;
  const factor=(u:Account)=>u.factors?.find(f=>f.status==="verified"&&f.factor_type==="totp");
  const current=(jwt:string)=>call<number|null>("/rest/v1/rpc/atlas_slot","POST",{},jwt);
  async function issue(s:Session, expectedEmail?:string){
    if(!s?.access_token || !s.expires_in) return fail(401);
    const u=await account(s.access_token);
    if(!slot(u) || (expectedEmail && u.email.toLowerCase()!==expectedEmail))return fail(403);
    const allowed=await current(s.access_token);
    if(allowed!==slot(u)&&!factor(u))return fail(403);
    return session(s.access_token,Math.min(3600,s.expires_in),{mfa:allowed!==slot(u)});
  }
  if(path==="/auth/logout"){
    if(token) await call("/auth/v1/logout?scope=local","POST",{}).catch(()=>null);
    return session("",0,{ok:true});
  }
  if(path==="/auth/recover"||path==="/auth/login"){
    const email=z.string().trim().email().parse(b.email).toLowerCase();
    if(path==="/auth/recover"){
      if(roster.includes(email)) await call("/auth/v1/recover","POST",{email},"").catch(()=>null);
      return json({ok:true});
    }
    if(!roster.includes(email))return fail(401);
    return issue(await call<Session>("/auth/v1/token?grant_type=password","POST",
      {email,password:z.string().min(1).max(256).parse(b.password)},""));
  }
  if(path==="/auth/verify"){
    const type=z.enum(["invite","recovery"]).parse(b.type);
    const expected=z.string().trim().email().parse(b.email).toLowerCase();
    if(!roster.includes(expected))return fail(403);
    // Supabase default confirmation URLs return a bearer token in a fragment.
    // Validate it through Auth and PostgREST before issuing the host-only cookie.
    if(b.access_token!==undefined){
      const access_token=z.string().max(3800).regex(/^[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+$/).parse(b.access_token);
      return issue({access_token,expires_in:3600},expected);
    }
    const token_hash=z.string().min(20).max(256).parse(b.hash);
    return issue(await call<Session>("/auth/v1/verify","POST",{type,token_hash},""),expected);
  }
  if(!token)return denied();
  let user:Account;
  try{user=await account(token)}catch(e){if(e instanceof Response && [400,401,403].includes(e.status))return denied();throw e}
  const me=slot(user);
  if(!me)return fail(403);
  if(path==="/auth/challenge"){
    const id=z.string().uuid().parse(factor(user)?.id??b.id);
    const code=z.string().regex(/^\d{6}$/).parse(b.code);
    const url="/auth/v1/factors/"+id;
    const challenge=await call<{id:string}>(url+"/challenge","POST",{});
    return issue(await call<Session>(url+"/verify","POST",{challenge_id:challenge.id,code}));
  }
  if(await current(token)!==me)return fail(403);
  if(path==="/auth/enroll"){
    if(factor(user))return fail(409);
    const data=await call<{id:string;totp:{secret:string}}>("/auth/v1/factors","POST",{factor_type:"totp",issuer:"PontLook Atlas"});
    return json({id:data.id,secret:data.totp.secret});
  }
  if(path==="/auth/password"){
    await call("/auth/v1/user","PUT",{password:z.string().min(12).max(128).parse(b.password)});
    return json({ok:true});
  }
  if(auth)return fail(404);
  if(!api)return render();
  if(path==="/api/time"){
    const url="/rest/v1/atlas_time";
    if(method==="GET"){
      const all:unknown[]=[];
      for(;;){
        const rows=await call<unknown[]>(url+"?archived=eq.false&order=started.desc,id.asc&limit=500&offset="+all.length);
        all.push(...rows);
        if(rows.length<500)break;
      }
      return json(all);
    }
    if(method==="POST"){
      const rows=await call<unknown[]>(url,"POST",timeEntry.parse(b));
      return rows.length?json(rows[0],201):fail(409);
    }
    if(method==="PATCH"){
      const id=z.string().uuid().parse(b.id);
      const rows=await call<unknown[]>(url+"?id=eq."+id+"&slot=eq."+me+"&archived=eq.false","PATCH",{archived:true});
      return rows.length?json({ok:true}):fail(404);
    }
    return fail(405);
  }
  const feed=async(source:string,scope:string)=>restored(await call("/rest/v1/atlas_feed?select=synced,entries,automatic&source=eq."+source+"&scope=eq."+encodeURIComponent(scope)));
  if(method==="GET" && (path==="/api/sources"||path==="/api/marketing")){
    const list=await panels(env,path==="/api/marketing");
    if(path==="/api/sources"&&list[0].state==="off"&&env.TEAM_FOLDER){
      try{
        const row=await feed("drive",env.TEAM_FOLDER);
        if(row){
          const {files}=drivePayload.parse({files:row.entries});
          list[0].synced=row.synced;
          list[0].state=row.automatic&&Date.now()-Date.parse(row.synced)<1200000?"ready":"snapshot";
          list[0].lines=files.map(f=>({label:f.name,href:"https://drive.google.com/open?id="+f.id,value:f.modifiedTime.slice(0,10)}));
        }
      }catch{list[0].state="error"}
    }
    return json(list);
  }
  if(path==="/api/workspace" && method==="GET"){
    const data=await notionTasks(env);
    if(data.state==="off"&&env.TEAM_NOTION_PAGE?.match(/^[a-f0-9]{32}$/i)){
      const row=await feed("notion",env.TEAM_NOTION_PAGE);
      if(row)return json({state:"snapshot",synced:row.synced,tasks:notionSnapshot(row.entries,env.TEAM_NOTION_PAGE)});
    }
    return json(data);
  }
  if(path==="/api/online"&&method==="POST")return json(await call("/rest/v1/rpc/atlas_online","POST",{}));
  if(path==="/api/audit"&&method==="GET")return me===1?json(await call("/rest/v1/atlas_audit?order=id.desc&limit=50")):fail(403);
  if(!["/api/work","/api/requests"].includes(path))return fail(404);
  const work=path==="/api/work";
  const url="/rest/v1/atlas_"+(work?"work":"requests");
  if(method==="GET"){
    const all:Row[]=[];
    for(;;){
      const rows=await call<Row[]>(url+"?order="+(work?"updated":"created")+".desc,id.asc&limit=500&offset="+all.length);
      all.push(...rows);
      if(rows.length<500)break;
    }
    return json(work?{items:all.map(unpack),name:names[me-1],owner:me===1,mfa:!!factor(user)}:all);
  }
  if(method==="DELETE"&&!work){
    if(me!==1)return fail(403);
    const id=z.string().uuid().parse(b.id);
    const removed=await call<Row[]>(url+"?id=eq."+id,"DELETE");
    return removed.length?json({ok:true}):fail(404);
  }
  if(method!=="POST")return fail(405);
  if(!work){
    if(!valid(b))return fail(400);
    const {team,country,city,topic,language,format,month,seats}=b;
    const rows=await call<Row[]>(url,"POST",{team:team.trim(),country,city:city.trim(),topic,language,format,month,seats});
    return json(rows[0],201);
  }
  const payload=validate.parse(b);
  const edit=b.id!==undefined;
  const query=edit?"?id=eq."+z.string().uuid().parse(b.id)+"&revision=eq."+z.number().int().positive().parse(b.revision)+"&kind=eq."+payload.kind:"";
  const rows=await call<Row[]>(url+query,edit?"PATCH":"POST",edit?{payload}:{kind:payload.kind,payload});
  return rows.length?json(unpack(rows[0])):fail(409);
}

export async function handle(req:Request,env:Config,render:()=>Promise<Response>){
  const r=await gateway(req,env,render).catch(e=>e instanceof Response?e:fail(e instanceof z.ZodError||e instanceof SyntaxError?400:503));
  const out=new Response(r.body,r);
  out.headers.set("Cache-Control","private, no-store");
  out.headers.set("X-Frame-Options","DENY");
  out.headers.set("X-Content-Type-Options","nosniff");
  out.headers.set("Referrer-Policy","no-referrer");
  out.headers.set("X-Robots-Tag","noindex, nofollow");
  out.headers.set("Content-Security-Policy","frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'");
  return out;
}
