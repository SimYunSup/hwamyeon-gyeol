import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {after,before,test} from 'node:test';
import {chromium,type Browser} from 'playwright';
import {captureProbedPage} from '../src/screen/capture-screen.ts';
import {surveyScreens} from '../src/screen/screen-survey.ts';
import {compileScreen,renderBoard} from '../src/screen/screen-system.ts';
import type {Snapshot} from '../src/screen/observe-screen.ts';
import {taskModule} from '../src/screen/task-module.ts';
import {taskFinding} from '../src/screen/task-finding.ts';
import {replayPage} from '../src/review/behavior-browser.ts';
import {replayTask} from '../src/review/task-replay.ts';
import {probeCommand} from '../src/review/probe.ts';
import {reviewCommand} from '../src/review/review.ts';

let browser:Browser, snapshot:Snapshot;
const original=readFileSync(new URL('../src/review/forms-original.html',import.meta.url),'utf8');
before(async()=>{
  browser=await chromium.launch();
  const page=await browser.newPage({offline:true,viewport:{width:390,height:844}});
  await page.setContent(original);
  const captured=await captureProbedPage(page,false,undefined,['sum','selection']);
  assert.deepEqual(await page.locator('input').evaluateAll(nodes=>nodes.map(el=>{
    const input=el as HTMLInputElement;
    return input.type==='checkbox'?input.checked:input.value;
  })),['10','20',false,false]);
  assert.deepEqual(await page.locator('output').allTextContents(),['30','0/2','선택하세요']);
  await page.close();
  snapshot=JSON.parse(JSON.stringify(captured));
});
after(async()=>{await browser.close()});

