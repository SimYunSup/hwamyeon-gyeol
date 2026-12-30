import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {after,before,test,type TestContext} from 'node:test';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {chromium,type Browser} from 'playwright';
import {captureProbedPage} from '../src/screen/capture-screen.ts';
import {compileScreen} from '../src/screen/screen-system.ts';
import {surveyScreens} from '../src/screen/screen-survey.ts';
import type {Snapshot} from '../src/screen/observe-screen.ts';

let browser:Browser;
before(async()=>{browser=await chromium.launch()});
after(async()=>browser.close());
async function open(t:TestContext,html:string) {
  const p=await browser.newPage({offline:true});t.after(()=>p.close());
  await p.setContent('<!doctype html><style>input{display:block;margin:6px}</style>'+html);
  return p;
}
async function serve(t:TestContext,pages:Record<string,string>){
  const requests:string[]=[];
  const server=createServer((req,res)=>{
    const path=req.url!;
    requests.push(`${req.method} ${path}`);
    if (!Object.hasOwn(pages,path)) return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end('<!doctype html>'+pages[path]);
  }).listen(0,'127.0.0.1');
  t.after(()=>{server.close();server.closeAllConnections()});
  await once(server,'listening');
  const address=server.address();assert(address&&typeof address!=='string');
  return {url:`http://127.0.0.1:${address.port}`,requests};
}

// No hint names, ids, matching DOM order or common wrappers. The second rail
// starts at its maximum. The first pair commits on blur, not on each keystroke.
const editor=`<h1>편집기</h1><div><input type="number" min="-2" max="2" step="0.25" value="2">
  <input type="text" inputmode="decimal" role="spinbutton" value="0.52"></div>
  <div><input type="range" min="0" max="1" step="0.01" value="0.52"><input type="range" min="-2" max="2" step="0.25" value="2"></div>
  <script>
    const [n,f,r,s]=document.querySelectorAll('input');
    window.actions=[];
    r.oninput=e=>{actions.push(['r',r.value,e.isTrusted]);requestAnimationFrame(()=>requestAnimationFrame(()=>{f.value=r.value}))};
    f.onchange=e=>{actions.push(['f',f.value,e.isTrusted]);r.value=f.value};
    n.oninput=e=>{actions.push(['n',n.value,e.isTrusted]);s.value=n.value};
    s.oninput=e=>{actions.push(['s',s.value,e.isTrusted]);n.value=s.value};
  </script>`;

test('선택자 없이 최대·소수·역순·지연 반영을 조작하고 실제로 시작값까지 복구한다',async t=>{
  const p=await open(t,editor);
  const measured=await captureProbedPage(p,false,undefined);
  const results=measured.inputProbes![0]!;
  assert.equal(results.structural,0);
  assert.deepEqual(results.checks.map(c=>c.status),['verified','verified']);
  const events=await p.evaluate<[string,string,boolean][]>('actions');
  assert.deepEqual(events.map(([id])=>id).sort(),['f','n','r','s']);
  assert(events.every(([, ,trusted])=>trusted));
  assert.notEqual(events.find(([id])=>id==='r')?.[1],'0.52');
  assert(Number(events.find(([id])=>id==='s')?.[1])<2);
  assert.deepEqual(await p.locator('input').evaluateAll(ns=>ns.map(n=>(n as HTMLInputElement).value)),['2','0.52','0.52','2']);
  for(const [i,entry] of results.checks.entries()){
    const field=(await p.locator('input').nth(1-i).boundingBox())!;
    assert.equal(entry.boxes[1][1],Math.floor(field.y));
  }
  assert.equal(measured.pieces?.find(x=>x.kind==='sliderInput')?.count,2);
  assert.doesNotMatch(JSON.stringify(results),/0\.52|1\.75|spinbutton/);
  compileScreen(measured);
});

test('같은 이름·범위의 오탐과 단방향, 여럿이 따르는 값은 양방향 구현으로 제안하지 않는다',async t=>{
  const row='<div><input type="range" aria-label="굵기" min="1" max="8" value="4"><input type="number" aria-label="굵기" min="1" max="8" value="4"></div>';
  const p=await open(t,row+row+row+`<input type="number" value="4"><input type="number" readonly value="4">
    <script>const [r1,n1,r2,n2,r3,n3,copy]=document.querySelectorAll('input');
    r2.oninput=()=>n2.value=r2.value;r3.oninput=()=>n3.value=copy.value=r3.value;
    window.writes=0;n3.oninput=copy.oninput=()=>writes++;</script>`);
  const measured=await captureProbedPage(p,false,undefined);
  const results=measured.inputProbes![0]!;
  assert.equal(results.structural,3);
  assert.deepEqual(results.checks.map(c=>c.status),['independent','oneWay','ambiguous']);
  assert.equal(await p.evaluate('writes'),0);
  assert(await p.locator('input').evaluateAll(ns=>ns.every(n=>(n as HTMLInputElement).value==='4')));
  assert(!measured.pieces?.some(x=>x.kind==='sliderInput'));
  assert(!measured.domainRegions?.some(x=>x.signals.includes('sliderInput')));
});

test('조작 뒤 대상이 비활성화되어 복원하지 못하면 다른 조작을 멈추고 원본만 남긴다',async t=>{
  const p=await open(t,`<input type="range" value="5"><input type="number" value="5">
    <input type="range" value="9"><input type="number" value="9">
    <script>const [first,value,next]=document.querySelectorAll('input');
    first.oninput=()=>{value.value=first.value;first.disabled=true};window.touched=false;next.oninput=()=>touched=true;</script>`);
  const data=await captureProbedPage(p,false,undefined);
  assert.deepEqual(data.inputProbes![0]?.checks.map(c=>c.status),['notRestored']);
  assert.equal(await p.evaluate('touched'),false);
  assert(!data.pieces?.some(p=>p.variant==='linked'));
});

