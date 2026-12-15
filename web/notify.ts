type Destination = string | {token:string;channelId:string};
type Send = (url:string, init:RequestInit)=>Promise<Response>;

// Discord failures must never undo an accepted request or expose the secret URL in logs.
export async function notifyRequest(target:Destination, host:string, id:string, send:Send=fetch):Promise<void> {
  const headers:Record<string,string>={'Content-Type':'application/json','User-Agent':'DiscordBot (https://gyol.ethansup.net, 1.0)'};
  let endpoint:string;
  if (typeof target==='string') {
    if (!/^https:\/\/discord\.com\/api\/(?:v10\/)?webhooks\/\d{17,20}\/[\w.-]+$/.test(target)) {
      console.error('Invalid Discord webhook configuration');
      return;
    }
    endpoint=target;
  } else {
    if (!/^\d{17,20}$/.test(target.channelId) || !target.token.trim()) {
      console.error('Invalid Discord bot configuration');
      return;
    }
    endpoint=`https://discord.com/api/v10/channels/${target.channelId}/messages`;
    headers.Authorization=`Bot ${target.token}`;
  }
  try {
    const response=await send(endpoint,{
      method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(5000),
      body:JSON.stringify({content:`화면결 · 새 분석 신청\n도메인: ${host}\n접수 번호: ${id}`,allowed_mentions:{parse:[]}}),
    });
    if (!response.ok) console.error('Discord notification rejected',response.status);
  } catch {
    console.error('Discord notification delivery failed');
  }
}
