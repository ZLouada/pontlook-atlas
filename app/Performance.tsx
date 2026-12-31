"use client";
import {useEffect,useState,useRef} from "react";
import {Download,Plus,Plane,Timer,ArrowUpRight,Play,Square} from "lucide-react";
import {categories,economics,forecast,hours,timeEntry,type Log} from "@/lib/performance";
import {currencies,formatCSV,localDay,stageName,type Item,type Lead,type Stamp} from "@/lib/work";
import {founders} from "@/lib/brief";
import "./performance.css";

type Props={ar:boolean;items:Item[]};
const translate=(ar:boolean)=>(en:string,arabic:string)=>ar?arabic:en;
function download(name:string,rows:unknown[][]){
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([formatCSV(rows)],{type:"text/csv;charset=utf-8"}));
 a.download=name+".csv";a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function Metrics({data}:{data:string[][]}){
 return <div className="pfMetrics">{data.map(([label,value,detail])=>
   <div key={label}><span>{label}</span><strong dir="ltr">{value}</strong><small>{detail}</small></div>)}</div>
}
const dateInput=(ms:number)=>{
 const d=new Date(ms);
 return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
};
const duration=(ms:number)=>Math.floor(ms/3600000)+"h "+Math.floor(ms/60000%60)+"m";
export function TimeBoard({ar,items,member}:Props&{member:string}){
 const t=translate(ar),key="atlas.clock."+member;
 const [logs,setLogs]=useState<Log[]>([]),[state,status]=useState("loading"),[busy,lock]=useState(false);
 const [label,name]=useState(""),[category,select]=useState<Log["category"]>("focus");
 const [start,change]=useState(()=>dateInput(Date.now()-3600000)),[minutes,length]=useState("60");
 const [running,timer]=useState(0),[now,tick]=useState(Date.now),[message,say]=useState("");
 const [days,range]=useState(7),[person,filter]=useState(0),[kind,show]=useState("");
 const version=useRef(0);
 async function refresh(){
   const current=++version.current;
   try{
    const r=await fetch("/api/time",{cache:"no-store"});
    if(!r.ok)throw Error();
    const data=await r.json();
    if(!Array.isArray(data))throw Error();
    if(current===version.current){setLogs(data);status("ok")}
   }catch{if(current===version.current)status("error")}
 }
 useEffect(()=>{
   if(!member)return;
   const sync=()=>{
     const ms=Number(localStorage.getItem(key))||0;
     timer(ms);
     const saved=categories.find(c=>c===localStorage.getItem(key+".category"));
     if(ms&&saved)select(saved);
   };
   sync();window.addEventListener("storage",sync);
   void refresh();
   const id=setInterval(()=>{if(!document.hidden)void refresh()},60000);
   return ()=>{clearInterval(id);window.removeEventListener("storage",sync)};
 },[member,key]);
 useEffect(()=>{const id=setInterval(()=>tick(Date.now()),running?1000:30000);return ()=>clearInterval(id)},[running]);
 function clock(ms:number){
   if(ms){
     localStorage.setItem(key+".category",category);
     localStorage.setItem(key,String(ms));
   }else{
     localStorage.removeItem(key);
     localStorage.removeItem(key+".category");
   }
   timer(ms);tick(Date.now());say("");
 }
 async function save(id?:string){
   if(busy||!member)return;
   if(id&&!confirm(t("Archive this entry?","أرشفة هذا السجل؟")))return;
   const from=running||Date.parse(start),to=running?Date.now():from+Number(minutes)*60000;
   const data=Number.isFinite(from)&&Number.isFinite(to)?timeEntry.safeParse({label,category,started:new Date(from).toISOString(),ended:new Date(to).toISOString()}):null;
   if(!id&&!data?.success)return say(t("Enter a label and a completed interval up to 24 hours.","أدخل وصفاً وفترة منتهية لا تتجاوز 24 ساعة."));
   lock(true);
   try{
    const r=await fetch("/api/time",{method:id?"PATCH":"POST",headers:{"Content-Type":"application/json","x-atlas-write":"1"},body:JSON.stringify(id?{id}:data?.data)});
    if(!r.ok)return say(t("Check for overlapping entries or refresh and retry.","تحقق من تداخل الأوقات أو حدّث الصفحة وأعد المحاولة."));
    if(!id){
      clock(0);name("");
      if(data?.success&&days&&localDay(new Date(data.data.started))<since)range(0);
      filter(0);show("");
    }
    say(id?t("Entry archived","تمت الأرشفة"):t("Time saved","تم حفظ الوقت"));
    await refresh();
   }catch{say(t("Connection lost. Check the log before retrying.","انقطع الاتصال. تحقق من السجل قبل إعادة المحاولة."))}
   finally{lock(false)}
 }
 const cutoff=new Date(localDay(new Date(now))+"T12:00:00Z");
 cutoff.setUTCDate(cutoff.getUTCDate()-days+1);
 const since=cutoff.toISOString().slice(0,10);
 const rows=logs.filter(x=>(!days||localDay(new Date(x.started))>=since)&&(!person||x.slot===person)&&(!kind||kind===x.category));
 const total=hours(rows);
 const titles=[t("Focus","تركيز"),t("Sales","مبيعات"),t("Meeting","اجتماع"),t("Operations","عمليات"),t("Travel","سفر")];
 const options=categories.map((c,i)=><option key={c} value={c}>{titles[i]}</option>);
 const elapsed=Math.max(0,now-running);
 return <div className="pf">
  <div className="pfTop"><h1>{t("Time & Travel","الوقت والسفر")}</h1>
   <button disabled={!rows.length} onClick={()=>download("atlas-time",[["Member","Activity","Category","Start UTC","End UTC","Minutes"],...rows.map(x=>[founders[x.slot-1],x.label,x.category,x.started,x.ended,(Date.parse(x.ended)-Date.parse(x.started))/60000])])}><Download/> CSV</button>
  </div>
  <section className="pfBox">
   <div className="pfTop"><h2><Timer/>{t("Record time","تسجيل الوقت")}</h2>
    <span>{t("Shared with team · Device time","مرئي للفريق · توقيت الجهاز")} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</span></div>
   <form onSubmit={e=>{e.preventDefault();void save()}}>
    <div className="pfFields">
     <label>{t("Activity or trip","النشاط أو الرحلة")}<input required list="activities" maxLength={120} value={label} onChange={e=>name(e.target.value)} placeholder={t("Client visit","زيارة عميل")}/></label>
     <datalist id="activities">{items.filter(x=>!x.archived).map(x=><option key={x.id} value={x.title.slice(0,120)}/>)}</datalist>
     <label>{t("Category","الفئة")}<select value={category} onChange={e=>{select(e.target.value as Log["category"]);if(running)localStorage.setItem(key+".category",e.target.value)}}>{options}</select></label>
     {running?<strong role="timer" dir="ltr">{duration(elapsed)} {Math.floor(elapsed/1000%60)}s</strong>:<>
     <label>{t("Start","البداية")}<input type="datetime-local" required value={start} onChange={e=>change(e.target.value)}/></label>
     <label>{t("Minutes","الدقائق")}<input required type="number" min="1" max="1440" value={minutes} onChange={e=>length(e.target.value)}/></label></>}
    </div>
    <div className="pfActions">
     <button className="pfPrimary" disabled={busy||!member}>{running?<><Square/>{t("Stop & save","توقيف وحفظ")}</>:<><Plus/>{t("Save entry","حفظ")}</>}</button>
     <button type="button" disabled={busy||!member} onClick={()=>{if(!running)clock(Date.now());else if(confirm(t("Discard timer?","إلغاء المؤقت؟")))clock(0)}}>{running?t("Discard timer","إلغاء المؤقت"):<><Play/>{t("Start timer now","ابدأ المؤقت الآن")}</>}</button>
     <span role="status">{message}</span>
    </div>
   </form>
  </section>
  <div className="pfActions">
   <select aria-label={t("Period","الفترة")} value={days} onChange={e=>range(+e.target.value)}>{[1,7,30,0].map((n,i)=><option key={n} value={n}>{[t("Today","اليوم"),t("Last 7 days","آخر ٧ أيام"),t("Last 30 days","آخر ٣٠ يوماً"),t("All time","كل الفترات")][i]}</option>)}</select>
   <select aria-label={t("Member","العضو")} value={person} onChange={e=>filter(+e.target.value)}><option value="0">{t("Whole team","كل الفريق")}</option>{founders.map((f,i)=><option key={f} value={i+1}>{f}</option>)}</select>
   <select aria-label={t("Filter category","تصفية الفئة")} value={kind} onChange={e=>show(e.target.value)}><option value="">{t("All activities","كل الأنشطة")}</option>{options}</select>
   <small>{t("By start date in Casablanca","حسب تاريخ البدء بالدار البيضاء")}</small>
  </div>
  {state!=="ok"?<button onClick={refresh}>{state==="error"?t("Time unavailable · Retry","تعذّر التحميل · إعادة المحاولة"):t("Loading…","تحميل…")}</button>:<>
  <Metrics data={[[t("Work","العمل"),duration(total.work),t("Excludes travel","باستثناء السفر")],[t("Travel","السفر"),duration(total.travel),t("Business trips","رحلات العمل")],[t("Total","المجموع"),duration(total.total),rows.length+t(rows.length===1?" entry":" entries"," سجلات")],[t("Travel share","نسبة السفر"),total.total?Math.round(total.travel*100/total.total)+"%":"—",t("Of logged hours","من الوقت المسجل")]]}/>
  <div className="pfSplit">{[founders,titles].map((group,g)=><section key={g} className="pfBox"><h2>{g?t("Activity mix","توزيع الأنشطة"):t("Team hours","ساعات الفريق")}</h2>
   {group.map((f,i)=>{const ms=hours(rows.filter(x=>g?x.category===categories[i]:x.slot===i+1)).total;
   return <div className="pfBar" key={f}><span>{f}</span><progress value={ms} max={total.total||1}/><b dir="ltr">{duration(ms)}</b></div>})}</section>)}</div>
  <section className="pfBox"><h2><Plane/>{t("Activity log","سجل الأنشطة")}</h2>
   {!rows.length&&<p>{t("No entries match. Log a completed activity above.","لا توجد سجلات مطابقة. سجّل نشاطاً منتهياً أعلاه.")}</p>}
   {rows.map(x=><div key={x.id} className="pfRow"><div><b>{x.label}</b><small>{founders[x.slot-1]} · {titles[categories.indexOf(x.category)]} · {new Date(x.started).toLocaleString(ar?"ar-MA":"en-GB")}</small></div>
    <b dir="ltr">{duration(hours([x]).total)}</b>{member===founders[x.slot-1]&&<button disabled={busy} onClick={()=>save(x.id)}>{t("Archive","أرشفة")}</button>}</div>)}</section></>}
 </div>
}

