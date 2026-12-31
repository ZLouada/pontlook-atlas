"use client";
import {useEffect,useState} from "react";
import {RefreshCw} from "lucide-react";
import type {Panel} from "../worker/sources";
import "./workspace.css";
const arabic=new Map(Object.entries({"Active users":"المستخدمون النشطون",Sessions:"الجلسات","Key events":"الأحداث الرئيسية",
 Clicks:"النقرات",Impressions:"مرات الظهور",CTR:"نسبة النقر","Live version":"الإصدار المنشور",Tags:"العلامات",Triggers:"المشغلات",Unread:"غير المقروءة",Messages:"الرسائل"}));
export function Sources({ar,marketing=false}:{ar:boolean;marketing?:boolean}){
 const t=(a:string,b:string)=>ar?b:a;
 const [data,set]=useState<Panel[]>([]);
 const [stamp,time]=useState(0);
 const [error,fail]=useState(false);
 const [busy,wait]=useState(false);
 const [key,retry]=useState(0);
 useEffect(()=>{
  const ctrl=new AbortController();
  let running=false;
  async function refresh(){
   if(document.hidden||running)return;
   running=true;wait(true);
   try{
    const r=await fetch(marketing?"/api/marketing":"/api/sources",{signal:ctrl.signal,cache:"no-store"});
    if(r.status===401||r.status===403){location.replace("/login");return}
    if(!r.ok)throw Error();
    const body=await r.json() as Panel[];
    if(!ctrl.signal.aborted){set(body);time(Date.now());fail(false)}
   }catch{if(!ctrl.signal.aborted){fail(true);set([]);time(0)}}
   finally{running=false;if(!ctrl.signal.aborted)wait(false)}
  }
  refresh();
  const timer=setInterval(refresh,marketing?900000:300000);
  document.addEventListener("visibilitychange",refresh);
  return ()=>{ctrl.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[key,marketing]);
 return <section className="ws sources">
  <header><div><h2>{marketing?t("Marketing performance","أداء التسويق"):t("Shared resources","موارد الفريق")}</h2>
   <small role="status">{error?t("Unable to refresh","تعذّر التحديث"):busy?t("Checking connections…","جارٍ التحقق…"):stamp?t("Checked ","آخر تحقق ")+new Date(stamp).toLocaleTimeString(ar?"ar-MA":"en-GB"):""}</small></div>
   <button className="secondary" disabled={busy} onClick={()=>retry(key+1)}><RefreshCw size={15}/>{t("Refresh","تحديث")}</button></header>
  {!marketing&&(data[0]?.link||data[0]?.notionPage)&&<nav className="sourceLinks" aria-label={t("Team shortcuts","اختصارات الفريق")}>
   {data[0].link&&<a target="_blank" rel="noopener noreferrer" href={data[0].link}>{t("Open team Drive","فتح مجلد الفريق")} ↗</a>}
   {data[0].notionPage&&<a target="_blank" rel="noopener noreferrer" href={data[0].notionPage}>{t("Open PontLook in Notion","فتح بونت لوك في نوشن")} ↗</a>}
  </nav>}
  <div className="sourceGrid">{data.map(d=><article key={d.name}>
   <h3 dir="ltr">{d.name}</h3>
   <small data-hot={d.state==="error"}>{d.state==="snapshot"?t("Saved copy · Live updates paused","نسخة محفوظة · التحديث متوقف"):d.state==="authorization"?t("Google authorization needed","يلزم تفويض حساب جوجل"):d.state==="off"?t("Not connected","غير متصل"):d.state==="error"?t("Sync failed","تعذر التحديث")+(d.issue?" · "+d.issue:""):t("Connected","متصل")}</small>
   {d.synced&&<p>{t("Last import","آخر استيراد")} · {new Date(d.synced).toLocaleString(ar?"ar-MA":"en-GB")}</p>}
   {d.state==="ready"&&!d.lines.length&&<p>{t("No records available","لا توجد سجلات")}</p>}
   {d.name==="Brevo"&&d.lines.length>0&&<p>{t("Unique clicks / delivered","النقرات الفريدة / الرسائل المستلمة")}</p>}
   {d.lines.map((x,i)=><div key={i}>{x.href?<a href={x.href} target="_blank" rel="noreferrer" dir="auto">{x.label} ↗</a>:<span dir="auto">{ar&&d.name!=="Brevo"&&d.name!=="Google Calendar"?arabic.get(x.label)??x.label:x.label}</span>}
    <b dir="ltr">{d.name==="Google Calendar"&&x.value.includes("T")?new Date(x.value).toLocaleString(ar?"ar-MA":"en-GB",{dateStyle:"medium",timeStyle:"short"}):x.value}</b></div>)}
  {marketing&&d.link&&<div><a href={d.link} target="_blank" rel="noopener noreferrer">{t("Open report","فتح التقرير")} ↗</a></div>}
  </article>)}</div>
 </section>
}
