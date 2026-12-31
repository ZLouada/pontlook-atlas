import { z } from "zod";
import type { Lead } from "./work";
export const categories = ["focus","sales","meeting","operations","travel"] as const;
export const timeEntry = z.object({
  label:z.string().trim().min(1).max(120),
  category:z.enum(categories),
  started:z.string().datetime(),
  ended:z.string().datetime(),
}).strict().refine(x=>{
  const duration=Date.parse(x.ended)-Date.parse(x.started);
  return duration>0 && duration<=86400000 && Date.parse(x.ended)<=Date.now()+60000;
});
export type Log = z.infer<typeof timeEntry> & {slot:number;id:string};
export function hours(rows:Log[]){
  let work=0, travel=0;
  for(const x of rows){
    const ms=Date.parse(x.ended)-Date.parse(x.started);
    if(x.category==="travel")travel+=ms;
    else work+=ms;
  }
  return {work,travel,total:work+travel};
}
export function economics(x:Pick<Lead,"dealValue"|"commissionPct"|"directCost"|"probability">){
  const fee=x.dealValue && x.commissionPct ? Number(x.dealValue)*Number(x.commissionPct)/100:null;
  const contribution=fee!==null && x.directCost ? fee-Number(x.directCost):null;
  const weighted=fee!==null && x.probability ? fee*Number(x.probability)/100:null;
  return {fee,contribution,weighted};
}
export function forecast(leads:Lead[],currency:string){
  const included=leads.filter(x=>!x.archived && x.stage!=="blocked" && x.currency===currency);
  const won=included.filter(x=>x.stage==="won");
  const closed=won.length+included.filter(x=>x.stage==="lost").length;
  const open=included.filter(x=>!["lost","won"].includes(x.stage));
  const sum=(rows:Lead[],key:keyof ReturnType<typeof economics>)=>{
    const known=rows.map(x=>economics(x)[key]).filter(x=>x!==null);
    return {value:known.reduce((a,b)=>a+b,0),known:known.length,count:rows.length};
  };
  return {pipeline:sum(open,"fee"),expected:sum(open,"weighted"),booked:sum(won,"fee"),net:sum(won,"contribution"),winRate:closed?Math.round(won.length*100/closed):null};
}
