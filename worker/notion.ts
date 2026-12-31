import {z} from "zod";
const label=z.object({name:z.string()});
const page=z.object({
 id:z.string().uuid(),last_edited_time:z.string().datetime({offset:true}),
 properties:z.record(z.string(),z.object({
  title:z.array(z.object({plain_text:z.string()})).optional(),
  status:label.nullish(),select:label.nullish(),
  date:z.object({start:z.string()}).nullish(),
  last_edited_by:z.object({name:z.string().nullish()}).optional(),
  people:z.array(z.object({name:z.string().nullish()})).optional()
 }))
});
const batch=z.object({results:z.array(page),has_more:z.boolean(),next_cursor:z.string().nullable()});
export function project(row:z.infer<typeof page>){
 const p=row.properties;
 const title=Object.values(p).find(x=>x.title)?.title?.map(x=>x.plain_text).join("").trim();
 const state=p.Status??p.State;
 const priority=p.Priority?.select?.name??p.situation?.select?.name??"";
 if(!title||!(state?.status||state?.select))throw Error("task mapping");
 return {url:"https://www.notion.so/"+row.id.replaceAll("-",""),title:title.slice(0,200),
 status:state.status?.name??state.select?.name??"",priority:/urgent/i.test(priority)?"High":priority==="Medium"?"Normal":priority,
 due:(p.Due??p.Date)?.date?.start.slice(0,10)??"",owner:(p.Assignee??p.Person)?.people?.map(x=>x.name).filter(Boolean).join(", ")??"",
 editor:p.Editor?.last_edited_by?.name??"",updated:Date.parse(row.last_edited_time)};
}
export async function notionTasks(env:{NOTION_TOKEN?:string;NOTION_TEAM_SOURCE?:string}){
 const source=env.NOTION_TEAM_SOURCE,token=env.NOTION_TOKEN;
 if(!source&&!token)return {state:"off",tasks:[]};
 try{
  if(!token||!source||!z.string().uuid().safeParse(source).success)throw Error();
  const signal=AbortSignal.timeout(9000);
  const tasks=new Map<string,ReturnType<typeof project>>();
  let cursor:string|undefined;
  for(let n=0;n<5;n++){
   const r=await fetch("https://api.notion.com/v1/data_sources/"+source+"/query",{
    method:"POST",redirect:"manual",signal,
    headers:{Authorization:"Bearer "+token,"Notion-Version":"2025-09-03","Content-Type":"application/json"},
    body:JSON.stringify({page_size:100,start_cursor:cursor,sorts:[{timestamp:"last_edited_time",direction:"descending"}]})
   });
   if(!r.ok)throw Error();
   const data=batch.parse(await r.json());
   for(const row of data.results)tasks.set(row.id,project(row));
   if(!data.has_more)return {state:"ready",tasks:[...tasks.values()]};
   if(!data.next_cursor||data.next_cursor===cursor)throw Error();
   cursor=data.next_cursor;
  }
  return {state:"partial",tasks:[...tasks.values()]};
 }catch{return {state:"error",tasks:[]}}
}
