"use client";
import {Sources} from "./Sources";
import {useState} from "react";
import {ArrowUpRight,Plus} from "lucide-react";
import {steps,stageName,type Item} from "../lib/work";
import {normalize,type Remote} from "./Overview";
import {Columns3,List,FolderOpen,Activity} from "lucide-react";
import "./workspace.css";

type Props={term:string;remote:Remote;initial:string;ar:boolean;items:Item[];member:string;day:string;phase:string;open:(x:Item)=>void;create:()=>void};
export function Workspace({term,remote,initial,ar,items,member,day,phase,open,create}:Props){
 const t=(en:string,arabic:string)=>ar?arabic:en;
 const [filter,choose]=useState(initial==="high"?"high":"all");
 const [stage,pick]=useState(["todo","doing","done"].includes(initial)?initial:"");
 const [source,setSource]=useState("");
 const [view,switchTo]=useState("board");
 const [query,search]=useState(term);
 const [limit,more]=useState(12);
 const [expanded,expand]=useState<string[]>([]);
 const board=view==="board"||view==="list";
 const status:Record<string,string>={
  snapshot:t("Saved view · Live updates paused","نسخة محفوظة · التحديث متوقف")+" · "+new Date(remote.synced??0).toLocaleString(ar?"ar-MA":"en-GB"),
  loading:t("Checking","جاري التحقق"),off:t("Not connected","غير متصل"),
  ready:t("Connected · read only","متصل · للقراءة فقط"),partial:t("Latest 500 only","آخر ٥٠٠ فقط"),
  error:t("Sync failed · retrying automatically","فشل التحديث · ستتم إعادة المحاولة تلقائياً")
 };
 const local=items.flatMap(x=>x.kind==="task"&&!x.archived?[{title:x.title,owner:x.owner,due:x.due,priority:x.priority,
 status:x.stage,updated:x.updated,url:"",item:x}]:[]);
 const rows=[...local,...remote.tasks.map(x=>({...x,item:null}))].map(x=>({
 ...x,stage:normalize(x.status)
 }));
 const matches=(title:string,owner:string)=>[title,owner].some(s=>s.toLowerCase().includes(query.trim().toLowerCase()));
 const views=[
  {id:"all",name:t("All tasks","كل المهام"),test:()=>true},
  {id:"mine",name:t("My work","مهامي"),test:(x:typeof rows[number])=>!!member&&x.owner.split(", ").some(s=>s.toLowerCase()===member.toLowerCase())},
  {id:"high",name:t("High priority","أولوية عالية"),test:(x:typeof rows[number])=>x.priority.toLowerCase()==="high"&&x.stage!=="done"},
  {id:"late",name:t("Overdue","متأخرة"),test:(x:typeof rows[number])=>!!x.due&&x.due<day&&x.stage!=="done"},
 ];
 const shown=rows.filter(views.find(v=>v.id===filter)!.test).filter(x=>(!source||(x.url?"notion":"atlas")===source)&&(!stage||stage===x.stage)&&matches(x.title,x.owner)).sort((a,b)=>b.updated-a.updated);
 const events=items.flatMap(item=>item.history.map(e=>({...e,item,url:"",title:item.title})));
 const feed=[...events,...remote.tasks.filter(x=>x.updated>0).map(x=>({title:x.title,url:x.url,when:x.updated,item:null,event:"Notion",by:x.editor||"Notion"}))].sort((a,b)=>b.when-a.when);
 const labels:Record<string,string>={created:"أُنشئت",edited:"عُدّلت",scheduled:"تغير الموعد",archived:"أُرشفت",restored:"استُعيدت"};
 return <section className="ws">
  <header><div><h1>{t("Workspace dashboard","لوحة مساحة العمل")}</h1>
   <small>{phase==="loading"?t("Loading Atlas…","جارٍ التحميل"):remote.state==="snapshot"?t("Atlas every 15s","أطلس كل ١٥ ثانية"):remote.state==="off"?t("Atlas every 15s","أطلس كل ١٥ ثانية"):t("Atlas every 15s · Notion every minute","أطلس كل ١٥ ثانية · نوشن كل دقيقة")} · Notion — {status[remote.state]}</small></div>
   <button className="primary" onClick={create}><Plus size={16}/>{t("New task","مهمة جديدة")}</button></header>
  <div className="viewSwitch">{[
    {id:"board",name:t("Board","اللوحة"),Icon:Columns3},{id:"list",name:t("List","قائمة"),Icon:List},
    {id:"files",name:t("Files & apps","الملفات والتطبيقات"),Icon:FolderOpen},{id:"activity",name:t("Activity","النشاط"),Icon:Activity}
  ].map(({id,name,Icon})=><button key={id} aria-pressed={view===id} onClick={()=>switchTo(id)}><Icon size={16}/>{name}</button>)}</div>
  {board&&<>
  <div className="wsTabs">{views.map(v=><button key={v.id} aria-pressed={filter===v.id} onClick={()=>{choose(v.id);pick("");if(v.id==="all"){search("");setSource("")}}}>{v.name}<b>{rows.filter(v.test).length}</b></button>)}</div>
  <div className="wsTools"><input type="search" aria-label={t("Filter board","تصفية اللوحة")} placeholder={t("Find a task or assignee","ابحث عن مهمة أو مسؤول")} value={query} onChange={e=>search(e.target.value)}/>
    <select aria-label={t("Source","المصدر")} value={source} onChange={e=>setSource(e.target.value)}>
      <option value="">{t("All sources","كل المصادر")}</option>
      <option value="atlas">Atlas</option><option value="notion">Notion</option>
    </select>
    <select aria-label={t("Status","الحالة")} value={stage} onChange={e=>pick(e.target.value)}>
      <option value="">{t("All statuses","كل الحالات")}</option>
      {steps.map(x=><option key={x} value={x}>{stageName[x][+ar]}</option>)}
    </select>
  </div>
  <div className={"wsBoard "+(view==="list"||stage?"linear":"")}>{(stage?[stage]:[...new Set([...steps,...shown.map(x=>x.stage)])]).map(s=>{
   const group=shown.filter(x=>x.stage===s);
   return <section key={s} data-status={s}><h2><i/>{Object.hasOwn(stageName,s)?stageName[s][+ar]:s} · {group.length}</h2>
    {!group.length&&<small>{t("No matching tasks","لا توجد مهام مطابقة")}</small>}
    {group.slice(0,expanded.includes(s)?group.length:6).map((x,index)=>{
     const body=<><small>{x.url?"Notion":"Atlas"} {x.url&&<ArrowUpRight size={13}/>}</small>
      <strong dir="auto">{x.title}</strong>
      <span>{x.owner||(!x.updated?t("Open team board","فتح لوحة الفريق"):t("Unassigned","غير مسندة"))}</span>
      <footer><span data-hot={x.priority.toLowerCase()==="high"}>{ar?({__proto__:null,high:"عالية",normal:"عادية",low:"منخفضة"} as Record<string,string|null>)[x.priority.toLowerCase()]??x.priority:x.priority}</span>
       <time data-hot={x.stage!=="done"&&!!x.due&&x.due<day}>{x.due}</time></footer></>;
     const target=x.item;
     return target?<button key={target.id} onClick={()=>open(target)}>{body}</button>:<a key={x.url+index} href={x.url} target="_blank" rel="noreferrer">{body}</a>
    })}
    {group.length>6&&<button className="extend" onClick={()=>expand(expanded.includes(s)?expanded.filter(x=>x!==s):[...expanded,s])}>{expanded.includes(s)?t("Show fewer","عرض أقل"):t("Show more","عرض المزيد")+" · "+(group.length-6)}</button>}
   </section>
  })}</div>
  </>}
  {view==="files"&&<Sources ar={ar}/>}
  {view==="activity"&&<div className="activityPanel">
  <h2>{t("Recent team activity","آخر أنشطة الفريق")}</h2>
  {!feed.length&&<small>{t("Changes to shared work will appear here.","ستظهر تغييرات الفريق هنا.")}</small>}
  {feed.slice(0,limit).map((e,i)=>{
   const target=e.item;
   const body=<><b>{e.by}</b><span>{target?(Object.hasOwn(stageName,e.event)?stageName[e.event][+ar]:ar?labels[e.event]??e.event:e.event):t("Notion · Last edited","Notion · آخر تعديل")} · {e.title}</span>
   <time>{new Date(e.when).toLocaleString(ar?"ar-MA":"en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Casablanca"})}</time></>;
   return target?<button className="wsEvent" key={i} onClick={()=>open(target)}>{body}</button>:<a className="wsEvent" key={i} href={e.url} target="_blank" rel="noreferrer">{body}</a>
  })}
  {feed.length>limit&&<button onClick={()=>more(limit+12)}>{t("Show more","عرض المزيد")}</button>}
  </div>}
 </section>
}
