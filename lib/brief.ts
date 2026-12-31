import type {Item} from "./work";
export const founders=["Zakaria","Said","Aymen"];
export const assigned=(x:Item,name:string)=>!!name&&x.owner.trim().toLowerCase()===name.trim().toLowerCase();
export function queue(items:Item[],day:string){
 const rank=(x:Item)=>x.due&&x.due<day?0:x.due===day?1:x.kind==="task"&&x.priority==="high"?2:x.due?3:4;
 return items.filter(x=>!x.archived&&!["done","lost","won","blocked"].includes(x.stage))
 .sort((a,b)=>rank(a)-rank(b)||a.due.localeCompare(b.due)||b.updated-a.updated||a.id.localeCompare(b.id));
}
export function week(day:string){
 return Array.from({length:7},(_,i)=>new Date(Date.parse(day+"T12:00:00Z")+86400000*i).toISOString().slice(0,10));
}