test('a saved observation drives independent modules and a usable narrow board without an original page',async t=>{
  const compiled=compileScreen(snapshot);
  assert.deepEqual(compiled.taskDesigns.map(d=>d.study.kind),['sum','selection']);
  assert.equal(compiled.inputDesigns.length,0);
  for(const design of compiled.taskDesigns){
    const page=await replayPage(browser,taskModule(design));
    try { design.replay=await replayTask(page,design); } finally { await page.close(); }
    assert.equal(design.replay.status,'match',JSON.stringify(design.replay));
    const frames=design.replay.frames;
    assert.equal(frames.length,design.study.steps.length+1);
    assert.equal(frames.at(-1)?.actual?.focus,-1);
    assert.equal(taskFinding(design).outcome,'preserved');
    if(design.study.kind==='selection'){
      assert.deepEqual(frames[3].actual,{inputs:[true,false],result:'1/2',notice:'한 개 더 선택하세요',focus:1});
      assert.deepEqual(frames[5].actual,{inputs:[false,true],result:'1/2',notice:'한 개 더 선택하세요',focus:0});
    }else{
      assert.equal(frames[2].actual?.result,'7');
      assert.deepEqual(frames[3].actual?.inputs,['3','0']);
    }
  }
  const page=await browser.newPage({offline:true,viewport:{width:360,height:800}});
  t.after(()=>page.close());
  page.setDefaultTimeout(2500);
  await page.setContent(renderBoard(snapshot,compiled).html);
  const sheet=page.locator('#componentSheet');
  assert.match(await sheet.locator('.task-steps summary').innerText(),/원본 대조 9단계 \+ 설계안 초기화/);
  const numbers=sheet.getByRole('spinbutton');
  await numbers.first().fill('17');
  await numbers.last().fill('8');
  assert.equal(await sheet.locator('output').innerText(),'25');
  await sheet.getByRole('button',{name:'초기화'}).click();
  assert.equal(await sheet.locator('output').innerText(),'0');
  await page.locator('#componentSelect').selectOption('countedSelection');
  assert.match(await sheet.locator('.task-steps summary').innerText(),/원본 대조 13단계 \+ 설계안 초기화/);
  const boxes=sheet.getByRole('checkbox');
  await boxes.last().press('Space');
  await boxes.first().press('Space');
  await boxes.last().press('Space');
  assert.deepEqual(await sheet.locator('output').allTextContents(),['1/2','한 개 더 선택하세요']);
  assert.equal(await boxes.first().isChecked(),true);
  assert.equal(await boxes.last().evaluate(el=>el.matches(':focus')),true);
  assert.equal(await sheet.getByRole('link',{name:'컴포넌트 코드 받기'}).count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});

test('six fractional fields with no bounds and a count without guidance keep their original contracts',async t=>{
  const page=await browser.newPage({offline:true});
  t.after(()=>page.close());
  await page.setContent(`<!doctype html><style>input{max-width:100px}</style>
    <fieldset><legend>분량</legend><output>0.00</output>
    ${Array.from({length:6},(_,i)=>`<label>수량 ${i+1}<input type="number" step="any" value="0"></label>`).join('')}</fieldset>
    <fieldset><legend>재료 선택</legend><label><input type="checkbox">감자</label>
      <label><input type="checkbox">당근</label><label><input type="checkbox">양파</label><output>0/3</output></fieldset>
    <script>
      const [amounts,ingredients]=document.querySelectorAll('fieldset');
      amounts.oninput=()=>{amounts.querySelector('output').value=[...amounts.querySelectorAll('input')].reduce((n,i)=>n+Number(i.value),0).toFixed(2)};
      ingredients.onchange=()=>{ingredients.querySelector('output').value=ingredients.querySelectorAll(':checked').length+'/3'};
    </script>`);
  const data=await captureProbedPage(page,false,undefined,['sum','selection']);
  const designs=compileScreen(data).taskDesigns;
  assert.deepEqual(designs.map(d=>d.study.kind),['sum','selection']);
  for(const design of designs){
    const runtime=await replayPage(browser,taskModule(design));
    t.after(()=>runtime.close());
    const result=await replayTask(runtime,design);
    assert.equal(result.status,'match',result.issue);
    const inputs=runtime.locator('fieldset input');
    if(design.study.kind==='sum'){
      await inputs.last().fill('-6.25');
      await inputs.first().fill('111.5');
      assert.equal(await runtime.locator('output').innerText(),'105.25');
    }else{
      await inputs.last().press('Space');
      assert.deepEqual(await runtime.locator('output').allTextContents(),['1/3']);
    }
  }
});

test('a stale notice, wrong sum, missing reset and inaccessible inputs cannot produce a passing export',async t=>{
  for (const [kind, fault, difference, first] of [
    ['selection', `element.addEventListener('change',()=>{if(element.querySelectorAll(':checked').length===1 && element.querySelector('input').checked && element.dataset.complete) element.querySelectorAll('output')[1].value='준비 완료'; if(element.querySelectorAll(':checked').length===2) element.dataset.complete='yes';})`, '안내 문구',3],
    ['sum', `element.addEventListener('input',()=>{element.querySelector('output').value='999'})`, '합계',1],
    ['sum', `element.addEventListener('input',()=>{const [a,b]=element.querySelectorAll('input'); if(a.value==='0' && b.value!=='0') element.querySelector('output').value='0'})`, '합계',5],
    ['sum', `demo.reset=()=>{}`, '입력값',9],
    ['selection', `element.querySelector('input').disabled=true`, '검사 불가',null],
  ] as const){
    const compiled=compileScreen(snapshot);
    const item=compiled.taskDesigns.find(d=>d.study.kind===kind)!;
    const faulty=taskModule({...item,id:'base'})+`\nexport function ${item.id}() { const demo=base(); const {element}=demo; ${fault}; return demo; }`;
    const page=await replayPage(browser,faulty);
    try { item.replay=await replayTask(page,item); } finally { await page.close(); }
    assert.equal(item.replay.status,first===null?'invalid':'mismatch',JSON.stringify(item.replay));
    if(first!==null){
      assert.equal(item.replay.first,first);
      assert(item.replay.frames[first].differences.includes(difference));
    }
    assert.equal(taskFinding(item).outcome,'withheld');
    const board=await browser.newPage({offline:true});
    t.after(()=>board.close());
    await board.setContent(renderBoard(snapshot,compiled).html);
    const result=await board.locator(`template[data-component="${item.id}"]`).evaluate(el=>{
      const body=(el as HTMLTemplateElement).content;
      return {message:body.querySelector('.task-finding')?.textContent,code:!!body.querySelector('a[download],.api-stage')};
    });
    assert.equal(result.code,false);
    assert(result.message?.includes(difference),result.message??'');
  }
});

test('incomplete, moved or misattributed source evidence cannot be replayed as a match',()=>{
  for (const change of [
    (s:Snapshot)=>{s.inputProbes![0]!.tasks=['selection'];},
    (s:Snapshot)=>{s.inputProbes![0]!.tasks=['sum'];},
    (s:Snapshot)=>{s.inputProbes![0]!.selections![0].countBox[0]+=8;},
    (s:Snapshot)=>{s.inputProbes![0]!.skipped='structureOnly';},
    (s:Snapshot)=>{const sum=s.inputProbes![0]!.effects!.sums![0]; if(sum.status==='confirmed') sum.steps.pop();},
    (s:Snapshot)=>{const group=s.inputProbes![0]!.selections![0]; if(group.status==='confirmed') group.steps[3].notice='준비 완료';},
    (s:Snapshot)=>{s.domainRegions=s.domainRegions?.filter(r=>!r.signals.includes('inputResponse'));},
  ]){
    const broken=structuredClone(snapshot);
    change(broken);
    assert.throws(()=>compileScreen(broken),/입력 자동 검사|원본 위치/);
  }
});

test('listing a public checklist never follows another link or probes adjacent inputs, and no action leaves the page',async t=>{
  const requests:string[]=[];
  const server=createServer((req,res)=>{
    requests.push(req.url!);
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(original.replace('</main>','<a href="/other">다른 화면</a></main>').replace('</script>',`
      people.addEventListener('input',()=>{items.remove()});
      items.addEventListener('change',()=>{fetch('/autosave').catch(()=>{})});
    </script>`));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close()});
  const address=server.address();
  assert(address && typeof address!=='string');
  const data=await surveyScreens([`http://127.0.0.1:${address.port}/items`],{tasks:['selection']});
  assert.equal(data.survey?.scope,'listed');
  assert.equal(data.inputProbes![0]?.effects,undefined);
  assert.deepEqual(compileScreen(data).taskDesigns.map(d=>d.study.kind),['selection']);
  assert(!requests.includes('/other') && !requests.includes('/autosave'));
});

test('a failed sum restoration stops subsequent selection; an unverified sum is not an illustrative calculation',async t=>{
  const page=await browser.newPage({offline:true});
  t.after(()=>page.close());
  await page.setContent(original.replace('</script>',`
    window.toggles=0;
    items.addEventListener('change',()=>window.toggles++);
    people.addEventListener('input',()=>{if (morning.value==='3') morning.remove()});
  </script>`));
  const data=await captureProbedPage(page,false,undefined,['sum','selection']);
  assert.equal(data.inputProbes![0]?.effects?.sums?.[0].status,'notRestored');
  assert.equal(await page.evaluate('window.toggles'),0);
  const compiled=compileScreen(data);
  assert.deepEqual(compiled.taskDesigns,[]);
  assert.deepEqual(compiled.inputDesigns,[]);
  assert.match(renderBoard(data,compiled).html,/선택 검사 미실행 · 앞선 숫자 입력 복원 실패/);
});

test('a focused inspection cannot silently expand to a site crawl, a fallback example or a different operation',async()=>{
  await assert.rejects(reviewCommand(['--url','https://example.org/','--scope','site','--task','selection']),/직접 지정/);
  await assert.rejects(reviewCommand(['screens.json','--task','sum']),/직접 지정/);
  await assert.rejects(probeCommand(['--task','selection','--task','selection']),/중복/);
  await assert.rejects(probeCommand(['--task','subscribe']),/sum 또는 selection/);
  await assert.rejects(probeCommand(['--example','inputs','https://example.org/']),/--example/);
});
