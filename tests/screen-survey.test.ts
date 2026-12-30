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
import {compileScreen, renderBoard} from '../src/screen/screen-system.ts';
import {captureViewport} from '../src/screen/capture-screen.ts';
import {evaluateDiscovery, snapshotEvidence} from '../src/review/domain-eval.ts';
import {discoveryReport} from '../src/review/discovery-report.ts';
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

test('즉시 교체·제거되는 자식 문서가 본문 수집을 중단하거나 새 프레임으로 요청을 보내지 않는다',async t=>{
  const requests:string[]=[];
  const other=await fixture(t,(_,res)=>{requests.push('외부');res.end()});
  const origin=await fixture(t,(req,res)=>{
    requests.push(req.url!);
    res.writeHead(200,html);
    if(req.url==='/next')return res.end('<h1>도착</h1>');
    res.end(`<h1>시작</h1><a href="/next">연결</a>
      <iframe src="/first"></iframe><iframe src="/second"></iframe>
      <script>
        const [replace,remove]=document.querySelectorAll('iframe');
        replace.src='/next-frame';
        replace.src='${other}/replacement';
        remove.remove();
      </script>`);
  });
  const shot=await surveyScreens([origin]);
  assert.deepEqual(requests,['/','/next']);
  assert.deepEqual(shot.screens,['/','/next']);
  assert(shot.variants.some(v=>v.screen===0 && v.role==='link' && v.image));
});

test('사람 확인 화면은 링크도 따라가지 않고, 빈 문서와 정상 빈 결과를 구별해 미수집 사유를 남긴다', async t => {
  const visited:string[]=[];
  const origin=await fixture(t,(req,res)=>{
    const path=req.url!;
    visited.push(path);
    res.writeHead(200,html);
    if(path==='/empty')return res.end('<main></main>');
    if(path==='/no-results')return res.end(`<h1 hidden>사람 확인</h1><main><h1>검색 결과가 없습니다</h1>
      <a href="/guide">사람인지 확인해 주세요</a></main>`);
    if(path==='/guide')return res.end('<main><h1>Human verification</h1><p>About this feature</p></main>');
    const check=path==='/en'?`<h1>Human verification</h1><button>Confirm you're human</button>`:
      `<h1>인간 확인</h1><p>계속하려면 인간임을 확인해 주세요.</p>`;
    res.end(`<nav><a href="/unrelated">메뉴</a></nav><main>${check}</main>`);
  });
  await assert.rejects(surveyScreens([origin],{routes:['/en','/empty','/more'],maxScreens:3}),
    /수집된 화면이 없습니다.*경로 4개.*사람 확인이 필요한 화면 2건.*캡처할 영역.*방문 한도/);
  assert.deepEqual(visited,['/','/en','/empty']);
  const shot=await surveyScreens([origin],{routes:['/no-results']});
  assert.deepEqual(visited.slice(3),['/','/no-results','/guide']);
  assert.deepEqual(shot.survey!.pages.map(p=>p.result),['skipped','captured','captured']);
  assert.equal(shot.survey!.pages[0].reason,'사람 확인이 필요한 화면');
  assert.deepEqual(shot.screens,['/no-results','/guide']);
});

