import test from 'node:test';
import assert from 'node:assert/strict';
import {notifyRequest} from './notify.ts';

const channelId='123456789012345678';
const token='test-secret';
const webhook=`https://discord.com/api/webhooks/${channelId}/${token}`;
const bot={token,channelId,ownerId:'123456789012345679'};
const id='516e839a-5cf0-4cda-95aa-a15e32f769a1';

test('봇은 지정한 소유자만 멘션하고 웹훅은 멘션하지 않는다',async()=>{
  for(const target of [bot,webhook]) {
    const requests:Request[]=[];
    const result=await notifyRequest(target,'example.org',id,async (url,init)=>{
      requests.push(new Request(url,init));
      return new Response(null,{status:target===bot?200:204});
    });
    assert.equal(result,'sent');
    assert.equal(requests.length,1);
    const [req]=requests;
    assert.equal(req.url,target===bot?`https://discord.com/api/v10/channels/${channelId}/messages`:webhook);
    assert.equal(req.headers.get('Authorization'),target===bot?`Bot ${token}`:null);
    assert.equal(req.redirect,'manual');
    assert.equal(req.method,'POST');
    const payload=await req.json() as {content:string;allowed_mentions:{parse:string[];users:string[]};nonce?:string;enforce_nonce?:boolean};
    assert.deepEqual(payload.allowed_mentions,{parse:[],users:target===bot?[bot.ownerId]:[]});
    assert.equal(payload.content.includes(`<@${bot.ownerId}>`),target===bot);
    if(target===bot){
      assert.equal(payload.nonce,id.replaceAll('-','').slice(0,25));
      assert.equal(payload.enforce_nonce,true);
    }
    assert.ok(payload.content.includes('example.org')&&payload.content.includes(id));
    assert.ok(!JSON.stringify(payload).includes(token));
  }
});

test('잘못된 목적지로 전송하지 않고 실패 시 인증 정보와 응답 본문을 기록하지 않는다',async t=>{
  const errors=t.mock.method(console,'error',()=>{});
  let calls=0;
  const send=async()=>{calls++;return new Response(token,{status:429})};
  for (const invalid of [webhook+'?x=1',webhook.replace('discord.com','discord.com.example.org'),{token,channelId:'invalid'}])
    await notifyRequest(invalid,'example.org',id,send);
  assert.equal(calls,0);
  assert.equal(await notifyRequest(bot,'example.org',id,send),'http-429');
  assert.equal(await notifyRequest(bot,'example.org',id,async()=>Response.redirect('https://example.org')),'http-302');
  assert.equal(await notifyRequest(webhook,'example.org',id,async()=>{throw Error(webhook)}),'network');
  assert.equal(calls,1);
  const log=JSON.stringify(errors.mock.calls.map(call=>call.arguments));
  assert.ok(!log.includes(token));
});
