import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createServer, type RequestListener} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import test, {type TestContext} from 'node:test';
import {chromium} from 'playwright';
import {surveyScreens} from '../src/screen/screen-survey.ts';
import {compileScreen} from '../src/screen/screen-system.ts';
import type {Snapshot} from '../src/screen/observe-screen.ts';

async function fixture(t: TestContext, handler: RequestListener) {
  const server = createServer(handler).listen(0,'127.0.0.1');
  t.after(() => {server.close(); server.closeAllConnections()});
  await once(server,'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  return `http://127.0.0.1:${addr.port}`;
}
const html = {'content-type':'text/html; charset=utf-8'};

test('분기별 하위 경로와 중복 화면의 링크까지 따라가되, 순환·앵커·추적 쿼리는 다시 방문하지 않는다', async t => {
  const visits: string[] = [];
  const origin = await fixture(t,(req,res) => {
    const path = req.url!;
    visits.push(path);
    res.writeHead(200,html);
    if (path === '/') return res.end(`<h1>시작</h1><a href="/a?utm_source=ignored">왼쪽</a><a href="/b">오른쪽</a>
      <a href="/a#section">반복</a><aside data-ad-slot="1"><a href="/ads">광고</a></aside>`);
    if (path === '/a' || path === '/b') return res.end(`<a href="${path}/level">같은 화면</a>`);
    if (path.endsWith('/level')) return res.end(`<h2>${path}</h2><div id="host"></div>
      <script>host.attachShadow({mode:'open'}).innerHTML='<a href="${path}/end">하위</a>'</script>`);
    res.end(`<button>${path}</button><a href="/">처음으로</a>`);
  });
  const snapshot = await surveyScreens([origin],{hideAds:true});
  assert.deepEqual(visits,['/','/a','/b','/a/level','/b/level','/a/level/end','/b/level/end']);
  const pages = snapshot.survey!.pages;
  assert.deepEqual(pages.map(p=>p.from),[undefined,0,0,1,2,3,4]);
  assert.equal(pages[2].result,'duplicate');
  assert.equal(pages[2].screen,pages[1].screen);
  assert.deepEqual(snapshot.adExclusions,[1,0,0,0,0,0]);
  assert.ok(snapshot.variants.some(v=>v.screen===5 && v.role==='button'));
  compileScreen(snapshot);
});

test('쿼리·해시 경로는 구별하되 인증·명령·개인정보·외부 요청과 리디렉션은 차단하고 실패 후에도 진행한다', async t=>{
  const requests: string[]=[];
  const other = await fixture(t,(_,res)=>{requests.push('external'); res.end()});
  const origin = await fixture(t,(req,res)=>{
    const path = req.url!;
    requests.push(path);
    if(path==='/away'||path==='/jump'||path==='/next'){
      res.writeHead(302,{location:path==='/away'?other:path==='/jump'?'/next':'/done'});return res.end();
    }
    if(path==='/')return res.writeHead(200,html).end(`<h1>공개</h1>
      <a href="${other}/">외부</a><a href="/away">외부로 이동</a><a href="/jump">내부로 이동</a>
      <a href="/done">최종 경로</a><a href="/error">실패</a><a href="/login">로그인</a>
      <a href="/logout">종료</a><a href="/%64elete">삭제</a><a href="/a?token=secretKey">권한</a>
      <a href="/files.pdf">파일</a><a href="/users/test%40example.org">프로필</a>
      <a href="/go" download>다운로드</a><a rel="nofollow" href="/skip">건너뛰기</a>
      <form action="/action"><button>신청</button></form><script>fetch('/send',{method:'POST'})</script>
      <a href="/list?q=redCode">첫째</a><a href="/list?q=greenCode">둘째</a>
      <a href="/app#/inbox?filter=privateValue">수신함</a><a href="/app#!/sent">보냄</a>
      <a href="/reflect?q=hiddenValue">검색</a>`);
    if(path==='/error')return res.writeHead(503,html).end('unavailable');
    if(path==='/login')return res.writeHead(200,html).end('<input type="password"><a href="/behind">개인</a>');
    if(path.startsWith('/reflect'))return res.writeHead(200,html).end('<button>hiddenValue</button>');
    res.writeHead(200,html).end(`<h1>${path.includes('red')?'빨강':path.includes('green')?'초록':'공개 글'}</h1>
      <script>if(location.hash)document.querySelector('h1').textContent=location.hash.includes('sent')?'발신':'수신'</script>`);
  });
  await assert.rejects(surveyScreens([origin,other]),/같은 출처/);
  await assert.rejects(surveyScreens([origin],{maxScreens:0}),/양의 정수/);
  await assert.rejects(surveyScreens([origin],{states:[{name:'/?token=private',snapshot:{} as Snapshot}]}),/상태 이름/);
  const snapshot=await surveyScreens([origin],{labels:true});
  const pages=snapshot.survey!.pages;
  assert.deepEqual(requests,['/','/away','/jump','/next','/done','/error','/login','/list?q=redCode','/list?q=greenCode','/app','/app','/reflect?q=hiddenValue']);
  assert.equal(pages.find(p=>p.name==='/error')?.reason,'HTTP 503');
  assert.equal(pages.find(p=>p.name==='/done')?.result,'duplicate');
  for(const path of ['/login','/away','/logout','/%64elete','/a?…','/files.pdf','/reflect?…'])
    assert.equal(pages.find(p=>p.name===path)?.result,'skipped',path);
  assert.deepEqual(snapshot.screens?.slice(-4),['/list?…','/list?… (2)','/app#/inbox?…','/app#!/sent']);
  assert.doesNotMatch(JSON.stringify(snapshot),/redCode|greenCode|privateValue|secretKey|hiddenValue|example\.org/);
});

test('listed는 지정한 실제 경로만 열고 한도와 수동 상태를 별도로 기록한다',async t=>{
  const paths:string[]=[];
  const origin=await fixture(t,(req,res)=>{
    paths.push(req.url!);res.writeHead(200,html).end(`<button>${req.url}</button><a href="/child">열기</a>`);
  });
  const snapshot=await surveyScreens([origin],{scope:'listed',routes:['/hidden','/hidden','/later'],maxScreens:2});
  assert.deepEqual(paths,['/','/hidden']);
  assert.deepEqual(snapshot.survey!.pages.map(p=>p.result),['captured','captured','pending']);
  assert.match(snapshot.survey!.pages[2].reason!,/한도/);
  snapshot.survey!.pages[1].from=1;
  assert.throws(()=>compileScreen(snapshot),/조사 범위/);
});

test('CLI 경로 파일과 수동 상태를 저장한 뒤 실제 보드에서 다시 열고 출처와 역할을 필터링한다',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'gyol-survey-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const origin=await fixture(t,(req,res)=>{
    res.writeHead(200,html).end(req.url==='/'?'<a href="/child">다음</a>':'<button>확인</button>');
  });
  const file=join(dir,'screens.json'),routes=join(dir,'routes.txt'),state=join(dir,'state.json');
  writeFileSync(routes,'\r\n /unlinked \r\n');
  writeFileSync(state,JSON.stringify({schema:'screen-styles/1',project:'테스트',viewport:[1365,900],groups:[],variants:[{role:'input',style:{color:'red'},count:1}]}));
  async function start(args:string[]){
    const child=spawn(process.execPath,['src/review/review.ts',...args,'--out',dir,'--no-open','--port','0'],{stdio:['ignore','pipe','pipe']});
    t.after(()=>{child.kill()});
    let error='';child.stderr.on('data',chunk=>error+=chunk);
    for await(const line of createInterface({input:child.stdout})){
      const match=line.match(/검토 보드: (http:\/\/127\.0\.0\.1:\d+\/)/);
      if(match)return match[1];
    }
    throw Error(error);
  }
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage();page.setDefaultTimeout(5000);
  await page.goto(await start(['--url',origin,'--routes',routes,'--screen',`오류 상태=${state}`,'--max-screens','2']));
  const snapshot:Snapshot=JSON.parse(readFileSync(file,'utf8'));
  assert.deepEqual(snapshot.screens,['/','/unlinked','오류 상태']);
  assert.equal(snapshot.survey!.pages[2].result,'pending');
  assert.match(await page.locator('#survey').innerText(),/일부 미확인/);
  await page.goto(await start([file]));
  assert.match(await page.locator('#survey').innerText(),/수동 상태/);
  await page.selectOption('#inventorySource',{label:'/unlinked'});
  await page.fill('#inventorySearch','버튼');
  await page.locator('.inventory-card').first().click();
  assert.match(await page.innerText('#inventoryMeta'),/unlinked/);
  await page.keyboard.press('Escape');
  await page.selectOption('#inventorySource',{label:'오류 상태'});
  assert.equal(await page.locator('.inventory-card').count(),0);
  await page.fill('#inventorySearch','입력');
  assert.ok(await page.locator('.inventory-card').count());
  await page.setViewportSize({width:375,height:780});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const generated=spawnSync(process.execPath,['src/screen/screen-system.ts',file,dir],{encoding:'utf8'});
  assert.equal(generated.status,0,generated.stderr);
  for(const name of ['current','inventory','system'])assert.deepEqual(JSON.parse(readFileSync(join(dir,name+'.json'),'utf8')).survey,snapshot.survey);
});