test('정적 연락처는 문구·이미지를 남기지 않고 하위 경로를 조사하되 입력값과 로그인 뒤는 제외한다', async t => {
  const visits: string[] = [];
  const origin = await fixture(t, (req, res) => {
    visits.push(req.url!);
    res.writeHead(200, html);
    if (req.url === '/') return res.end(`<footer>help@example.org</footer><button>숨길 문구</button>
      <span>2026-11-20~2026-12-12</span>
      <a href="/form">공개 양식</a><a href="/account">입력값</a><a href="/gate">로그인</a>`);
    if (req.url === '/form') return res.end(`<input placeholder="010-0000-0000"><a href="/info">다음 화면</a>`);
    if (req.url === '/info') return res.end('<button>일반 공개 화면</button>');
    res.end(`<p>help@example.org</p><input ${req.url === '/account' ? 'value="user@example.org"' : 'type="password"'}>
      <a href="/private">뒤로</a>`);
  });
  const snapshot = await surveyScreens([origin], { labels: true });
  const pages = snapshot.survey!.pages;
  assert.deepEqual(visits, ['/', '/form', '/account', '/gate', '/info']);
  assert.deepEqual(pages.filter(p => p.structureOnly).map(p => p.name), ['/', '/form']);
  assert.deepEqual(pages.filter(p => p.result === 'skipped').map(p => p.name), ['/account', '/gate']);
  assert.equal(pages.at(-1)?.from, 1);
  assert(snapshot.domainRegions?.some(r => r.screen === 0 && r.signals.includes('dateRange')));
  assert(![...snapshot.variants, ...snapshot.groups, ...(snapshot.pieces ?? []), ...(snapshot.domainCrops ?? [])]
    .some(v => v.screen !== 2 && v.image));
  assert(snapshot.variants.some(v => v.screen === 2 && v.image));
  assert.doesNotMatch(JSON.stringify(snapshot), /example\.org|010-0000|숨길 문구|다음 화면/);
  compileScreen(snapshot);
  const pictured=snapshot.variants.find(v=>v.image)!;
  assert.throws(()=>compileScreen({...snapshot,variants:[...snapshot.variants,{...pictured,screen:0}]}),/수집 범위/);
  const link=snapshot.variants.findIndex(v=>v.role==='link'&&v.screen===0);
  const button=snapshot.variants.findIndex(v=>v.role==='button'&&v.screen===0);
  assert.throws(()=>compileScreen({...snapshot,groups:[{parts:[link,button],screen:0,count:1,family:1,
    kind:'navigation',align:'left',links:[{part:0,action:'internal',current:false,newWindow:false,selected:false,
      disabled:false,marker:false,icon:false,samePath:false,label:'보호할 링크'}]}]}),/구조만.*링크 문구/);
});

test('쿼리가 미선택 선택지의 내부 값에만 있으면 구조만 읽고 선택된 값이나 본문에 노출되면 제외한다', async t => {
  const origin = await fixture(t, (req, res) => {
    res.writeHead(200, html);
    if (req.url === '/') return res.end(`<a href="/choice?field=privateOption">분야</a>
      <a href="/chosen?field=privateOption">선택됨</a><a href="/text?field=privateOption">본문</a>`);
    const selected = req.url!.startsWith('/chosen');
    res.end(`<label><input type="checkbox" value="privateOption" ${selected ? 'checked' : 'disabled'}>분야</label>
      ${req.url!.startsWith('/text') ? '<p>privateOption</p>' : ''}`);
  });
  const snapshot = await surveyScreens([origin]);
  const [, choice, chosen, text] = snapshot.survey!.pages;
  assert.equal(choice.structureOnly, true);
  assert(snapshot.variants.some(v => v.screen === choice.screen && v.role === 'checkbox' && !v.image));
  assert.deepEqual([chosen.result, text.result], ['skipped', 'skipped']);
  assert.doesNotMatch(JSON.stringify(snapshot), /privateOption/);
});

