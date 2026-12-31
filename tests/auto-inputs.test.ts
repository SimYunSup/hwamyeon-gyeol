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
import {replayDesign} from '../src/review/design-replay.ts';
import {replayPage} from '../src/review/behavior-browser.ts';
import {moduleSource} from '../src/screen/composition-sheet.ts';
import type {InputDesign} from '../src/screen/input-design.ts';
import {discoveryRegions} from '../src/screen/domain-discovery.ts';
import {generatedTogether} from '../src/screen/input-checks.ts';
import {compileScreen,renderBoard} from '../src/screen/screen-system.ts';
import {surveyScreens} from '../src/screen/screen-survey.ts';
import type {Snapshot} from '../src/screen/observe-screen.ts';

let browser:Browser;
before(async()=>{browser=await chromium.launch()});
after(async()=>browser.close());
async function exported(t:TestContext,design:InputDesign) {
  const page=await replayPage(browser,moduleSource(design));
  t.after(()=>page.close());
  return page;
}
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
  await promisify(execFile)(process.execPath,['src/cli/hwamyeon-gyeol.ts','probe',url+'/edit',url+'/contact',url+'/absent','--out',dir]);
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

test('주소만으로 서로 다른 척도와 공통 결과의 방향을 구분하고 모바일 보드에서 원본을 연다', async t=>{
  const {url,requests}=await serve(t,{'/':`<h1>척도 변환</h1>
    <input type="text" value="40.25"><input type="number" step="0.5" value="80.5">
    <output>120.75 ms</output>
    <script>
      const [a,b]=document.querySelectorAll('input'),o=document.querySelector('output');
      function update(){o.value=(+a.value + +b.value)+' ms';fetch('/save',{method:'POST'}).catch(()=>{});}
      a.oninput=e=>{if(e.isTrusted){b.value=a.value*2;update()}};
      b.onchange=e=>{if(e.isTrusted){a.value=b.value/2;update()}};
    </script>`});
  const dir=await mkdtemp(join(tmpdir(),'gyol-reactions-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const {stdout}=await promisify(execFile)(process.execPath,['src/cli/hwamyeon-gyeol.ts','probe',url,'--out',dir]);
  assert.match(stdout,/입력 반응 4개 방향/);
  assert.deepEqual(requests,['GET /']);
  const data:Snapshot=JSON.parse(await readFile(join(dir,'1/screens.json'),'utf8'));
  const effects=data.inputProbes![0]!.effects!;
  assert.deepEqual(effects.nodes.map(n=>[n.kind,n.affects]),[
    ['number',[1,2]],['number',[0,2]],['output',[]],
  ]);
  assert.doesNotMatch(JSON.stringify(effects),/40\\.25|80\\.5|120\\.75|ms/);
  assert(!data.pieces?.some(p=>p.kind==='dimensionInput'||p.kind==='sliderInput'));
  const measured=discoveryRegions(data).filter(r=>r.signals.includes('inputResponse'));
  assert.deepEqual(measured.map(r=>r.targets),[[effects.nodes[1].box,effects.nodes[2].box],[effects.nodes[0].box,effects.nodes[2].box]]);
  assert.match(measured[0].fact!,/서로 다른 두 값/);
  const page=await browser.newPage({offline:true,viewport:{width:390,height:844}});
  t.after(()=>page.close());page.setDefaultTimeout(3000);
  await page.goto(pathToFileURL(join(dir,'index.html')).href);
  const system=JSON.parse(await readFile(join(dir,'1/system.json'),'utf8'));
  const [design]=system.inputDesigns;
  assert.deepEqual(design.definition.fields.map((f:{targets:string[]})=>f.targets),[['input2','output3'],['input1','output3']]);
  assert.equal(design.replay.status,'match');
  assert.equal(design.replay.functional.status,'unverified');
  assert.deepEqual(design.replay.steps.filter((s:{phase:string})=>s.phase==='return').map((s:{changed:number[]})=>s.changed),[[1,2],[0,2]]);
  assert.deepEqual(design.state,{editable:['input1','input2'],readOnly:[]});
  assert.deepEqual(JSON.parse(await readFile(join(dir,'1/inventory.json'),'utf8')).inputDesigns,system.inputDesigns);
  assert.doesNotMatch(JSON.stringify(design),/40\\.25|80\\.5|120\\.75/);
  await page.getByRole('link',{name:/LinkedInputs 설계안/}).click();
  assert.match(await page.locator('#componentSheet .composition-function').innerText(),/계산 기능 · 미검증/);
  const playback=page.locator('#componentSheet .composition-replay');
  await playback.locator('summary').click();
  assert.match(await playback.innerText(),/일치 · 10단계.*기록 2번, 3번 → 실행 2번, 3번.*직접 복원/s);
  const sheet=page.locator('#componentSheet');
  const fields=sheet.getByRole('spinbutton');
  const initial=await fields.first().inputValue();
  await fields.first().fill('37');
  assert.equal(await fields.last().inputValue(),'37');
  assert.match(await sheet.locator('[data-result=output3] output').innerText(),/74/);
  await fields.last().fill('31');
  assert.equal(await fields.first().inputValue(),'31');
  await sheet.getByRole('button',{name:'초기화'}).click();
  assert.equal(await fields.first().inputValue(),initial);
  assert(await page.locator('#export').isDisabled());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await page.locator('#componentEvidence a[href=\"#input-effects-0-2\"]').first().click();
  await page.locator('#input-effects-0-2:target').waitFor();
  assert.match(await page.locator('#input-effects-0-2').innerText(),/결과 표시/);
  await page.locator('#input-effects-0 .effect-design').click();
  assert.equal(await page.locator('#componentTitle').innerText(),'LinkedInputs');
  await page.goto(pathToFileURL(join(dir,'index.html')).href);
  await page.getByRole('link',{name:/입력 반응 보기/}).click();
  const panel=page.locator('#input-effects-0');
  assert.match(await panel.innerText(),/양방향 확인 · 2번/);
  assert.match(await panel.innerText(),/바꾸면 3번이 반응/);
  assert.equal(await panel.locator('img').count(),3);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await panel.getByRole('link',{name:'1번과 함께 바뀐 원본 보기'}).click();
  await page.locator('#discovery[open] .structure-fact').filter({hasText:'서로 다른 두 값'}).waitFor();
  assert.equal(new URL(page.url()).hash,`#region-${measured[0].id}`);
  effects.nodes[0].affects=[0];
  assert.throws(()=>compileScreen(data),/입력 자동 검사/);
  effects.nodes[0].affects=[2];
  assert.throws(()=>compileScreen(data),/입력 반응과 원본/);
});

test('같은 위치의 다른 화면은 따로 설계하고 한 방향과 공통 결과를 연쇄 편집하지 않는다',async t=>{
  const data:Snapshot={
    schema:'screen-styles/1',viewport:[1080,790],screens:['변환기','두 입력의 합'],groups:[],
    variants:[0,1].map(screen=>({screen,role:'spinbutton',style:{color:'black'},count:2})),
    inputProbes:[
      {checks:[],effects:{attempted:4,notRestored:[10,190,90,30],nodes:[
        {box:[10,10,90,30],kind:'number',affects:[1]},
        {box:[10,60,90,30],kind:'number',affects:[0]},
        {box:[10,110,90,30],kind:'number',affects:[0]},
      ]}},
      {checks:[],effects:{attempted:2,nodes:[
        {box:[10,10,90,30],kind:'number',affects:[2]},
        {box:[10,60,90,30],kind:'number',affects:[2]},
        {box:[10,110,90,30],kind:'output',affects:[]},
      ]}},
    ],
  };
  const compiled=compileScreen(data);
  assert.deepEqual(compiled.inputDesigns.map(d=>[d.screen,d.props.map(p=>p[0])]),[
    [0,['label','values','derive','onChange']], [1,['label','values','render','onChange']],
  ]);
  assert.deepEqual(compiled.candidates,compileScreen({...data,inputProbes:undefined}).candidates);
  const page=await browser.newPage({offline:true});
  t.after(()=>page.close());page.setDefaultTimeout(3000);
  await page.setContent(renderBoard(data,compiled).html);
  const fields=page.locator('#componentSheet [data-field] input');
  const initial=await fields.nth(1).inputValue();
  await fields.nth(2).fill('49');
  assert.equal(await fields.nth(0).inputValue(),'49');
  assert.equal(await fields.nth(1).inputValue(),initial);
  await fields.nth(1).fill('64');
  assert.equal(await fields.nth(0).inputValue(),'64');
  assert.equal(await fields.nth(2).inputValue(),'49');
  await page.selectOption('#inventorySource','1');
  const sum=page.locator('#componentSheet [data-result] output');
  assert.equal(await fields.count(),2);
  await fields.nth(0).fill('42');
  await fields.nth(1).fill('10');
  assert.equal(await fields.nth(0).inputValue(),'42');
  assert.match(await sum.innerText(),/52/);
  await page.locator('#componentEvidence a[href=\"#input-effects-1-2\"]').first().click();
  assert(await page.locator('#input-effects-1-2').isVisible());
  assert(await page.locator('#input-effects-0').isHidden());
  const original=data.inputProbes![0]!.effects!;
  const design=compiled.inputDesigns[0];
  const ok=await replayDesign(await exported(t,design),design,original);
  assert.equal(ok.status,'partial');
  assert.match(ok.issue!,/원본 복원 실패/);
  assert.deepEqual(ok.steps.at(-1)?.changed,[0]);
  const fieldsWithCascade=design.definition.fields.map((field,i)=>
    i===2 ? {...field,targets:['input1','input2']} : field);
  const cascaded={...design,definition:{...design.definition,fields:fieldsWithCascade}};
  const broken=await replayDesign(await exported(t,cascaded),cascaded,original);
  assert.equal(broken.status,'mismatch');
  assert.deepEqual(broken.steps.at(-1),{source:2,control:'number',phase:'edit',
    expected:[0],changed:[0,1],issue:'반응한 위치가 다릅니다.'});
  data.inputProbes![0]!.effects!.notRestored=[10,110,90,30];
  assert.throws(()=>compileScreen(data),/입력 자동 검사/);
});

test('같은 경고가 두 번 나타나도 관계로 세지 않고, 중간값의 양쪽과 출력 복원을 확인한다',async t=>{
  const page=await open(t,`<input type="range" min="0" max="2" value="1">
    <output>50%</output><output>0</output>
    <input type="number" autocomplete="one-time-code" value="123456">
    <input type="text" value="private">
    <script>
      const [slider,otp,note]=document.querySelectorAll('input');
      const [result,flag]=document.querySelectorAll('output');
      window.changes=[];
      slider.oninput=e=>{
        changes.push(slider.value);result.value=slider.value*50+'%';
        flag.value=slider.value==='1'?'0':'1';
      };
      otp.oninput=note.oninput=()=>changes.push('unexpected');
    </script>`);
  const data=await captureProbedPage(page,false,undefined);
  const effects=data.inputProbes![0]!.effects!;
  assert.deepEqual(effects.nodes.map(n=>[n.kind,n.affects]),[['slider',[1]],['output',[]]]);
  assert.deepEqual(await page.evaluate('changes'),['2','1','0','1']);
  assert.deepEqual(await page.locator('output').allTextContents(),['50%','0']);
});

test('숫자 입력 하나만 있어도 일반 텍스트로 표시한 결과를 찾고 고정된 단위 예시는 제외한다',async t=>{
  const page=await open(t,`<input type="number" value="8" min="0" max="10">
    <div>4<span> rem</span></div><p>4 rem</p>
    <script>const a=document.querySelector('input'),b=document.querySelector('div');
    a.oninput=()=>b.firstChild.data=String(a.value/2);</script>`);
  const data=await captureProbedPage(page,false,undefined);
  const effects=data.inputProbes![0]!.effects!;
  assert.deepEqual(effects.nodes.map(n=>[n.kind,n.affects]),[['number',[1]],['output',[]]]);
  assert.equal(effects.nodes[1].box[1],Math.floor((await page.locator('div').boundingBox())!.y));
  assert.equal(await page.locator('div').innerText(),'4 rem');
});

test('값을 돌려도 결과가 남으면 그 방향을 버리고 다음 입력은 건드리지 않는다',async t=>{
  const page=await open(t,`<input type="number" value="5"><input type="number" value="9">
    <output>10</output><script>
      const [a,b]=document.querySelectorAll('input');
      a.oninput=()=>{if(a.value!=='5')document.querySelector('output').value=a.value*2};
      window.touched=false;b.oninput=()=>touched=true;
    </script>`);
  const data=await captureProbedPage(page,false,undefined);
  const effects=data.inputProbes![0]!.effects!;
  assert.deepEqual(effects.nodes,[]);
  assert.deepEqual(effects.notRestored,data.variants.find(v=>v.role==='spinbutton')?.box);
  assert.deepEqual(effects.unresolved,['output']);
  assert.equal(effects.attempted,1);
  assert.equal(await page.evaluate('touched'),false);
  assert(!data.domainRegions?.some(r=>r.signals.includes('inputResponse')));
  assert.deepEqual(compileScreen(data).inputDesigns,[]);
});

test('키보드 슬라이더로 생성한 코드와 같은 그림자 변화를 원본에 연결하고 반복 타일은 묶는다',async t=>{
  const page=await open(t,`<style>
    [role=slider]{width:160px;height:22px;background:#eee}
    .tile{width:122px;height:72px;margin:28px;background:white;box-shadow:0 0 5px black}
    </style>
    <div role="slider" tabindex="0" aria-valuenow="5" aria-valuemin="0" aria-valuemax="10"></div>
    <pre><code>box-shadow: 0 0 5px black;</code></pre>
    <section><div class="tile"></div><div class="tile"></div></section>
    <script>
      const thumb=document.querySelector('[role=slider]');
      thumb.onkeydown=e=>{
        if(!e.isTrusted||!['ArrowLeft','ArrowRight'].includes(e.key))return;
        const n=Number(thumb.ariaValueNow)+(e.key==='ArrowRight'?1:-1);
        thumb.ariaValueNow=String(n);
        document.querySelector('code').textContent='box-shadow: 0 0 '+n+'px black;';
        for(const tile of document.querySelectorAll('.tile')) tile.style.boxShadow='0 0 '+n+'px black';
      }
    </script>`);
  const data=await captureProbedPage(page,false,undefined);
  const probe=data.inputProbes![0]!,nodes=probe.effects!.nodes;
  assert.equal(generatedTogether(probe),1);
  assert.deepEqual(nodes.map(n=>[n.kind,n.affects]),[['slider',[1,2]],['code',[]],['preview',[]]]);
  assert.deepEqual(nodes[2].changes,[{source:0,properties:['shadow']}]);
  assert.equal(await page.getByRole('slider').getAttribute('aria-valuenow'),'5');
  assert.equal(await page.locator('code').innerText(),'box-shadow: 0 0 5px black;');
  assert.match(discoveryRegions(data).find(r=>r.signals.includes('inputResponse'))!.fact!,/CSS 코드와 미리보기의 그림자/);
  assert.doesNotMatch(JSON.stringify(probe),/box-shadow|black|6px|7px/);
  compileScreen(data);
  nodes[2].changes![0].source=1;
  assert.throws(()=>compileScreen(data),/입력 자동 검사/);
});

test('같은 화면에서 코드와 모서리를 서로 다른 입력이 바꾸면 동시 반응으로 세지 않는다',async t=>{
  const page=await open(t,`<input type="number" value="4"><input type="number" value="8">
    <pre>padding: 4px;</pre><div style="width:96px;height:96px;background:red;border-radius:8px"></div>
    <script>
      const [a,b]=document.querySelectorAll('input');
      a.oninput=()=>document.querySelector('pre').textContent='padding: '+a.value+'px;';
      b.oninput=()=>document.querySelector('div').style.borderRadius=b.value+'px';
    </script>`);
  const data=await captureProbedPage(page,false,undefined);
  const probe=data.inputProbes![0]!;
  assert.equal(generatedTogether(probe),0);
  assert.deepEqual(probe.effects!.nodes.map(n=>n.affects),[[2],[3],[],[]]);
  assert.deepEqual(probe.effects!.nodes[3].changes,[{source:1,properties:['radius']}]);
  const {inputDesigns}=compileScreen(data);
  assert.deepEqual(inputDesigns.map(d=>d.definition.outputs.map(o=>o.kind)),[['code'],['preview']]);
  assert(inputDesigns.every(d=>!d.title.startsWith('PreviewEditor')));
});

test('검증한 슬라이더·숫자 쌍 하나로 SVG와 코드가 바뀌면 한 곳으로 세고 값도 복원한다',async t=>{
  const page=await open(t,`<input type="range" min="0" max="10" value="3"><input type="number" value="3">
    <svg width="180" height="100"><path d="M0,0 L3,70"></path></svg>
    <pre>width: 3px;</pre>
    <script>
      const [r,n]=document.querySelectorAll('input');
      function set(value){
        r.value=n.value=value;
        document.querySelector('path').setAttribute('d','M0,0 L'+value+',70');
        document.querySelector('pre').textContent='width: '+value+'px;';
      }
      r.oninput=()=>set(r.value);n.oninput=()=>set(n.value);
    </script>`);
  const data=await captureProbedPage(page,false,undefined);
  const probe=data.inputProbes![0]!;
  assert.deepEqual(probe.checks.map(c=>c.status),['verified']);
  assert.equal(generatedTogether(probe),1);
  assert.deepEqual(probe.effects!.nodes.map(n=>n.kind),['slider','code','preview']);
  assert.deepEqual(probe.effects!.nodes[2].changes,[{source:0,properties:['geometry']}]);
  assert.equal(await page.locator('path').getAttribute('d'),'M0,0 L3,70');
  assert.equal(await page.getByRole('spinbutton').inputValue(),'3');
  const compiled=compileScreen(data);
  assert.deepEqual(compiled.inputDesigns[0].definition.fields.map(f=>f.kind),['sliderInput']);
  const replay=await replayDesign(await exported(t,compiled.inputDesigns[0]),compiled.inputDesigns[0],probe.effects!);
  assert.equal(replay.status,'match');
  assert.deepEqual(replay.steps.filter(s=>s.phase==='return'||s.phase==='reset').map(s=>[s.control,s.changed,s.previews?.[0].changed]),[
    ['slider',[1,2],['geometry']],['slider',[1,2],['geometry']],
    ['number',[1,2],['geometry']],['number',[1,2],['geometry']],
  ]);
  await page.setContent(renderBoard(data,compiled).html);
  const demo=page.locator('#componentSheet .api-stage');
  const curve=demo.locator('svg path'),code=demo.locator('pre');
  const original=await curve.getAttribute('d');
  const css=await code.innerText();
  await demo.getByRole('spinbutton').fill('67');
  assert.equal(await demo.getByRole('slider').inputValue(),'67');
  assert.notEqual(await curve.getAttribute('d'),original);
  assert.notEqual(await code.innerText(),css);
  await demo.getByRole('button',{name:'초기화'}).click();
  assert.equal(await curve.getAttribute('d'),original);
  assert.equal(await code.innerText(),css);
});

test('같은 미리보기에서 두 조작이 각기 다른 속성만 바꾸면 코드 반응만 남긴다',async t=>{
  const page=await open(t,`<input type="number" value="1">
    <pre>width: 1px;</pre><div style="width:96px;height:96px;background:red"></div>
    <script>
      const n=document.querySelector('input'),s=document.querySelector('div').style;
      n.oninput=()=>{
        document.querySelector('pre').textContent='width: '+n.value+'px;';
        s.borderRadius=n.value==='2'?'7px':'0px';
        s.backgroundColor=n.value==='3'?'blue':'red';
      }
    </script>`);
  const probe=(await captureProbedPage(page,false,undefined)).inputProbes![0]!;
  assert.deepEqual(probe.effects!.nodes.map(n=>n.kind),['number','code']);
  assert.equal(generatedTogether(probe),0);
});

test('코드 태그가 없는 CSS와 정지 캔버스의 변화를 확인하고 시험 픽셀은 저장하지 않는다',async t=>{
  const page=await open(t,`<input type="text" inputmode="decimal" value="0.25">
    <div>cubic-bezier(0.25,0,0.25,1)</div><canvas width="180" height="100"></canvas>
    <script>
      const n=document.querySelector('input'),ctx=document.querySelector('canvas').getContext('2d');
      function paint(){
        ctx.clearRect(0,0,180,100);ctx.fillRect(160*n.value,20,10,60);
        document.querySelector('div').textContent='cubic-bezier('+n.value+',0,0.25,1)';
      }
      n.oninput=paint;paint();
    </script>`);
  const result=await captureProbedPage(page,false,undefined);
  const probe=result.inputProbes![0]!;
  assert.equal(generatedTogether(probe),1);
  assert.deepEqual(probe.effects!.nodes.map(n=>n.kind),['number','code','preview']);
  assert.deepEqual(probe.effects!.nodes[2].changes,[{source:0,properties:['pixels']}]);
  assert.equal(await page.locator('div').innerText(),'cubic-bezier(0.25,0,0.25,1)');
  assert.equal(await page.locator('canvas').evaluate(el=>(el as HTMLCanvasElement).getContext('2d')!.getImageData(40,30,1,1).data[3]),255);
  assert.doesNotMatch(JSON.stringify(probe),/cubic-bezier|0\\.26|base64/);
  compileScreen(result);
});

test('편집기가 코드 줄을 다시 그려도 같은 선언 영역에서 바뀐 CSS를 확인한다',async t=>{
  const page=await open(t,`<input type="number" value="5">
    <div><div>border-radius:5px;</div><div>background:red;</div></div>
    <section style="width:120px;height:80px;background:red;border-radius:5px"></section>
    <script>
      const n=document.querySelector('input'),block=document.querySelector('div');
      n.oninput=()=>{
        const line=document.createElement('div');
        line.textContent='border-radius:'+n.value+'px;';
        block.firstElementChild.replaceWith(line);
        document.querySelector('section').style.borderRadius=n.value+'px';
      };
    </script>`);
  const data=await captureProbedPage(page,false,undefined);
  const probe=data.inputProbes![0]!;
  assert.equal(generatedTogether(probe),1);
  assert.deepEqual(probe.effects!.nodes.map(n=>n.kind),['number','code','preview']);
  assert.equal(await page.locator('div>div').first().innerText(),'border-radius:5px;');
  const compiled=compileScreen(data);
  const [design]=compiled.inputDesigns;
  const swapped:InputDesign={...design,changes:design.changes.map(c=>({...c,properties:['background']}))};
  const wrong=await replayDesign(await exported(t,swapped),swapped,probe.effects!);
  assert.equal(wrong.status,'mismatch');
  const first=wrong.steps[0];
  assert.equal(first.phase,'edit');
  assert.deepEqual(first.changed,first.expected);
  assert.deepEqual(first.previews,[{target:2,expected:['radius'],changed:['background']}]);
  design.replay=wrong;
  await page.setContent(renderBoard(data,compiled).html);
  const detail=page.locator('#componentSheet .composition-replay[open]');
  assert.match(await detail.innerText(),/불일치.*모서리 → 배경.*첫 편집/s);
});

test('초기화 버튼이 정상이어도 값을 직접 되돌릴 때 갱신을 잃으면 그 자리에서 중단한다',async t=>{
  const original=await open(t,`<input type="number" value="8">
    <pre>border-radius:8px;</pre><div style="width:100px;height:70px;background:teal;border-radius:8px"></div>
    <script>const n=document.querySelector('input');
      n.oninput=()=>{
        document.querySelector('pre').textContent='border-radius:'+n.value+'px;';
        document.querySelector('div').style.borderRadius=n.value+'px';
      };</script>`);
  const snapshot=await captureProbedPage(original,false,undefined);
  const [design]=compileScreen(snapshot).inputDesigns;
  const page=await exported(t,design);
  await page.evaluate(()=>{
    let start:string;
    document.addEventListener('focusin',e=>{
      if (e.target instanceof HTMLInputElement) start??=e.target.value;
    });
    document.addEventListener('input',e=>{
      if (e.target instanceof HTMLInputElement && e.target.value===start) e.stopImmediatePropagation();
    },true);
  });
  const result=await replayDesign(page,design,snapshot.inputProbes![0]!.effects!);
  assert.equal(result.status,'mismatch');
  assert.equal(result.steps.at(-1)?.phase,'return');
  assert.deepEqual(result.steps.at(-1)?.remaining,[1,2]);
  const stale=await page.locator('pre').innerText();
  await page.getByRole('button',{name:'초기화'}).click();
  assert.notEqual(await page.locator('pre').innerText(),stale);
});

test('조작한 값만 돌아오고 코드와 미리보기가 남으면 두 결과를 명시하고 성공으로 세지 않는다',async t=>{
  const page=await open(t,`<input type="range" value="5" min="0" max="10">
    <pre>border-radius: 5px;</pre><div style="width:110px;height:80px;background:teal;border-radius:5px"></div>
    <script>const rail=document.querySelector('input');
    rail.oninput=()=>{
      if(rail.value==='5')return;
      document.querySelector('div').style.borderRadius=rail.value+'px';
      document.querySelector('pre').textContent='border-radius: '+rail.value+'px;';
    };</script>`);
  const data=await captureProbedPage(page,false,undefined);
  const probe=data.inputProbes![0]!;
  assert.deepEqual(probe.effects!.unresolved,['code','preview']);
  assert.equal(await page.locator('input').inputValue(),'5');
  assert.equal(generatedTogether(probe),0);
  assert.deepEqual(probe.effects!.nodes,[]);
  compileScreen(data);
  delete probe.effects!.notRestored;
  assert.throws(()=>compileScreen(data),/입력 자동 검사/);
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
