"use client";
import {Sources} from "./Sources";
import {useEffect,useState} from "react";
import {ArrowUpRight,Plus} from "lucide-react";
import {steps,stageName,type Item} from "../lib/work";
import type {project} from "../worker/notion";
import "./workspace.css";

type Remote={synced?:string;state:string;tasks:ReturnType<typeof project>[]};
type Props={ar:boolean;items:Item[];member:string;day:string;phase:string;open:(x:Item)=>void;create:()=>void};
export function Workspace({ar,items,member,day,phase,open,create}:Props){
 const t=(en:string,arabic:string)=>ar?arabic:en;
 const [remote,set]=useState<Remote>({state:"loading",tasks:[]});
 const [filter,choose]=useState("all");
 const [query,search]=useState("");
 const [limit,more]=useState(12);
 useEffect(()=>{
  let active=true,busy=false;
  const abort=new AbortController();
  async function sync(){
   if(document.hidden||busy)return;
   busy=true;
   try{
    const r=await fetch("/api/workspace",{cache:"no-store",signal:abort.signal});
    if(r.status===401||r.status===403){location.replace("/login");return}
    if(!r.ok)throw Error();
    const data=await r.json() as Remote;
    if(active)set(data);
   }catch{if(active)set({state:"error",tasks:[]})}
   finally{busy=false}
  }
  sync();
  const timer=setInterval(sync,60000);
  document.addEventListener("visibilitychange",sync);
  return ()=>{active=false;abort.abort();clearInterval(timer);document.removeEventListener("visibilitychange",sync)};
 },[]);
 const status:Record<string,string>={
  snapshot:t("Saved view · Live updates paused","نسخة محفوظة · التحديث متوقف")+" · "+new Date(remote.synced??0).toLocaleString(ar?"ar-MA":"en-GB"),
  loading:t("Checking","جاري التحقق"),off:t("Not connected","غير متصل"),
  ready:t("Connected · read only","متصل · للقراءة فقط"),partial:t("Latest 500 only","آخر ٥٠٠ فقط"),
  error:t("Sync failed · retrying automatically","فشل التحديث · ستتم إعادة المحاولة تلقائياً")
 };
 const local=items.flatMap(x=>x.kind==="task"&&!x.archived?[{title:x.title,owner:x.owner,due:x.due,priority:x.priority,
 status:x.stage,updated:x.updated,url:"",item:x}]:[]);
 const rows=[...local,...remote.tasks.map(x=>({...x,item:null}))].map(x=>({
 ...x,stage:({__proto__:null,"to do":"todo","not started":"todo","in progress":"doing","complete":"done","completed":"done"} as Record<string,string|null>)[x.status.toLowerCase()]??x.status.toLowerCase()
 }));
 const matches=(title:string,owner:string)=>[title,owner].some(s=>s.toLowerCase().includes(query.trim().toLowerCase()));
 const views=[
  {id:"all",name:t("All tasks","كل المهام"),test:()=>true},
  {id:"mine",name:t("My work","مهامي"),test:(x:typeof rows[number])=>!!member&&x.owner.split(", ").some(s=>s.toLowerCase()===member.toLowerCase())},
  {id:"high",name:t("High priority","أولوية عالية"),test:(x:typeof rows[number])=>x.priority.toLowerCase()==="high"&&x.stage!=="done"},
  {id:"late",name:t("Overdue","متأخرة"),test:(x:typeof rows[number])=>!!x.due&&x.due<day&&x.stage!=="done"},
 ];
 const shown=rows.filter(views.find(v=>v.id===filter)!.test).filter(x=>matches(x.title,x.owner)).sort((a,b)=>b.updated-a.updated);
 const events=items.flatMap(item=>item.history.map(e=>({...e,item,url:"",title:item.title})));
 const feed=[...events,...remote.tasks.filter(x=>x.updated>0).map(x=>({title:x.title,url:x.url,when:x.updated,item:null,event:"Notion",by:x.editor||"Notion"}))].sort((a,b)=>b.when-a.when);
 const labels:Record<string,string>={created:"أُنشئت",edited:"عُدّلت",scheduled:"تغير الموعد",archived:"أُرشفت",restored:"استُعيدت"};
 return <section className="ws">
  <header><div><h1>{t("Workspace dashboard","لوحة مساحة العمل")}</h1>
   <small>{phase==="loading"?t("Loading Atlas…","جارٍ التحميل"):remote.state==="snapshot"?t("Atlas every 15s","أطلس كل ١٥ ثانية"):t("Atlas every 15s · Notion every minute","أطلس كل ١٥ ثانية · نوشن كل دقيقة")} · Notion — {status[remote.state]}</small></div>
   <button className="primary" onClick={create}><Plus size={16}/>{t("New task","مهمة جديدة")}</button></header>
  <div className="wsTabs">{views.map(v=><button key={v.id} aria-pressed={filter===v.id} onClick={()=>choose(v.id)}>{v.name}<b>{rows.filter(v.test).length}</b></button>)}</div>
  <input type="search" aria-label={t("Filter board","تصفية اللوحة")} placeholder={t("Find a task or assignee","ابحث عن مهمة أو مسؤول")} value={query} onChange={e=>search(e.target.value)}/>
  <div className="wsBoard">{[...new Set([...steps,...shown.map(x=>x.stage)])].map(s=>{
   const group=shown.filter(x=>x.stage===s);
   return <section key={s}><h2>{Object.hasOwn(stageName,s)?stageName[s][+ar]:s} · {group.length}</h2>
    {!group.length&&<small>{t("No matching tasks","لا توجد مهام مطابقة")}</small>}
    {group.map((x,index)=>{
     const body=<><small>{x.url?"Notion":"Atlas"} {x.url&&<ArrowUpRight size={13}/>}</small>
      <strong dir="auto">{x.title}</strong>
      <span>{x.owner||(!x.updated?t("Open team board","فتح لوحة الفريق"):t("Unassigned","غير مسندة"))}</span>
      <footer><span data-hot={x.priority.toLowerCase()==="high"}>{ar?({__proto__:null,high:"عالية",normal:"عادية",low:"منخفضة"} as Record<string,string|null>)[x.priority.toLowerCase()]??x.priority:x.priority}</span>
       <time data-hot={x.stage!=="done"&&!!x.due&&x.due<day}>{x.due}</time></footer></>;
     const target=x.item;
     return target?<button key={target.id} onClick={()=>open(target)}>{body}</button>:<a key={x.url+index} href={x.url} target="_blank" rel="noreferrer">{body}</a>
    })}</section>
  })}</div>
  <Sources ar={ar}/>
  <h2>{t("Recent team activity","آخر أنشطة الفريق")}</h2>
  {!feed.length&&<small>{t("Changes to shared work will appear here.","ستظهر تغييرات الفريق هنا.")}</small>}
  {feed.slice(0,limit).map((e,i)=>{
   const target=e.item;
   const body=<><b>{e.by}</b><span>{target?(Object.hasOwn(stageName,e.event)?stageName[e.event][+ar]:ar?labels[e.event]??e.event:e.event):t("Notion · Last edited","Notion · آخر تعديل")} · {e.title}</span>
   <time>{new Date(e.when).toLocaleString(ar?"ar-MA":"en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Casablanca"})}</time></>;
   return target?<button className="wsEvent" key={i} onClick={()=>open(target)}>{body}</button>:<a className="wsEvent" key={i} href={e.url} target="_blank" rel="noreferrer">{body}</a>
  })}
  {feed.length>limit&&<button onClick={()=>more(limit+12)}>{t("Show more","عرض المزيد")}</button>}
 </section>
}
