import type {D1Database,Response as WorkerResponse} from '@cloudflare/workers-types';

type Destination = string | {token:string;channelId:string;ownerId?:string};
type Send = (url:string, init:RequestInit)=>Promise<Pick<WorkerResponse,'ok'|'status'|'json'>>;

// Discord failures must never undo an accepted request or expose the secret URL in logs.
export async function notifyRequest(target:Destination, host:string, id:string, send:Send=fetch):Promise<string> {
  const headers:Record<string,string>={'Content-Type':'application/json','User-Agent':'DiscordBot (https://gyol.ethansup.net, 1.0)'};
  let endpoint:string;
  if (typeof target==='string') {
    if (!/^https:\/\/discord\.com\/api\/(?:v10\/)?webhooks\/\d{17,20}\/[\w.-]+$/.test(target)) {
      return 'invalid-webhook';
    }
    endpoint=target;
  } else {
    if (!/^\d{17,20}$/.test(target.channelId) || !target.token.trim() ||
        (target.ownerId!==undefined && !/^\d{17,20}$/.test(target.ownerId))) {
      return 'invalid-bot';
    }
    endpoint=`https://discord.com/api/v10/channels/${target.channelId}/messages`;
    headers.Authorization=`Bot ${target.token.trim()}`;
  }
  const owner=typeof target==='string'?undefined:target.ownerId;
  try {
    const response=await send(endpoint,{
      // Workers reject redirect:'error' at this compatibility date. Never follow a Location with bot credentials.
      method:'POST',headers,redirect:'manual',signal:AbortSignal.timeout(8000),
      body:JSON.stringify({
        content:`${owner?`<@${owner}> `:''}화면결 · 새 분석 신청\n도메인: ${host}\n접수 번호: ${id}`,
        allowed_mentions:{parse:[],users:owner?[owner]:[]},
        ...(typeof target==='string'?{}:{nonce:id.replaceAll('-','').slice(0,25),enforce_nonce:true}),
      }),
    });
    if (response.ok) return 'sent';
    const body=await response.json<{code?:number}>().catch(()=>null);
    return `http-${response.status}${Number.isInteger(body?.code)?`-${body!.code}`:''}`;
  } catch (error) {
    return error instanceof Error && error.name==='TimeoutError'?'timeout':'network';
  }
}

export async function deliver(db:D1Database,target:Destination|undefined,id:string) {
  // Claim before sending: a scheduled retry may overlap waitUntil.
  const job=await db.prepare(`UPDATE discord_delivery SET due=unixepoch()+120, attempts=attempts+1
    WHERE request_id=? AND due<=unixepoch() RETURNING attempts,
    (SELECT host FROM requests WHERE id=?) AS host`).bind(id,id).first<{attempts:number;host:string}>();
  if(!job)return;
  const result=target?await notifyRequest(target,job.host,id):'unconfigured';
  const retry=result!=='sent' && job.attempts<6;
  await db.prepare(`UPDATE discord_delivery SET result=?,due=CASE WHEN ? THEN unixepoch()+? ELSE NULL END
    WHERE request_id=? AND attempts=?`).bind(result,retry?1:0,60*2**job.attempts,id,job.attempts).run();
  if(result!=='sent')console.error('Discord notification failed',result,job.attempts);
}
