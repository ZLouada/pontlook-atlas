import assert from "node:assert/strict";
import {notionTasks} from "./worker/notion.ts";
const env={NOTION_TEAM_SOURCE:crypto.randomUUID(),NOTION_TOKEN:"fixture"};
const row={id:crypto.randomUUID(),last_edited_time:"2026-12-31T09:00:00Z",properties:{
 Editor:{last_edited_by:{name:"Aymen"}},Name:{title:[{plain_text:"Task X"}]},Status:{status:{name:"In progress"}},
 Priority:{select:{name:"High"}},Assignee:{people:[{name:"Said",email:"hidden"}]},
 Due:{date:{start:"2027-01-01"}},Notes:{rich_text:["hidden"]}
}};
let calls=0;
global.fetch=async(url,options)=>{
 assert.equal(url,"https://api.notion.com/v1/data_sources/"+env.NOTION_TEAM_SOURCE+"/query");
 assert.equal(options.redirect,"manual");
 const first=++calls===1;
 assert.equal(JSON.parse(options.body).start_cursor,first?undefined:"next");
 return Response.json({results:[row],has_more:first,next_cursor:first?"next":null});
};
assert.equal((await notionTasks({})).state,"off");
assert.equal((await notionTasks({...env,NOTION_TEAM_SOURCE:"invalid"})).state,"error");
const data=await notionTasks(env);
assert.equal(data.state,"ready");
assert.equal(calls,2);
assert.equal(data.tasks.length,1);
assert.equal(data.tasks[0].owner,"Said");
assert.equal(data.tasks[0].editor,"Aymen");
assert.equal(data.tasks[0].priority,"High");
assert.equal(JSON.stringify(data).includes("hidden"),false);
global.fetch=async()=>new Response("private",{status:429});
assert.deepEqual(await notionTasks(env),{state:"error",tasks:[]});
console.log("Workspace mapping, pagination, privacy and failure checks passed");