test('주소로만 실행한 검사에서 기록되지 않은 두 입력을 찾아 원본·실행 예시에 연결하고 외부 요청을 차단한다',async t=>{
  const {url,requests}=await serve(t,{'/edit':editor+`<script>
    document.addEventListener('input',()=>{
      history.replaceState(null,'','#local-preview');
      fetch('/leak').catch(()=>{});fetch('/save',{method:'POST',body:'changed'}).catch(()=>{});
      navigator.sendBeacon('/beacon','discard');
    });</script>`,'/contact':'<p>contact@example.org</p>'+editor});
  const dir=await mkdtemp(join(tmpdir(),'gyol-auto-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await promisify(execFile)(process.execPath,['src/review/probe.ts',url+'/edit',url+'/contact',url+'/absent','--out',dir]);
  assert.deepEqual(requests.sort(),['GET /absent','GET /contact','GET /edit']);
  const read=async(i:number):Promise<Snapshot>=>JSON.parse(await readFile(join(dir,String(i),'screens.json'),'utf8'));
  const data=await read(1),privateScreen=await read(2);
  assert.deepEqual(privateScreen.inputProbes,[{skipped:'structureOnly',checks:[]}]);
  assert.doesNotMatch(JSON.stringify(privateScreen),/contact@example|base64/);
  assert.throws(()=>compileScreen({...privateScreen,inputProbes:data.inputProbes}),/입력 자동 검사/);
  const page=await browser.newPage({offline:true,viewport:{width:390,height:844}});
  t.after(()=>page.close());page.setDefaultTimeout(3000);
  await page.goto(pathToFileURL(join(dir,'index.html')).href);
  assert.match(await page.getByRole('heading',{level:1}).innerText(),/슬라이더와 숫자 2쌍/);
  assert.match(await page.locator('article').last().innerText(),/404/);
  await page.locator('article').first().locator('a.open').click();
  assert.equal(await page.locator('#componentTitle').innerText(),'SliderInput');
  await page.locator('#componentEvidence a[href^="#input-check-"]').click();
  const rows=page.locator('#inputChecks [data-input-status=verified]');
  assert.equal(await rows.count(),2);
  await rows.first().locator('img').first().waitFor();
  assert(await rows.first().locator('img').evaluateAll(ns=>Promise.all(ns.map(n=>(n as HTMLImageElement).decode())).then(()=>ns.length===2)));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  assert(await page.locator('#export').isDisabled());
});

test('자체 PNG를 열고 같은 문서에서 편집 경로로 전환해도 원래 링크와 격리를 유지한다',async t=>{
  const {url,requests}=await serve(t,{'/':`<h1>Image Resizer</h1>
    <input type="file" accept="image/png"><div hidden>
    <label>Width <input type="number"></label><label>Height <input type="number"></label>
    <label><input type="checkbox" checked>Lock aspect ratio</label></div>
    <script>
      const [upload,w,h,lock]=document.querySelectorAll('input');
      upload.onchange=async()=>{
        const bitmap=await createImageBitmap(upload.files[0]);
        history.pushState(null,'','/editor');
        w.value=bitmap.width;h.value=bitmap.height;
        document.querySelector('div').hidden=false;
        const destination=document.createElement('a');
        destination.href='/after';destination.textContent='Next';document.body.append(destination);
        fetch('/should-not-upload',{method:'POST',body:upload.files[0]}).catch(()=>{});
      };
      w.onkeyup=e=>{if(lock.checked && /^\\d$/.test(e.key))h.value=Math.round(w.value*2/3)};
      h.onkeyup=e=>{if(lock.checked && /^\\d$/.test(e.key))w.value=Math.round(h.value*3/2)};
    </script>`});
  const s=await surveyScreens([url],{probeInputs:true});
  assert.deepEqual(requests,['GET /']);
  assert.equal(s.survey!.pages[0].name,'/');
  assert.equal(s.inputProbes![0]!.sample,'loaded');
  const check=s.inputProbes![0]!.checks[0];
  assert.deepEqual([check.kind,check.status,check.locked],['dimensionInput','verified',true]);
  assert(s.pieces!.some(p=>p.kind==='dimensionInput' && p.variant==='linked' && p.image));
});

test('여러 주소의 결과를 보드에 합쳐도 화면별 확인·가림을 보존하고 기본 조사에는 동작을 추가하지 않는다',async t=>{
  const {url}=await serve(t,{'/':editor,'/busy':editor+`<dialog><h2>Loading</h2><button>Close</button></dialog><script>document.querySelector('dialog').showModal()</script>`});
  const baseline=await surveyScreens([url],{scope:'listed'});
  assert.equal(baseline.inputProbes,undefined);
  const result=await surveyScreens([url,url+'/busy'],{scope:'listed',probeInputs:true});
  assert.deepEqual(result.inputProbes?.map(p=>p?.skipped??p?.checks.filter(c=>c.status==='verified').length),[2,'foreground']);
  assert.equal(result.pieces?.find(p=>p.kind==='sliderInput')?.screen,0);
  compileScreen(result);
  assert.throws(()=>compileScreen({...result,inputProbes:[{checks:[]}]}),/입력 자동 검사/);
});
