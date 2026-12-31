"use client";
import {useEffect,useRef,useState} from "react";
import {Bell, X} from "lucide-react";
import {dueNow,closed,type Item} from "../lib/work";
const names=["Zakaria","Said","Aymen"];
type Audit={id:number;actor:number;at:string;entity:string;operation:string};
const post=(path:string)=>fetch(path,{method:"POST",headers:{"Content-Type":"application/json","x-atlas-write":"1"},body:"{}"});
export function Team({online,set,member,ar,records,day,owner,mfa,open}:{online:number[]|null;set:(v:number[]|null)=>void;member:string;ar:boolean;records:Item[];day:string;owner:boolean;mfa:boolean;open:(x:Item)=>void}){
 const t=(a:string,b:string)=>ar?b:a;

 const [logs,show]=useState<Audit[]|null>(null);
 const [error,fail]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const [seen,mark]=useState(0);
 const key="atlas.lastRead."+member;
 useEffect(()=>{
   try{mark(Number(localStorage.getItem(key))||0)}catch{mark(0)}
 },[key]);
 const alerts=records.filter(x=>!x.archived&&x.updated>seen&&x.history[0]?.by!==member&&
  (x.owner===member||(x.kind==="task"&&x.priority==="high")||x.kind==="lead"))
  .sort((a,b)=>b.updated-a.updated);
 function readAll(){
   const latest=alerts[0]?.updated;
   if(!latest)return;
   mark(latest);
   try{localStorage.setItem(key,String(latest))}catch{/* memory only */}
 }
 const due=records.filter(x=>dueNow(x,day)).sort((a,b)=>a.due.localeCompare(b.due));
 useEffect(()=>{
   let active=true;
   async function beat(){
     if(document.hidden)return;
     try{
       const r=await post("/api/online");
       if(r.status===401||r.status===403){location.replace("/login");return}
       if(!r.ok)throw Error();
       const ids=await r.json() as number[];
       if(active)set(ids);
     }catch{if(active)set(null)}
   }
   beat();
   const interval=setInterval(beat,30000);
   document.addEventListener("visibilitychange",beat);
   return ()=>{active=false;clearInterval(interval);document.removeEventListener("visibilitychange",beat)};
 },[]);
 async function audit(){
   try{
     const r=await fetch("/api/audit");
     if(!r.ok)throw Error();
     show(await r.json());fail(false);
   }catch{fail(true)}
 }
 return <>
 <button className="pulseButton" aria-label={t("Team online and notifications","المتصلون والإشعارات")} onClick={()=>dialog.current?.showModal()}>
 <i className={online?.length?"here":""}/>{online?.length??"–"} <Bell/><span aria-live="polite">{new Set([...due,...alerts].map(x=>x.id)).size}</span>
 </button>
 <dialog className="atlasTeam" aria-labelledby="teamtitle" ref={dialog}>
 <div className="sheet">
 <button className="close" aria-label={t("Close","إغلاق")} onClick={()=>dialog.current?.close()}><X/></button>
 <h2 id="teamtitle">{t("Who’s online","المتصلون الآن")}</h2>
 <p>{t("Active in Atlas in the last 90 seconds.","نشاط في أطلس خلال آخر 90 ثانية.")}</p>
 <div className="founders">
 {names.map((name,i)=>{
 const mine=records.filter(x=>!x.archived&&x.owner.toLowerCase()===name.toLowerCase());
 const live=online?.includes(i+1);
 return <section key={name}><b>{name}</b><small><i className={live?"here":""}/>{online===null?t("Unknown","غير معروف"):live?t("Online","متصل"):t("Offline","غير متصل")}</small>
 <strong>{mine.filter(x=>!closed(x)).length} {t("open","مفتوح")}</strong>
 <small>{mine.filter(x=>x.stage==="done").length} {t("done","منجز")} · {mine.filter(x=>x.stage==="won").length} {t("won","فوز")}</small></section>
 })}
 </div>
 <h3>{t("Unread updates","تحديثات غير مقروءة")} ({alerts.length})</h3>
 {alerts.length>0&&<button className="secondary" onClick={readAll}>{t("Mark all read on this device","تحديد الكل كمقروء على هذا الجهاز")}</button>}
 {alerts.slice(0,20).map(x=><button className="noticeLine" key={x.id} onClick={()=>{dialog.current?.close();open(x)}}>
  <b>{x.title}</b><span>{x.history[0]?.by} · {x.owner||t("Unassigned","غير مسندة")}</span>
 </button>)}
 {alerts.length>20&&<p>{t("Showing the latest 20 updates","آخر ٢٠ تحديثًا")}</p>}
 <h3>{t("Follow-ups & tasks due","المتابعات والمهام المستحقة")} ({due.length})</h3>
 {!due.length&&<p>{t("Nothing due today or overdue.","لا توجد مواعيد مستحقة أو متأخرة.")}</p>}
 {due.map(x=><button className="noticeLine" key={x.id} onClick={()=>{dialog.current?.close();open(x)}}><b>{x.title}</b><span>{x.owner} · {x.due}</span></button>)}
 <div className="accountTools">
 {owner&&<button className="secondary" onClick={audit}>{t("Audit log","سجل التدقيق")}</button>}
 {!mfa&&<button className="secondary" onClick={()=>location.assign("/login#enroll")}>{t("Enable MFA","تفعيل التحقق بخطوتين")}</button>}
 <button className="primary" onClick={async()=>{try{if(!(await post("/auth/logout")).ok)throw Error();location.replace("/login")}catch{fail(true)}}}>{t("Sign out","خروج")}</button>
 </div>
 {error&&<p role="alert">{t("Request failed. Retry.","فشل الطلب. أعد المحاولة.")}</p>}
 {logs&&<h3>{t("Recent changes","آخر التغييرات")} ({logs.length})</h3>}
 {logs?.map(x=><div key={x.id} className="noticeLine"><b>{names[x.actor-1]||"System"} · {x.operation} · {x.entity}</b><span>{new Date(x.at).toLocaleString(ar?"ar":"en")}</span></div>)}
 </div></dialog></>
}
