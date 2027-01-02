import type * as Workers from '@cloudflare/workers-types';
import {generate,publicUrl} from './generate.ts';
import {deliver} from './notify.ts';
import {page} from './page.ts';
import {cases,services,preview,catalogUrl,catalogForHost,screenName} from './library.ts';
import {feedbackKinds,feedbackViews,type Feedback} from './feedback-model.ts';
import {comparisonFiles,modelFor} from './cases/models.ts';

// Keep Worker globals local: the shared page observers also use DOM Element.
declare const Response: typeof Workers.Response;

interface Env {
 DB:Workers.D1Database;
 STUDIES:Workers.R2Bucket;
 BROWSER:Parameters<typeof generate>[0];
 SUBMIT:Workers.RateLimit;
 DISCORD_WEBHOOK_URL?:string;
 DISCORD_BOT_TOKEN?:string;
 DISCORD_CHANNEL_ID?:string;
 DISCORD_OWNER_ID?:string;
}
function destination(env:Env) {
 const {DISCORD_BOT_TOKEN:token,DISCORD_CHANNEL_ID:channelId,DISCORD_OWNER_ID:ownerId}=env;
 return token&&channelId?{token,channelId,ownerId}:env.DISCORD_WEBHOOK_URL;
}
async function sendDue(env:Env){
 const due=await env.DB.prepare('SELECT request_id FROM discord_delivery WHERE due<=unixepoch() ORDER BY due LIMIT 5').all<{request_id:string}>();
 const target=destination(env);
 for(const row of due.results)await deliver(env.DB,target,row.request_id);
 return due.results.length;
}
function json(data:unknown,status=200){
 return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
async function owner(request:Workers.Request,db:Workers.D1Database){
 const token=request.headers.get('Authorization')?.match(/^Bearer ([\da-f]{64})$/)?.[1];
 if(!token)return false;
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
 const digest=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
 return !!await db.prepare('SELECT 1 FROM admins WHERE digest=? AND expires>unixepoch()').bind(digest).first();
}
const idPattern='([a-f0-9-]{36})';
const item=new RegExp(`^/api/requests/${idPattern}$`);
const action=new RegExp(`^/api/admin/${idPattern}/(approve|reject|publish|withdraw)$`);
const missing=()=>json({error:'요청을 찾을 수 없습니다.'},404);
const conflict=()=>json({error:'이미 처리 중이거나 상태가 바뀌었습니다. 다시 확인하세요.'},409);

// HEAD and a failed GET condition return metadata; only a matching GET has a stream.
function readStudy(bucket:Workers.R2Bucket,key:string,request:Workers.Request):Promise<Workers.R2Object|Workers.R2ObjectBody|null>{
 return request.method==='HEAD'?bucket.head(key):bucket.get(key,{onlyIf:request.headers});
}

async function handle(request:Workers.Request,env:Env,ctx:Workers.ExecutionContext){
 const url=new URL(request.url);
 const {pathname,origin}=url;
 const {method}=request;
 const db=env.DB;
 if(method==='POST'&&(request.headers.get('origin')!==origin||request.headers.get('content-type')?.split(';')[0]!=='application/json'))return json({error:'같은 사이트에서 신청해 주세요.'},403);
 if(method==='GET'||method==='HEAD'){
   // Only public, content-addressed study inputs live under this prefix.
   if(/^\/examples\/[a-f0-9]{64}\.(json|jpg)$/.test(pathname)){
     const key=pathname.slice(1);
     const object=await readStudy(env.STUDIES,key,request);
     if(!object)return missing();
     const headers={'Content-Type':key.endsWith('.json')?'application/json':'image/jpeg',
       'Cache-Control':'public, max-age=31536000, immutable',ETag:object.httpEtag,'X-Content-Type-Options':'nosniff'};
     if('body' in object)return new Response(object.body,{headers});
     return new Response(null,{headers,status:method==='HEAD'?200:304});
   }
   if(pathname==='/components'){
     const item=cases.find(c=>c.id===url.searchParams.get('case'))??cases[0];
     return Response.redirect(origin+catalogUrl(item,modelFor(item.id,url.searchParams.get('model'))),302);
   }
   const service=services.find(s=>pathname===`/components/${s.slug}`);
   const screen=cases.find(c=>pathname===`/preview/${c.id}`);
   if(pathname==='/'||service||screen){
     const records=pathname==='/'&&method==='GET' ? (await db.prepare("SELECT id,host,updated,report FROM requests WHERE state='published' ORDER BY updated DESC LIMIT 100")
       .all<{id:string;host:string;updated:number;report:string}>()).results : [];
     return new Response(method==='HEAD'?null:screen?preview(screen,url.searchParams.get('model')):page(url,records,service),{headers:{
       'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
       'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
       'Content-Security-Policy':`default-src 'self'; img-src 'self' data:; font-src 'self' data:; ${screen||service?"media-src 'self' data:; ":''}style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors ${screen||(service&&url.searchParams.get('desktop')==='1')?"'self'":"'none'"}; form-action 'self'`
     }});
   }
   const media=pathname.match(/^\/media\/([a-z]+)\/([a-z-]+\.webp)$/);
   if(media&&cases.some(c=>c.id===media[1])&&comparisonFiles(media[1]).includes(media[2])){
     const key=media[1]+'/'+media[2];
     const file=await readStudy(env.STUDIES,key,request);
     if(!file)return missing();
     const headers={'Content-Type':'image/webp',
       'Cache-Control':url.hostname==='127.0.0.1'||url.hostname==='localhost'?'no-store':'public, max-age=3600',
       ETag:file.httpEtag,'X-Content-Type-Options':'nosniff'};
     if('body' in file)return new Response(file.body,{headers});
     return new Response(null,{headers,status:method==='HEAD'?200:304});
   }
 }
 if(pathname==='/api/feedback'&&method==='POST'){
   const length=Number(request.headers.get('content-length'));
   if(!length||length>4096)return json({error:'의견은 1,000자 이내로 작성해 주세요.'},413);
   const data=await request.json<Partial<Feedback>>().catch(()=>null);
   if(!data||!cases.some(item=>item.id===data.screen)||typeof data.view!=='string'||!Object.hasOwn(feedbackViews,data.view)||
      !data.kind||!feedbackKinds.includes(data.kind)||typeof data.note!=='string'||!data.note.trim()||data.note.length>1000)
     return json({error:'대상 화면과 의견을 확인해 주세요.'},400);
   const quota=await env.SUBMIT.limit({key:`feedback:${request.headers.get('cf-connecting-ip')??'local'}`});
   if(!quota.success)return json({error:'잠시 후 다시 시도해 주세요.'},429);
   await db.prepare('INSERT INTO feedback(screen,view,kind,note) VALUES(?,?,?,?)')
     .bind(data.screen,data.view,data.kind,data.note.trim()).run();
   return json({received:true},201);
 }
 if(pathname==='/api/requests'&&method==='POST'){
   const quota=await env.SUBMIT.limit({key:request.headers.get('cf-connecting-ip')??'local'});
   if(!quota.success)return json({error:'신청이 많습니다. 1분 뒤 다시 시도하세요.'},429);
   const length=Number(request.headers.get('content-length'));
   if(!length||length>4096)return json({error:'주소와 설명을 짧게 입력하세요.'},413);
   let url:string,note:string;
   try{
    const input=await request.json<{url:string;note:string}>();
    if(typeof input.note!=='string'||input.note.length>350)throw Error();
    url=publicUrl(input.url.trim()); note=input.note.trim();
   }catch{return json({error:'로그인 정보·검색 매개변수·#이 없는 공개 HTTPS 주소와 350자 이내의 메모를 입력하세요.'},400)}
   const id=crypto.randomUUID();
   const host=new URL(url).hostname;
   await db.batch([
     db.prepare('INSERT INTO requests(id,url,host,note) VALUES(?,?,?,?)').bind(id,url,host,note),
     db.prepare('INSERT INTO discord_delivery(request_id) VALUES(?)').bind(id),
   ]);
   ctx.waitUntil(deliver(db,destination(env),id));
   return json({id,state:'pending'},201);
 }
 const receipt=pathname.match(item);
 if(receipt&&method==='GET'){
   const row=await db.prepare('SELECT state,host,created,updated,CASE WHEN state=\'published\' THEN report END AS report FROM requests WHERE id=?').bind(receipt[1]).first<{state:string;host:string;report:string|null}>();
   if (!row)return missing();
   return json({...row,report:row.report?JSON.parse(row.report):null,catalog:row.report?catalogForHost(row.host):undefined});
 }
 if(!pathname.startsWith('/api/admin'))return missing();
 if(!await owner(request,db))return json({error:'관리자 인증이 필요합니다.'},401);
 if(method==='POST'&&pathname==='/api/admin/notifications/flush')return json({due:await sendDue(env)});
 if(method==='GET'&&pathname==='/api/admin/feedback'){
   const before=Number(url.searchParams.get('before'))||Number.MAX_SAFE_INTEGER;
   const rows=await db.prepare('SELECT seq,screen,view,kind,note,created FROM feedback WHERE seq<? ORDER BY seq DESC LIMIT 30')
     .bind(before).all<Omit<Feedback,'label'>>();
   return json(rows.results.map(row=>{
     const item=cases.find(c=>c.id===row.screen);
     const label=item?row.view==='catalog'?item.name:`${item.name} · ${screenName(item)}`:row.screen;
     return {...row,label};
   }));
 }
 if(method==='GET'&&pathname==='/api/admin'){
   const cursor=new URL(request.url).searchParams.get('before')??'';
   const rows=await db.prepare('SELECT rowid AS seq,id,url,host,note,state,created,updated FROM requests WHERE rowid<? ORDER BY rowid DESC LIMIT 50').bind(Number(cursor)||Number.MAX_SAFE_INTEGER).all();
   return json(rows.results);
 }
 const inspect=pathname.match(new RegExp(`^/api/admin/${idPattern}$`));
 if(inspect&&method==='GET'){
   const row=await db.prepare('SELECT report FROM requests WHERE id=?').bind(inspect[1]).first<{report:string|null}>();
   return row?.report?json(JSON.parse(row.report)):missing();
 }
 const decision=pathname.match(action);
 if(!decision||method!=='POST')return missing();
 const [,id,op]=decision;
 if(op==='approve'){
   const locked=await db.prepare(`UPDATE requests SET state='running',updated=unixepoch() WHERE id=? AND (state IN ('pending','failed') OR (state='running' AND updated<unixepoch()-120)) RETURNING url,updated`).bind(id).first<{url:string;updated:number}>();
   if(!locked)return conflict();
   const finish=async()=>{
     try{
       const report=await generate(env.BROWSER,locked.url);
       await db.prepare("UPDATE requests SET state='ready',report=?,updated=unixepoch() WHERE id=? AND state='running' AND updated=?").bind(JSON.stringify(report),id,locked.updated).run();
     }catch{
       await db.prepare("UPDATE requests SET state='failed',updated=unixepoch() WHERE id=? AND state='running' AND updated=?").bind(id,locked.updated).run();
     }
   };
   ctx.waitUntil(finish());
   return json({state:'running'},202);
 }
 const query=op==='publish'?"UPDATE requests SET state='published',updated=unixepoch() WHERE id=? AND state='ready' AND report IS NOT NULL":op==='withdraw'?"UPDATE requests SET state='ready',updated=unixepoch() WHERE id=? AND state='published'":"UPDATE requests SET state='rejected',url='',note='',report=NULL,updated=unixepoch() WHERE id=? AND state IN ('pending','failed','ready')";
 const result=await db.prepare(query+' RETURNING state').bind(id).first();
 return result?json(result):conflict();
}
export default {
 async fetch(request,env,ctx){
   try{return await handle(request,env,ctx)}catch{return json({error:'요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.'},500)}
 },
 async scheduled(event,env){
   if(event.cron==='*/2 * * * *'){
     await sendDue(env);
     return;
   }
   await env.DB.batch([
     env.DB.prepare('DELETE FROM admins WHERE expires<=unixepoch()'),
     env.DB.prepare('DELETE FROM feedback WHERE created<unixepoch()-2592000'),
     env.DB.prepare("DELETE FROM requests WHERE state!='published' AND updated<unixepoch()-2592000"),
     env.DB.prepare("UPDATE requests SET note='',url='' WHERE state='published' AND updated<unixepoch()-2592000"),
   ]);
 }
} satisfies Workers.ExportedHandler<Env>;
