import {SignJWT,importPKCS8} from "jose";
import {z} from "zod";
export type Sources=Partial<Record<"GOOGLE_REPORTING_JSON"|"TEAM_NOTION_PAGE"|"GOOGLE_CLIENT_ID"|"GOOGLE_CLIENT_SECRET"|"GOOGLE_REFRESH_TOKEN"|"TEAM_FOLDER"|"TEAM_CALENDAR"|"TEAM_LABEL"|"GA4_PROPERTY"|"GTM_CONTAINER_PATH"|"SEARCH_PROPERTY"|"BREVO_API_KEY",string>>;
type Line={label:string;value:string;href?:string};
export type Panel={synced?:string;issue?:string;notionPage?:string;link?:string;name:string;state:"snapshot"|"authorization"|"ready"|"off"|"error";lines:Line[]};
const str=z.string(),num=z.number();
const date=(offset:number)=>new Date(Date.now()-offset*86400000).toISOString().slice(0,10);
const digits=(id:string)=>z.string().regex(/^\d+$/).parse(id);

class ProviderError extends Error {
 status:number;
 constructor(status:number){super("Provider request failed");this.status=status}
}
async function request(url:string,init:RequestInit){
 const r=await fetch(url,{...init,signal:AbortSignal.timeout(8000),redirect:"manual"});
 if(!r.ok)throw new ProviderError(r.status);
 if(r.status===204&&url.startsWith("https://api.brevo.com/v3/emailCampaigns?"))return {campaigns:[]};
 return r.json();
}
async function reportingAccess(raw:string){
 const credentials=z.object({type:z.literal("service_account"),client_email:str.email().endsWith(".iam.gserviceaccount.com"),private_key:str.min(1)}).parse(JSON.parse(raw));
 const endpoint="https://oauth2.googleapis.com/token";
 const scope=["analytics.readonly","webmasters.readonly","tagmanager.readonly"].map(x=>"https://www.googleapis.com/auth/"+x).join(" ");
 const key=await importPKCS8(credentials.private_key,"RS256");
 const assertion=await new SignJWT({scope}).setProtectedHeader({alg:"RS256",typ:"JWT"})
  .setIssuer(credentials.client_email).setAudience(endpoint).setIssuedAt().setExpirationTime("5m").sign(key);
 const body=new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion});
 const data=await request(endpoint,{method:"POST",body});
 return z.object({access_token:str.min(1)}).parse(data).access_token;
}
async function access(e:Sources){
 if(!e.GOOGLE_CLIENT_ID||!e.GOOGLE_CLIENT_SECRET||!e.GOOGLE_REFRESH_TOKEN)throw Error();
 const body=new URLSearchParams({client_id:e.GOOGLE_CLIENT_ID,client_secret:e.GOOGLE_CLIENT_SECRET,
  refresh_token:e.GOOGLE_REFRESH_TOKEN,grant_type:"refresh_token"});
 const result=await request("https://oauth2.googleapis.com/token",{method:"POST",body});
 return z.object({access_token:str.min(1)}).parse(result).access_token;
}
export async function panels(e:Sources,marketing:boolean):Promise<Panel[]>{
 let auth:Promise<string>|undefined;
 async function google(url:string,body?:unknown){
  const token=await(auth??=(marketing&&e.GOOGLE_REPORTING_JSON?reportingAccess(e.GOOGLE_REPORTING_JSON):access(e)));
  return request(url,{headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
   method:body?"POST":"GET",body:JSON.stringify(body)});
 }
 async function read(name:string,id:string|undefined,load:(v:string)=>Promise<Line[]>):Promise<Panel>{
  if(!id)return {name,state:"off",lines:[]};
  if(marketing&&name!=="Brevo"&&!e.GOOGLE_REPORTING_JSON&&!(e.GOOGLE_CLIENT_ID&&e.GOOGLE_CLIENT_SECRET&&e.GOOGLE_REFRESH_TOKEN))return {name,state:"authorization",lines:[]};
  try{return {name,state:"ready",lines:await load(id)}}
  catch(err){
   const issue=err instanceof ProviderError?"HTTP "+err.status:err instanceof z.ZodError||err instanceof SyntaxError?"Format":err instanceof Error&&err.name==="TimeoutError"?"Timeout":"Network";
   return {name,state:"error",issue,lines:[]};
  }
 }
 if(!marketing){
 const shared=await Promise.all([
  read("Google Drive",e.TEAM_FOLDER,async id=>{
   if(!/^[a-zA-Z0-9_-]+$/.test(id))throw Error();
   const q=new URLSearchParams({q:"'"+id+"' in parents and trashed=false",orderBy:"modifiedTime desc",pageSize:"8",
    fields:"files(id,name,modifiedTime)",supportsAllDrives:"true",includeItemsFromAllDrives:"true"});
   const data=await google("https://www.googleapis.com/drive/v3/files?"+q);
   return z.object({files:z.array(z.object({id:str,name:str,modifiedTime:str}))}).parse(data).files.map(f=>({
    label:f.name,value:f.modifiedTime.slice(0,10),href:"https://drive.google.com/open?id="+encodeURIComponent(f.id)}));
  }),
  read("Google Calendar",e.TEAM_CALENDAR,async id=>{
   if(id==="primary")throw Error();
   const q=new URLSearchParams({timeMin:new Date().toISOString(),singleEvents:"true",orderBy:"startTime",maxResults:"8",fields:"items(summary,start,visibility)"});
   const data=await google("https://www.googleapis.com/calendar/v3/calendars/"+encodeURIComponent(id)+"/events?"+q);
   return z.object({items:z.array(z.object({summary:str.optional(),visibility:str.optional(),start:z.object({date:str.optional(),dateTime:str.optional()})}))})
    .parse(data).items.filter(x=>!["private","confidential"].includes(x.visibility??"")).map(x=>({label:x.summary??"—",value:x.start.date??x.start.dateTime??""}));
  }),
  read("Gmail",e.TEAM_LABEL,async id=>{
   if(!/^Label_\d+$/.test(id))throw Error();
   const data=z.object({messagesUnread:num,messagesTotal:num}).parse(await google("https://gmail.googleapis.com/gmail/v1/users/me/labels/"+id));
   return [{label:"Unread",value:String(data.messagesUnread)},{label:"Messages",value:String(data.messagesTotal)}];
  })
 ]);
 const folder=e.TEAM_FOLDER;
 if(folder&&/^[A-Za-z0-9_-]{10,128}$/.test(folder)){
  shared[0].link="https://drive.google.com/drive/folders/"+folder;
  if(!e.GOOGLE_REFRESH_TOKEN&&!e.GOOGLE_CLIENT_SECRET&&!e.GOOGLE_CLIENT_ID)shared[0].state="off";
 }
 if(e.TEAM_NOTION_PAGE&&/^[a-f0-9]{32}$/i.test(e.TEAM_NOTION_PAGE)){
  shared[0].notionPage="https://www.notion.so/"+e.TEAM_NOTION_PAGE;
 }
 return shared;
 }
 const reports=await Promise.all([
  read("Google Analytics · 7d",e.GA4_PROPERTY,async id=>{
   const names=["activeUsers","sessions","keyEvents"];
   const data=await google("https://analyticsdata.googleapis.com/v1beta/properties/"+digits(id)+":runReport",
    {dateRanges:[{startDate:"7daysAgo",endDate:"yesterday"}],metrics:names.map(name=>({name}))});
   const rows=z.object({rows:z.array(z.object({metricValues:z.array(z.object({value:str}))})).optional()}).parse(data).rows;
   return rows?.length?["Active users","Sessions","Key events"].map((label,i)=>({label,value:rows[0].metricValues[i].value})):[];
  }),
  read("Search Console · 7d",e.SEARCH_PROPERTY,async id=>{
   const data=await google("https://www.googleapis.com/webmasters/v3/sites/"+encodeURIComponent(id)+"/searchAnalytics/query",{startDate:date(9),endDate:date(3)});
   const row=z.object({rows:z.array(z.object({clicks:num,impressions:num,ctr:num})).optional()}).parse(data).rows?.[0];
   return row?[{label:"Clicks",value:String(row.clicks)},{label:"Impressions",value:String(row.impressions)},{label:"CTR",value:(row.ctr*100).toFixed(1)+"%"}]:[];
  }),
  read("Tag Manager",e.GTM_CONTAINER_PATH,async path=>{
   if(!/^accounts\/\d+\/containers\/\d+$/.test(path))throw Error();
   const data=z.object({containerVersionId:str,tag:z.array(z.unknown()).optional(),trigger:z.array(z.unknown()).optional()})
    .parse(await google("https://tagmanager.googleapis.com/tagmanager/v2/"+path+"/versions:live"));
   return [{label:"Live version",value:data.containerVersionId},{label:"Tags",value:String(data.tag?.length??0)},{label:"Triggers",value:String(data.trigger?.length??0)}];
  }),
  read("Brevo",e.BREVO_API_KEY,async key=>{
   const data=await request("https://api.brevo.com/v3/emailCampaigns?status=sent&limit=5&sort=desc",{headers:{"api-key":key.trim(),"Accept":"application/json"}});
   const stats=z.object({delivered:num,uniqueClicks:num});
   return z.object({campaigns:z.array(z.object({name:str,statistics:z.object({globalStats:stats.nullish()}).nullish()}))}).parse(data).campaigns.map(x=>{
    const s=x.statistics?.globalStats;
    return {label:x.name,value:s?s.uniqueClicks+" / "+s.delivered:"—"};
   });
  })
 ]);

 if(e.GA4_PROPERTY&&/^\d+$/.test(e.GA4_PROPERTY))reports[0].link="https://analytics.google.com/analytics/web/#/p"+e.GA4_PROPERTY+"/reports/intelligenthome";
 if(e.SEARCH_PROPERTY)reports[1].link="https://search.google.com/search-console?resource_id="+encodeURIComponent(e.SEARCH_PROPERTY);
 if(e.GTM_CONTAINER_PATH&&/^accounts\/\d+\/containers\/\d+$/.test(e.GTM_CONTAINER_PATH))reports[2].link="https://tagmanager.google.com/#/container/"+e.GTM_CONTAINER_PATH;
 reports[3].link="https://app.brevo.com/";
 return reports;
}
