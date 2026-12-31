// Input is the full, paginated Sites export in a private directory, one object per page.
import fs from "node:fs";
import {z} from "zod";
import {validate} from "./lib/work.ts";
const pages=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
const result=["begin;","set local standard_conforming_strings=on;","lock table public.atlas_work,public.atlas_requests in access exclusive mode;"];
if(!Array.isArray(pages)||new Set(pages.map(p=>p.project_id)).size!==1||pages.some(p=>!p.project_id||p.binding_name!=="DB"||!["atlas_work","atlas_requests"].includes(p.table_name)))throw Error("Unexpected source");
const literal=v=>"'"+String(v).replaceAll("'","''")+"'";
const uuid=z.string().uuid(),ms=z.number().int().nonnegative().safe();
const work=z.object({id:uuid,kind:z.enum(["lead","task"]),payload:z.string(),revision:z.number().int().positive(),created:ms,updated:ms}).strict();
const request=z.object({id:uuid,team:z.string(),country:z.string(),city:z.string(),topic:z.string(),language:z.string(),format:z.string(),month:z.string(),seats:z.number().int(),created:ms}).strict();
const links=[],leads=new Set();
for(const table of ["atlas_work","atlas_requests"]){
 const set=pages.filter(p=>p.table_name===table).sort((a,b)=>a.offset-b.offset);
 if(!set.length)throw Error("Missing table");
 let count=0;
 const shape=table==="atlas_work"?work:request;
 const fields=Object.keys(shape.shape);
 for(const [i,p] of set.entries()){
  if(p.offset!==count||p.has_more!==(i<set.length-1)||!Array.isArray(p.rows)||p.model_projection?.truncated!==false||
   p.model_projection.omitted_rows||p.model_projection.truncated_values||p.model_projection.omitted_columns||
   p.columns.length!==fields.length||fields.some(k=>!p.columns.includes(k)))throw Error("Incomplete export");
  for(const row of p.rows){
   const x=shape.parse(Array.isArray(row)?Object.fromEntries(p.columns.map((k,j)=>[k,row[j]])):row);
   if(table==="atlas_work"){
    const payload=JSON.parse(x.payload);
    const body=validate.parse(payload);
    if(body.kind!==x.kind||!Array.isArray(payload.history))throw Error("Inconsistent work record");
    if(body.kind==="lead")leads.add(x.id);
    else if(body.leadId)links.push(body.leadId);
   }
   result.push("insert into public."+table+" ("+fields.join(",")+") values ("+fields.map(k=>literal(x[k])).join(",")+");");
   count++;
  }
 }
 result.push("do $$ begin if (select count(*) from public."+table+")<>"+count+" then raise exception 'Reconciliation failed'; end if; end $$;");
 console.log(table,count);
}
if(links.some(x=>!leads.has(x)))throw Error("Unresolved linked task");
result.push("commit;");
fs.mkdirSync("private",{recursive:true,mode:0o700});
fs.writeFileSync("private/import.sql",result.join("\n"),{flag:"wx",mode:0o600});