type Deal=Lead & Stamp;
export function Revenue({ar,items,day,edit,create,follow}:Props&{day:string;edit:(x:Item)=>void;create:(c:typeof currencies[number])=>void;follow:(x:Deal)=>void}){
 const t=translate(ar);
 const [currency,pick]=useState<typeof currencies[number]>("SAR"),[owner,assign]=useState(""),[view,switchTo]=useState("open");
 const [goal,target]=useState(""),[value,quote]=useState(""),[rate,commission]=useState(""),[cost,charge]=useState("");
 const leads=items.filter((x):x is Deal=>x.kind==="lead"&&!x.archived&&x.stage!=="blocked");
 const pool=leads.filter(x=>!owner||owner===x.owner);
 const metrics=forecast(pool,currency);
 const fmt=(amount:number|null)=>amount===null?"—":amount.toLocaleString("en-GB",{style:"currency",currency,currencyDisplay:"code"});
 const calc=economics({dealValue:value,commissionPct:rate,directCost:cost});
 const cards=[metrics.pipeline,metrics.expected,metrics.booked,metrics.net].map((x,i)=>[
  [t("Open commission","العمولات المفتوحة"),t("Weighted forecast","التوقع المرجح"),t("Won commission","عمولات الفوز"),t("Won less costs","بعد التكاليف المباشرة")][i],
  x.known?fmt(x.value):"—",x.known+" / "+x.count+t(x.count===1?" deal included":" deals included"," صفقات محتسبة")]);
 const scope=pool.filter(x=>x.currency===currency);
 const open=scope.filter(x=>!["lost","won"].includes(x.stage));
 const dates=(x:Deal)=>!x.due||x.due<=day;
 const missing=(x:Deal)=>economics(x).weighted===null||economics(x).contribution===null;
 const groups:[string,string,Deal[]][]=[
  ["open",t("Open","مفتوحة"),open],
  ["due",t("Due or unscheduled","مستحقة أو بلا موعد"),open.filter(dates)],
  ["missing",t("Incomplete estimates","تقديرات ناقصة"),open.filter(missing)],
  ["won",t("Won","فوز"),scope.filter(x=>x.stage==="won")],
  ["lost",t("Lost","خسارة"),scope.filter(x=>x.stage==="lost")],
  ["unset",t("No currency","بلا عملة"),pool.filter(x=>!x.currency)]
 ];
 const rows=groups.find(x=>x[0]===view)![2].slice().sort((a,b)=>(economics(b).weighted??-1)-(economics(a).weighted??-1));
 return <div className="pf">
  <div className="pfTop"><h1>{t("Revenue","الإيرادات")}</h1>
   <div className="pfActions">
    <select aria-label={t("Currency","العملة")} value={currency} onChange={e=>{pick(e.target.value as typeof currency);switchTo("open");target("");quote("");charge("");commission("")}}>{currencies.map(c=><option key={c} value={c}>{c} ({pool.filter(x=>x.currency===c).length})</option>)}</select>
    <select aria-label={t("Deal owner","مسؤول الصفقة")} value={owner} onChange={e=>assign(e.target.value)}><option value="">{t("Whole team","كل الفريق")}</option>{Array.from(new Set([...founders,...leads.map(x=>x.owner).filter(Boolean)])).map(f=><option key={f}>{f}</option>)}</select>
    <button className="pfPrimary" onClick={()=>create(currency)}><Plus/>{t("Add deal","إضافة صفقة")}</button>
   </div>
  </div>
  <Metrics data={cards}/>
  <p>{t("Win rate","معدل الفوز")} <b>{metrics.winRate===null?"—":metrics.winRate+"%"}</b> · {t("Forecast = open commission × win probability. Won figures are estimates before overhead and tax. Missing amounts are excluded.","التوقع هو العمولة مضروبة في احتمال الفوز. الأرقام تقديرية قبل المصاريف العامة والضرائب. القيم الناقصة مستبعدة.")}</p>
  <section className="pfBox">
   <div className="pfTop"><h2>{t("Deal review","مراجعة الصفقات")}</h2>
    <button disabled={!rows.length} onClick={()=>download("atlas-deals",[["Company","Owner","Stage","Due","Currency","Contract","Commission %","Probability %","Direct costs","Fee","Fee less costs"],...rows.map(x=>[x.title,x.owner,x.stage,x.due,x.currency,x.dealValue,x.commissionPct,x.probability,x.directCost,economics(x).fee,economics(x).contribution])])}><Download/> CSV</button></div>
   <div className="pfActions">{groups.map(([id,title,list])=><button key={id} aria-pressed={view===id} onClick={()=>switchTo(id)}>{title} · {list.length}</button>)}</div>
   {!rows.length&&<p>{t("No deals in this view. Add a deal or check the currency and filters.","لا توجد صفقات هنا. أضف صفقة أو تحقق من العملة والفلاتر.")}</p>}
   {rows.map(x=>{
    const linked=items.find(y=>y.kind==="task"&&y.leadId===x.id&&!y.archived&&y.stage!=="done");
    return <div key={x.id} className="pfRow"><div><b>{x.title}</b><small>{x.owner||"—"} · {stageName[x.stage][+ar]} · {x.due||t("Unscheduled","بلا موعد")}</small></div>
     <div>{t("Commission","العمولة")} <b>{x.currency?fmt(economics(x).fee):"—"}</b><small>{x.action}</small></div>
     <button onClick={()=>edit(x)}>{t("Edit","تعديل")}<ArrowUpRight/></button>
     {!["lost","won"].includes(x.stage)&&<button onClick={()=>linked?edit(linked):follow(x)}>{linked?t("Open task","فتح المهمة"):t("Follow up","متابعة")}</button>}
    </div>})}
  </section>
  <section className="pfBox">
   <h2>{t("Quote calculator","حاسبة العرض")} · {currency}</h2>
   <p>{t("Try a scenario without saving it. Enter 0 for a deal with no direct costs.","جرّب سيناريو دون حفظه. أدخل صفراً إذا لم توجد تكاليف مباشرة.")}</p>
   <div className="pfFields">{[t("Contract value","قيمة العقد"),t("Commission %","العمولة ٪"),t("Direct costs","التكاليف المباشرة"),t("Contribution goal","المساهمة المستهدفة")].map((x,i)=>
    <label key={x}>{x}<input type="number" min="0" max={i===1?100:9999999999} step="0.001" value={[value,rate,cost,goal][i]} onChange={e=>{if(e.target.validity.valid)[quote,commission,charge,target][i](e.target.value)}}/></label>)}</div>
   <div className="pfActions"><b>{t("Fee","العمولة")} · {fmt(calc.fee)}</b><b>{t("After costs","بعد التكاليف")} · {fmt(calc.contribution)}</b>
    <b>{t("Deals to goal","الصفقات المطلوبة")} · {goal&&calc.contribution!==null&&calc.contribution>0?Math.ceil(+goal/calc.contribution):"—"}</b></div>
  </section>
 </div>
}
