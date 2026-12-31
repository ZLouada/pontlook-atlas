import {z} from "zod";
export const drivePayload=z.object({files:z.array(z.object({
 id:z.string().regex(/^[a-zA-Z0-9_-]{5,180}$/),
 name:z.string().min(1).max(512),
 modifiedTime:z.string().datetime({offset:true})
}).strict()).max(100)}).strict();

export async function fingerprint(key:string){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
}
const saved=z.object({synced:z.string().datetime({offset:true}),entries:z.array(z.unknown()),automatic:z.boolean()});
export function restored(rows:unknown){
 const row=z.array(saved).max(1).parse(rows)[0];
 if(!row||Date.now()-Date.parse(row.synced)>7*86400000)return;
 return row;
}
export function notionSnapshot(entries:unknown[],page:string){
 const tasks=z.array(z.tuple([z.string().max(200),z.enum(["Not started","In progress","Done"]),z.enum(["High","Normal","Low",""])] )).parse(entries);
 return tasks.map(([title,status,priority])=>({title,status,priority,updated:0,due:"",owner:"",editor:"",url:"https://www.notion.so/"+page}));
}
