"use client";
import {CircleDashed,CircleCheck,Flag,LoaderCircle,ArrowUpRight} from "lucide-react";
import {useState,useEffect} from "react";
import type {Item} from "@/lib/work";
import type {project} from "../worker/notion";
export type Remote={state:string;synced?:string;tasks:ReturnType<typeof project>[]};
export function useBoard(enabled:boolean){
 const [data,set]=useState<Remote>({state:"loading",tasks:[]});
 useEffect(()=>{
  if(!enabled)return;
  let busy=false;
  const ctrl=new AbortController();
  async function load(){
   if(document.hidden||busy)return;
   busy=true;
   try{
    const r=await fetch("/api/workspace",{cache:"no-store",signal:ctrl.signal});
    if([401,403].includes(r.status)){location.replace("/login");return}
    if(!r.ok)throw Error();
    const body=await r.json() as Remote;
    if(!ctrl.signal.aborted)set(body);
   }catch{if(!ctrl.signal.aborted)set({state:"error",tasks:[]})}
   finally{busy=false}
  }
  load();
  const timer=setInterval(load,60000);
  document.addEventListener("visibilitychange",load);
  return ()=>{ctrl.abort();clearInterval(timer);document.removeEventListener("visibilitychange",load)};
 },[enabled]);
 return data;
}
export const normalize=(status:string)=>({__proto__:null,"to do":"todo","not started":"todo","in progress":"doing","complete":"done","completed":"done"} as Record<string,string|null>)[status.toLowerCase()]??status.toLowerCase();
export function Overview({items,remote,ar,loading,show}:{items:Item[];remote:Remote;ar:boolean;loading:boolean;show:(key:string)=>void}){
 const t=(a:string,b:string)=>ar?b:a;
 const all=[...items.flatMap(x=>x.kind==="task"&&!x.archived?[{stage:x.stage,priority:x.priority}]:[]),...remote.tasks.map(x=>({stage:normalize(x.status),priority:x.priority.toLowerCase()}))];
 const ongoing=all.filter(x=>x.stage!=="done");
 const cards=[
  {key:"todo",label:t("To do","للإنجاز"),count:all.filter(x=>x.stage==="todo").length,Icon:CircleDashed},
  {key:"doing",label:t("In progress","قيد الإنجاز"),count:all.filter(x=>x.stage==="doing").length,Icon:LoaderCircle},
  {key:"high",label:t("High priority","أولوية عالية"),count:ongoing.filter(x=>x.priority==="high").length,Icon:Flag},
  {key:"done",label:t("Completed","مكتملة"),count:all.length-ongoing.length,Icon:CircleCheck}
 ];
 const pending=loading||remote.state==="loading";
 const caption=remote.state==="snapshot"&&remote.synced?t("Notion snapshot · ","نسخة نوشن · ")+new Date(remote.synced).toLocaleDateString(ar?"ar-MA":"en-GB",{month:"short",day:"numeric",year:"numeric"}):
 remote.state==="ready"?t("Atlas + Notion","أطلس ونوشن"):remote.state==="partial"?t("Partial Notion data","بيانات نوشن جزئية"):remote.state==="loading"?"":t("Atlas only","أطلس فقط");
 return <section className="overview">
  <div className="sectionLine"><h2>{t("Team workload","عمل الفريق")}</h2><small>{caption}</small><button onClick={()=>show("all")}>{t("Workspace","مساحة العمل")} <ArrowUpRight size={15}/></button></div>
  <div className="overviewGrid">{cards.map(({key,label,count,Icon})=>
   <button key={key} title={t("Share of all tasks","النسبة من كل المهام")} onClick={()=>show(key)}>
    <span><Icon size={17}/>{label}</span><b>{pending?"—":count}</b>
    <span className="taskShare" aria-hidden="true"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" strokeDasharray={(pending||!all.length?0:count*100/all.length)+" 100"}/></svg>{!pending&&all.length>0&&<em>{Math.round(count*100/all.length)}%</em>}</span>
   </button>)}</div>
 </section>
}
