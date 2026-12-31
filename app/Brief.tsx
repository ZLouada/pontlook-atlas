"use client";
import {normalize,type Remote} from "./Overview";
import {useState} from "react";
import {ArrowUpRight,Plus,ArrowRight,Target,UsersRound,CalendarDays,CheckCircle2,Download,Printer} from "lucide-react";
import {assigned,founders,queue,week} from "../lib/brief";
import {formatCSV,stageName,type Item} from "../lib/work";
import "./brief.css";

type Props={remote:Remote;seeBoard:(key:string)=>void;mode:"home"|"today"|"office";items:Item[];day:string;member:string;ar:boolean;
 online:number[]|null;open:(x:Item)=>void;create:(name:string)=>void;go:(p:"office"|"today"|"task"|"lead")=>void};
export function Brief({remote,seeBoard,mode,items,day,member,ar,online,open,create,go}:Props){
 const [who,select]=useState("");
 const [focus,setFocus]=useState(false);
 const [period,setPeriod]=useState("");
 const t=(a:string,b:string)=>ar?b:a;
 const all=queue(items,day);
 const dates=week(day);
 const person=mode==="today"?member:who;
 const mine=person?all.filter(x=>assigned(x,person)):all;
 const late=(x:Item)=>!!x.due&&x.due<day;
 const high=(x:Item)=>x.kind==="task"&&x.priority==="high";
 const label=(d:string)=>new Date(d+"T12:00:00Z").toLocaleDateString(ar?"ar-MA":"en-GB",{day:"numeric",month:"short",timeZone:"UTC"});
 const shown=mine.filter(x=>!period||(period==="late"?late(x):period==="high"?high(x):period==="none"?!x.due:x.due===period));
 const visible=focus?shown.slice(0,1):shown;
 function exportView(){
  const csv=formatCSV([
   [t("Title","العنوان"),t("Type","النوع"),t("Owner","المسؤول"),t("Stage","المرحلة"),t("Priority","الأولوية"),t("Due","الموعد")],
   ...visible.map(x=>[x.title,x.kind,x.owner,stageName[x.stage][+ar],x.kind==="task"?x.priority:"",x.due])
  ]);
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download="PontLook-"+mode+"-"+day+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
 const rows=(list:Item[])=>list.length?list.map(x=><button className="hqRow" key={x.id} onClick={()=>open(x)}>
  <i className={high(x)?"priority":x.kind==="lead"?"deal":""}/>
  <span><strong dir="auto">{x.title}</strong><small>{x.owner||t("Unassigned","غير مسندة")} · {stageName[x.stage][+ar]} {high(x)&&t(" · High"," · عالية")}</small></span>
  <time className={late(x)?"late":""}>{x.due===day?t("Today","اليوم"):x.due?label(x.due):t("No date","بلا موعد")}</time><ArrowUpRight size={16}/>
 </button>):<div className="hqEmpty"><CheckCircle2 size={20}/>{t("No open items in this view.","لا توجد عناصر مفتوحة هنا.")}</div>;
 const faces=founders.map((name,i)=>{
  const work=all.filter(x=>assigned(x,name));
  const active=online?.includes(i+1);
  const subtitle=online===null?t("Unknown","غير معروف"):active?t("Online","متصل"):t("Offline","غير متصل");
  return <button key={name} className="hqFace" aria-pressed={mode==="office"&&who===name}
   onClick={()=>{if(mode==="home")go("office");else select(name===who?"":name)}}>
   <span className="hqAvatar">{name.slice(0,2).toUpperCase()}<i data-active={active}/></span>
   <span><strong>{name}</strong><small>{subtitle} · {work.length} {t("open","مفتوح")}</small></span>
   {mode==="office"&&<footer><span>{work.filter(late).length} {t("overdue","متأخر")}</span><span>{work.filter(high).length} {t("high priority","أولوية عالية")}</span></footer>}
  </button>
 });
 if(mode==="home"){
  const top=all.slice(0,3);
  const ongoing=remote.tasks.filter(x=>normalize(x.status)==="doing");
  const highlights=[...ongoing,...remote.tasks.filter(x=>normalize(x.status)==="todo"&&x.priority.toLowerCase()==="high")].slice(0,3-top.length);
  const leads=all.filter(x=>x.kind==="lead");
  return <div className="hq hqHome">
   <section><header><h2><Target/>{t("Top priorities","أهم الأولويات")}</h2><button onClick={()=>go("today")}>{t("My Day","يومي")} <ArrowRight/></button></header>
    {(top.length>0||!highlights.length)&&rows(top)}
    {highlights.map((x,i)=><button key={i} className="hqRow" onClick={()=>seeBoard(normalize(x.status))}>
      <i className={x.priority.toLowerCase()==="high"?"priority":""}/><span><strong dir="auto">{x.title}</strong>
      <small>Notion · {x.status}{remote.state==="snapshot"?t(" · Saved view"," · نسخة محفوظة"):""}</small></span><time>{x.priority}</time><ArrowUpRight size={16}/>
    </button>)}
    {!top.length&&!highlights.length&&<button className="primary" onClick={()=>create(member)}><Plus/>{t("Plan a task","خطّط لمهمة")}</button>}
   </section>
   <section><header><h2><UsersRound/>{t("Digital Office","المكتب الرقمي")}</h2><button onClick={()=>go("office")}>{t("View team","الفريق")} <ArrowRight/></button></header>
    <div className="hqPeople">{faces}</div>
    <button className="hqPipeline" onClick={()=>go("lead")}><b>{leads.length} {t("open leads","عملاء محتملون")}</b><span>{leads.filter(x=>x.stage==="proposal").length} {t("at proposal","في مرحلة العرض")}</span><ArrowUpRight size={16}/></button>
   </section>
  </div>
 }
 return <div className="hq hqFull">
  <p className="hqPrint">PontLook Atlas · {day} · {t("Internal","داخلي")}</p>
  <div className="hqTop"><div><h1>{mode==="office"?t("Digital Office","المكتب الرقمي"):t("My Day","يومي")}</h1>
   <p>{mode==="office"?t("Select a founder to see their open work. Online means active in the last 90 seconds.","اختر مؤسسًا لعرض أعماله المفتوحة. الاتصال يعني النشاط خلال آخر ٩٠ ثانية."):member+" · "+label(day)+" · "+t("Casablanca time","توقيت الدار البيضاء")}</p></div>
   <div className="hqActions">
   <button className="secondary" disabled={!visible.length} onClick={exportView}><Download size={16}/>CSV</button>
   <button className="secondary" onClick={()=>window.print()}><Printer size={16}/>{t("Print","طباعة")}</button>
   <button className="primary" onClick={()=>create(person||member)}><Plus/>{t("New task","مهمة جديدة")}</button></div></div>
  {mode==="office"?<div className="hqPeople">{faces}</div>:<section>
   <header><h2><CalendarDays/>{t("Next seven days","الأيام السبعة المقبلة")}</h2></header>
   <div className="hqWeek">{dates.map(d=><button key={d} aria-pressed={period===d} onClick={()=>setPeriod(period===d?"":d)}>
    <small>{d===day?t("Today","اليوم"):label(d)}</small><b>{mine.filter(x=>x.due===d).length}</b></button>)}</div>
  </section>}
  <section><header><h2>{person||t("All founders","كل المؤسسين")} · {shown.length}</h2>
   <button aria-pressed={focus} onClick={()=>setFocus(!focus)}><Target/>{focus?t("Show all","عرض الكل"):t("Focus on one","التركيز على عنصر")}</button></header>
   <div className="hqFilter">{[["",t("All open","كل المفتوح")],["late",t("Overdue","متأخر")],[day,t("Today","اليوم")],["high",t("High priority","أولوية عالية")],["none",t("No date","بلا موعد")]].map(([k,v])=><button key={k} aria-pressed={period===k} onClick={()=>setPeriod(k)}>{v}</button>)}</div>
   {rows(visible)}
  </section>
 </div>
}