test('같은 경로를 다른 폭으로 조사할 때 반응형 콘텐츠를 실제로 관찰하고 수동 상태를 잘못 합치지 않는다', async t => {
  const origin = await fixture(t, (_,res) => res.writeHead(200,html).end(`<style>
    .narrow{display:none}@media(max-width:480px){.narrow{display:block}.wide{display:none}}
  </style><div class="narrow"><label><input type="checkbox">휴대 화면</label></div>
  <div class="wide"><button>데스크톱</button></div>`));
  const shot = await surveyScreens([origin], { viewport:'390x844', scope:'listed' });
  assert.deepEqual(shot.viewport,[390,844]);
  assert(shot.variants.some(v=>v.role==='checkbox' && v.image));
  assert(!shot.variants.some(v=>v.role==='button'));
  assert.deepEqual(captureViewport('375×667'),{width:375,height:667});
  for (const viewport of ['-1x844','390','390x0','0x1','8193x240','390x844.5','390pxx844'])
    await assert.rejects(surveyScreens([origin],{viewport}),/viewport/);
  await assert.rejects(surveyScreens([origin],{states:[{name:'이전',snapshot:shot}]}),/뷰포트/);
  const dir=mkdtempSync(join(tmpdir(),'gyol-width-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'mobile.json');
  const child=spawn(process.execPath,['src/cli/hwamyeon-gyeol.ts','capture',origin,'--out',file,'--viewport','360x720'],{stdio:'ignore'});
  assert.equal((await once(child,'close'))[0],0);
  const direct:Snapshot=JSON.parse(readFileSync(file,'utf8'));
  assert.deepEqual(direct.viewport,[360,720]);
  assert(direct.variants.some(v=>v.role==='checkbox'));
});

test('다단계 양식에서 보이는 단계만 기록하고, 숨은 다음 단계의 미리 선택한 값을 수집하지 않는다',async t=>{
  const origin=await fixture(t,(req,res)=>{
    const i=req.url?.startsWith('/later') ? 2 : 1;
    const labels=['기본 항목','분야','검토'].map((s,n)=>`<li${n+1===i?' aria-current="step"':''}>${s}</li>`).join('');
    const indicator=i===1 ? '<progress value="1" max="3"></progress>' :
      '<div role="progressbar" aria-valuenow="2" aria-valuemax="3">두 번째</div>';
    res.writeHead(200,html).end(`<main><ol>${labels}</ol><form>${indicator}<input placeholder="010-0000-0000">
      <div hidden><select><option>다음 항목</option><option ${req.url?.includes('beta')?'selected':''}>숨은 선택</option></select></div>
      <button>다음</button></form></main>`);
  });
  const shot=await surveyScreens([origin+'/?preset=alpha'],{routes:['/?preset=beta','/later'],labels:true});
  assert.deepEqual(shot.survey?.pages.map(p=>[p.screen,p.result]),[[0,'captured'],[0,'duplicate'],[1,'captured']]);
  assert.deepEqual(shot.surfaceLimits,[{step:1,total:3},{step:2,total:3}]);
  const evidence=snapshotEvidence(shot);
  assert.deepEqual(evidence.screens.map(s=>s.limit),['양식 3단계 중 1단계만 확인','양식 3단계 중 2단계만 확인']);
  const htmlDoc=renderBoard(shot,compileScreen(shot)).html;
  assert.doesNotMatch(JSON.stringify(shot)+htmlDoc,/preset=|숨은 선택|010-0000/);
  assert.match(htmlDoc,/구성 중복.*?양식 3단계 중 1단계만 확인/s);
  for (const bad of [{step:0,total:3},{step:4,total:3},{step:2,total:2.5},{step:1,total:2,value:'비공개'}])
    assert.throws(()=>compileScreen({...shot,surfaceLimits:[bad,null]}),/양식 단계/);
});

test('열린 모달과 로딩·오류 화면은 배경을 과업으로 집계하지 않으며 제한 경로만 찾아 이동할 수 있다', async t => {
  const paths:string[]=[];
  const origin=await fixture(t,(req,res)=>{
    paths.push(req.url!);
    res.writeHead(200,html);
    const blocked = `<div><a href="/ok">다음</a><table><tr><td>숨길 값</td><td>100원</td></tr>
      <tr><td>금액</td><td>200원</td></tr></table><p style="margin-top:1800px">2021-05-01~2021-05-11</p></div>`;
    const cover = 'position:fixed;inset:0;background:white;z-index:10';
    if (req.url==='/') return res.end(`${blocked}<div role="dialog" aria-modal="true" style="${cover}">
      <button onclick="fetch('/accept')">선택</button></div>`);
    if (req.url==='/waiting') return res.end(`${blocked}<div style="height:0;overflow:hidden">
      <div style="${cover}"><div><div>로딩중입니다.</div></div></div></div>`);
    if (req.url==='/failure') return res.end(`<main style="min-height:90vh"><h1>Service temporarily unavailable</h1><p>안내</p></main>`);
    res.end(`<div aria-modal="true" role="dialog" hidden><button>닫힘</button></div>
      <div role="dialog" aria-modal="false"><h2>알림</h2></div>
      <span class="error">입력 오류</span><input type="range"><a href="/ok">링크</a>`);
  });
  const limits:unknown[]=[];
  const shot=await surveyScreens([origin],{routes:['/waiting','/failure'],viewport:'390x844',
    report:(_,limit)=>limits.push(limit)});
  assert.deepEqual(paths,['/','/waiting','/failure','/ok']);
  assert.deepEqual(shot.surfaceLimits,['dialog','loading','error',null]);
  assert.deepEqual(limits,shot.surfaceLimits);
  assert(shot.variants.some(v=>v.screen===0 && v.role==='button'));
  assert(shot.variants.some(v=>v.screen===1 && v.role==='notice' && v.image));
  assert(shot.variants.some(v=>v.screen===3 && v.role==='slider'));
  assert(!shot.variants.some(v=>v.screen!==3 && ['link','table','cell'].includes(v.role)));
  assert(!shot.transitionTargets?.some(target=>target.kind==='comparison'));
  assert(!shot.domainRegions?.some(r=>r.signals.includes('matrix')||r.signals.includes('dateRange')));
  assert.throws(()=>compileScreen({...shot,surfaceLimits:['dialog']}),/전경/);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:375,height:780}});
  page.setDefaultTimeout(3500);
  await page.setContent(renderBoard(shot,compileScreen(shot)).html);
  assert.match(await page.locator('#survey').innerText(),/열린 대화상자만 확인.*로딩 표시만 확인.*오류 안내만 확인/s);
  await page.getByLabel(/미확인·제한/).check();
  assert.equal(await page.locator('#survey li:visible').count(),3);
  await page.locator('#inventorySearch').fill('슬라이더');
  await page.getByRole('button',{name:'1번 경로 · 화면 1 구성 보기'}).press('Enter');
  assert.equal(await page.locator('#inventorySource').inputValue(),'0');
  assert.equal(await page.locator('#inventorySearch').inputValue(),'');
  assert.doesNotMatch(await page.locator('#inventoryGrid').innerText(),/슬라이더/);
  assert.match(await page.locator('#inventoryGrid').innerText(),/버튼/);
  const data=snapshotEvidence(shot);
  assert.equal(data.screens[0].limit,'열린 대화상자만 확인');
  const manual=evaluateDiscovery(data,[],undefined,'inspect');
  assert('readings' in manual);
  await page.setContent(discoveryReport(manual,shot));
  assert.equal(await page.locator('#screens button').count(),4);
  assert.match(await page.locator('#heading').innerText(),/열린 대화상자만 확인/);
  await page.locator('#filter').selectOption('관찰 제한');
  assert.equal(await page.locator('#screens button').count(),3);
  await page.locator('#screens button').nth(1).click();
  assert.equal(await page.locator('#route').innerText(),'/waiting');
  assert.match(await page.locator('#heading').innerText(),/로딩 표시만 확인/);
  assert.doesNotMatch(JSON.stringify(data),/waiting|failure/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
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
    const child=spawn(process.execPath,['src/cli/hwamyeon-gyeol.ts','review',...args,'--out',dir,'--no-open','--port','0'],{stdio:['ignore','pipe','pipe']});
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
  const generated=spawnSync(process.execPath,['src/cli/hwamyeon-gyeol.ts','review',file,'--static','--out',dir],{encoding:'utf8'});
  assert.equal(generated.status,0,generated.stderr);
  for(const name of ['current','inventory','system'])assert.deepEqual(JSON.parse(readFileSync(join(dir,name+'.json'),'utf8')).survey,snapshot.survey);
  const cli=['src/cli/hwamyeon-gyeol.ts','review','--static','--out',dir];
  const missing=spawnSync(process.execPath,cli,{encoding:'utf8'});
  assert.equal(missing.status,2);
  const conflict=spawnSync(process.execPath,[...cli,file,'--no-open'],{encoding:'utf8'});
  assert.equal(conflict.status,2);
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),snapshot);
});
