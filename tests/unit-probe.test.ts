import assert from 'node:assert/strict';
import {after,before,test,type TestContext} from 'node:test';
import {chromium,type Browser} from 'playwright';
import {discoverInputEffects} from '../src/screen/input-effects.ts';
import {unitPlan, type ConfirmedUnits, type UnitFieldEvidence, type UnitTrial} from '../src/screen/unit-rules.ts';
import {captureProbedPage} from '../src/screen/capture-screen.ts';
import {compileScreen,renderBoard} from '../src/screen/screen-system.ts';
import {moduleSource} from '../src/screen/composition-sheet.ts';
import {replayDesign} from '../src/review/design-replay.ts';
import {replayPage} from '../src/review/behavior-browser.ts';

let browser:Browser;
before(async()=>{browser=await chromium.launch()});
after(async()=>{await browser.close()});
async function open(t:TestContext,html:string) {
  const page=await browser.newPage({offline:true});
  t.after(()=>page.close());
  await page.setContent(`<!doctype html><style>input{display:block;margin:8px;width:170px}</style>${html}`);
  return page;
}

const distance=(alter='')=>`<label>Metres<input type="number" min="-1000" max="1000" step="any" placeholder="m"></label>
  <label>Kilometres<input type="number" min="-1" max="1" step="any" placeholder="km"></label>
  <script>
    const [metres,kilometres]=document.querySelectorAll('input');
    window.events=[];
    metres.oninput=event=>{events.push(['m',event.isTrusted]);setTimeout(()=>{
      kilometres.value=metres.value===''?'':(Number(metres.value)/1000).toFixed(4);
      ${alter}
    },20)};
    kilometres.oninput=event=>{events.push(['km',event.isTrusted]);setTimeout(()=>{
      metres.value=kilometres.value===''?'':(Number(kilometres.value)*1000).toFixed(2);
    },20)};
  </script>`;

const temperature=`<input type="number" placeholder="Fahrenheit" min="-459.66999999999996">
  <input type="number" placeholder="Celsius" min="-273.15">
  <input type="number" placeholder="Kelvin" min="0">
  <script>
    const [f,c,k]=document.querySelectorAll('input');
    const write=(source,value)=>{
      if(value===''){for(const el of [f,c,k])el.value='';return}
      const kelvin=source==='f'?(Number(value)-32)*5/9+273.15:source==='c'?Number(value)+273.15:Number(value);
      setTimeout(()=>{
        if(source!=='f')f.value=((kelvin-273.15)*9/5+32).toFixed(2);
        if(source!=='c')c.value=(kelvin-273.15).toFixed(2);
        if(source!=='k')k.value=kelvin.toFixed(2);
      },20);
    };
    f.oninput=()=>write('f',f.value);c.oninput=()=>write('c',c.value);k.oninput=()=>write('k',k.value);
  </script>`;

test('calibrates each original source, independently checks holdouts and clear, retains only public unit evidence',async t=>{
  const page=await open(t,distance());
  const effects=await discoverInputEffects(page,[],[]);
  assert(effects);
  assert.deepEqual(effects.nodes.map(n=>n.affects),[[1],[0]]);
  const study=effects.units?.[0];
  assert(study&&study.status==='confirmed');
  assert.deepEqual(study.fields.map(f=>f.unit),['m','km']);
  assert.equal(study.rules.length,2);
  assert.equal(study.trials.length,study.fields.reduce((sum,field)=>sum+unitPlan(field).holdout.length,0));
  assert(study.trials.every(trial=>unitPlan(study.fields[trial.source]).holdout.includes(trial.input)));
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value)),['','']);
  assert((await page.evaluate<[string,boolean][]>('events')).every(([,trusted])=>trusted));
  assert.doesNotMatch(JSON.stringify(effects),/Metres|Kilometres|placeholder|oninput/);
});

test('blank three-way temperature conversion uses the declared minimum but does not reject decimals on implicit step',async t=>{
  const page=await open(t,temperature);
  const snapshot=await captureProbedPage(page,false,undefined);
  const effects=snapshot.inputProbes![0]!.effects!;
  const study=effects.units?.[0];
  assert(study&&study.status==='confirmed');
  assert.deepEqual(study.fields.map(field=>[field.unit,field.min]),[
    ['°F',-459.66999999999996],['°C',-273.15],['K',0],
  ]);
  assert.equal(study.rules.length,6);
  const celsius=study.recovery?.find(item=>item.plan.source===1 && item.plan.boundary==='min');
  assert(celsius);
  assert.deepEqual(celsius.plan.inputs,[25,-300,20]);
  assert.deepEqual(celsius.frames.map(f=>f.values),[
    ['','',''],['77.00','25','298.15'],['-508.00','-300','-26.85'],['68.00','20','293.15'],
  ]);
  assert.deepEqual(celsius.frames.map(f=>f.focus),[1,1,1,1]);
  assert.deepEqual(celsius.frames[2].described,[]);
  for (const [unit,input,expected] of [
    ['°C',25,['77.00','25','298.15']],
    ['°F',32,['32','0.00','273.15']],
    ['K',373.15,['212.00','100.00','373.15']],
  ] as const) {
    const field:UnitFieldEvidence=study.fields.find(candidate=>candidate.unit===unit)!;
    assert(!unitPlan(field).calibration.includes(input));
    const trial:UnitTrial|undefined=study.trials.find((sample):boolean=>sample.source===field.node&&sample.input===input);
    assert.deepEqual(trial?.outputs,expected);
  }
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value)),['','','']);
  const compiled=compileScreen(snapshot);
  const [design]=compiled.inputDesigns;
  const runtime=await replayPage(browser,moduleSource(design));
  t.after(()=>runtime.close());
  design.replay=await replayDesign(runtime,design,effects);
  assert.equal(design.replay.status,'match');
  assert.deepEqual(design.replay.functional,{status:'match',passed:study.trials.length,total:study.trials.length});
  const recovery=design.replay.recovery;
  assert.equal(recovery?.status,'intentional');
  assert.equal(design.replay.finding?.outcome,'changed');
  assert.match(design.replay.finding!.source,/-\d+.*표시/);
  assert.match(design.replay.finding!.proposal,/이전 결과/);
  assert.match(design.replay.finding!.evidence,/오류 해제 · 초점 유지/);
  const correction=recovery.cases.find(c=>c.plan.source===1)!;
  assert.deepEqual(correction.steps.map(step=>step.status),['match','match','intentional','match']);
  assert.deepEqual(correction.steps[2].actual,{values:['77.00','-300','298.15'],focus:1,invalid:[1],described:[1]});
  assert.deepEqual(correction.steps[3].actual,{values:['68.00','20','293.15'],focus:1,invalid:[],described:[]});
  const board=await browser.newPage({offline:true,viewport:{width:390,height:844}});
  t.after(()=>board.close());
  board.setDefaultTimeout(2400);
  await board.setContent(renderBoard(snapshot,compiled).html);
  const sheet=board.locator('#componentSheet');
  assert.match(await sheet.locator('.composition-function').innerText(),/계산 기능 · 검증값 일치/);
  const timeline=sheet.locator('.composition-recovery-case').filter({hasText:'섭씨 (°C) · 최솟값'});
  await timeline.locator('summary').click();
  const frames=timeline.locator('.composition-recovery-step');
  assert.match(await frames.nth(2).locator('[data-side=original]').innerText(), /화씨.*-508\.00/s);
  assert.match(await frames.nth(2).locator('[data-side=actual]').innerText(), /화씨.*77\.00.*연결된 오류 안내: 섭씨/s);
  assert.match(await frames.nth(3).locator('[data-side=actual]').innerText(), /화씨.*68\.00.*연결된 오류 안내: 없음/s);
  assert(await board.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await sheet.getByText('원본 범위와 환산식 보기').click();
  assert.match(await sheet.locator('.composition-function').innerText(),/섭씨.*화씨.*× 1.8.*32/s);
  const fields=sheet.getByRole('spinbutton');
  const values=()=>fields.evaluateAll(nodes=>nodes.map(el=>(el as HTMLInputElement).value));
  assert.deepEqual(await values(),['','','']);
  await sheet.getByRole('spinbutton',{name:'섭씨 (°C)'}).fill('25');
  assert.deepEqual(await values(),['77.00','25','298.15']);
  assert.equal(await fields.evaluateAll(nodes=>nodes.every(el=>(el as HTMLInputElement).validity.valid)),true);
  await sheet.getByRole('spinbutton',{name:'화씨 (°F)'}).fill('32');
  assert.deepEqual(await values(),['32','0.00','273.15']);
  await sheet.getByRole('spinbutton',{name:'켈빈 (K)'}).fill('373.15');
  assert.deepEqual(await values(),['212.00','100.00','373.15']);
  await fields.nth(1).fill('');
  assert.deepEqual(await values(),['','','']);
  await fields.nth(1).fill('-40');
  assert.deepEqual(await values(),['-40.00','-40','233.15']);
  await sheet.getByRole('button',{name:'초기화'}).click();
  assert.deepEqual(await values(),['','','']);
  assert.equal(await board.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

  const href=await sheet.getByRole('link',{name:'컴포넌트 코드 받기'}).getAttribute('href');
  const downloaded=await replayPage(browser,decodeURIComponent(href!.slice(href!.indexOf(',')+1)));
  t.after(()=>downloaded.close());
  await downloaded.evaluate(async url=>{
    const {linkedInputs}=await import(url);
    document.body.append(linkedInputs().element);
  },'/component.js');
  await downloaded.getByRole('spinbutton',{name:'섭씨 (°C)'}).fill('25');
  assert.equal(await downloaded.getByRole('spinbutton',{name:'화씨 (°F)'}).inputValue(),'77.00');
  assert.match(await downloaded.locator('.ds-unit-result').textContent() ?? '', /화씨 \(°F\) 77\.00.*켈빈 \(K\) 298\.15/);

  // A normal-only check would miss this fault: the component fails only after a rejected edit.
  const stuck=await replayPage(browser,moduleSource(design));
  t.after(()=>stuck.close());
  await stuck.evaluate(()=> {
    let rejected=false;
    document.addEventListener('input',event=>{
      const [f,c]=document.querySelectorAll('input');
      if (event.target!==c) return;
      if (rejected && c.value==='20') f.value='77.00';
      rejected=c.value==='-300';
    });
  });
  design.replay=await replayDesign(stuck,design,effects);
  assert.equal(design.replay.functional.status,'match');
  assert.equal(design.replay.recovery?.status,'mismatch');
  const failure=design.replay.recovery.cases.find(c=>c.status==='mismatch')!;
  assert.equal(design.replay.finding?.outcome,'withheld');
  assert.equal(failure.steps[3].original?.values[0],'68.00');
  assert.equal(failure.steps[3].actual?.values[0],'77.00');
  await board.setContent(renderBoard(snapshot,compiled).html);
  assert.match(await sheet.innerText(),/첫 불일치 · 4단계/);
  assert.equal(await sheet.locator('a[download], .api-stage').count(),0);

  // A module that copies only one value still updates exactly the right positions.
  const wrong=await replayPage(browser,moduleSource(design));
  t.after(()=>wrong.close());
  await wrong.evaluate(()=>document.addEventListener('input',event=>{
    const [f,c]=document.querySelectorAll('input');
    if (event.target===c && c.value==='25') f.value=c.value;
  }));
  design.replay=await replayDesign(wrong,design,effects);
  assert.equal(design.replay.status,'match');
  assert.equal(design.replay.functional.status,'mismatch');
  assert.deepEqual(design.replay.functional.first,{source:1,target:0,input:'25',expected:'77.00',actual:'25'});
  await board.setContent(renderBoard(snapshot,compiled).html);
  assert.match(await sheet.innerText(),/원본 77.00.*설계안 25/);
  assert.equal(await sheet.locator('a[download]').count(),0);

  for (const tamper of [
    (s:ConfirmedUnits)=>{s.trials.pop()},
    (s:ConfirmedUnits)=>{s.trials[0].outputs[1]='0'},
    (s:ConfirmedUnits)=>{s.fields[0].unit='<script>'},
    (s:ConfirmedUnits)=>{s.rules[0].format.digits=99},
    (s:ConfirmedUnits)=>{s.rules[0].target=s.rules[0].source},
    (s:ConfirmedUnits)=>{s.recovery![0].plan.inputs[1]=22},
    (s:ConfirmedUnits)=>{s.recovery![0].plan.policy='auto' as never},
    (s:ConfirmedUnits)=>{s.recovery!.pop()},
    (s:ConfirmedUnits)=>{s.recovery![0].frames.pop()},
    (s:ConfirmedUnits)=>{s.recovery![0].frames[1].values[0]='<script>'},
    (s:ConfirmedUnits)=>{s.recovery![0].frames[0].focus=99},
    (s:ConfirmedUnits)=>{s.recovery![0].frames[0].described=[0]},
  ]) {
    const altered=structuredClone(snapshot);
    const unit=altered.inputProbes![0]!.effects!.units![0];
    assert(unit.status==='confirmed');
    tamper(unit);
    assert.throws(()=>compileScreen(altered),/입력 자동 검사/);
  }
});

test('initial numeric values are restored by gestures but never become calibration or persisted data',async t=>{
  const page=await open(t,distance().replace('placeholder="m"','placeholder="m" value="333.30"')
    .replace('placeholder="km"','placeholder="km" value="0.3333"'));
  const effects=await discoverInputEffects(page,[],[]);
  assert.equal(effects?.units?.[0]?.status,'confirmed');
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value)),
    ['333.30','0.3333']);
  assert.doesNotMatch(JSON.stringify(effects),/333\.30|0\.3333/);
});

test('a correction targeted at a fixed held-out input cannot be learned as a conversion rule',async t=>{
  const heldout=unitPlan({node:0,unit:'m',min:-1000,max:1000,step:'any'}).holdout[0];
  const page=await open(t,distance(`if(Number(metres.value)===${heldout})kilometres.value='999.0000';`));
  const snapshot=await captureProbedPage(page,false,undefined);
  const effects=snapshot.inputProbes![0]!.effects!;
  assert.equal(effects.units?.[0]?.status,'mismatch');
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value)),['','']);
  assert(!effects?.notRestored);
  assert.doesNotMatch(JSON.stringify(effects),/999\.0000/);
  const [design]=compileScreen(snapshot).inputDesigns;
  assert.equal(design.conversion,undefined);
  const runtime=await replayPage(browser,moduleSource(design));
  t.after(()=>runtime.close());
  const result=await replayDesign(runtime,design,effects);
  assert.equal(result.status,'match');
  assert.equal(result.functional.status,'mismatch');
  assert.equal(result.functional.passed,0);
});

test('nonlinear relations, incomplete groups and sensitive or nonnumeric controls are not promoted',async t=>{
  const nonlinear=await open(t,distance(`if(metres.value!=='')kilometres.value=(Number(metres.value)**2).toFixed(4);`));
  assert.equal((await discoverInputEffects(nonlinear,[],[]))?.units?.[0]?.status,'mismatch');
  const incomplete=await open(t,`<input type="number" placeholder="Celsius"><input type="number" placeholder="Fahrenheit"><input type="number" placeholder="Kelvin">
    <script>const [c,f,k]=document.querySelectorAll('input');c.oninput=()=>{f.value=c.value;k.value=c.value};f.oninput=()=>c.value=f.value;k.oninput=()=>c.value=k.value;</script>`);
  assert.equal((await discoverInputEffects(incomplete,[],[]))?.units,undefined);
  const privatePage=await open(t,`<input type="number" placeholder="credit card Celsius"><input type="number" placeholder="Fahrenheit">
    <script>window.writes=0;document.querySelectorAll('input').forEach(el=>el.oninput=()=>writes++)</script>`);
  assert.equal((await discoverInputEffects(privatePage,[],[]))?.units,undefined);
  assert.equal(await privatePage.evaluate('writes'),0);
  const text=await open(t,`<input type="text" inputmode="decimal" placeholder="m"><input type="text" inputmode="decimal" placeholder="km">
    <script>const [a,b]=document.querySelectorAll('input');a.oninput=()=>b.value=a.value;b.oninput=()=>a.value=b.value</script>`);
  assert.equal((await discoverInputEffects(text,[],[]))?.units,undefined);
});

test('failed restoration is confined to the study and stops subsequent unit probes',async t=>{
  const page=await open(t,`<input type="number" placeholder="m"><input type="number" placeholder="km">
    <input type="number" placeholder="g"><input type="number" placeholder="kg">
    <script>
      const [m,km,g,kg]=document.querySelectorAll('input');
      window.afterFailure=0;window.failed=false;let edits=0;
      m.oninput=()=>{if(m.value!=='')edits++;
        km.value=m.value===''?'':(Number(m.value)/1000).toFixed(4);
        if(m.value===''&&edits>=3){km.value='1';failed=true}};
      km.oninput=()=>m.value=km.value===''?'':(Number(km.value)*1000).toFixed(2);
      g.oninput=()=>{if(failed)afterFailure++;kg.value=g.value===''?'':(Number(g.value)/1000).toFixed(4)};
      kg.oninput=()=>{if(failed)afterFailure++;g.value=kg.value===''?'':(Number(kg.value)*1000).toFixed(2)};
    </script>`);
  const effects=await discoverInputEffects(page,[],[]);
  assert.equal(effects?.units?.[0]?.status,'notRestored');
  assert.equal(await page.evaluate('afterFailure'),0);
  assert(!effects?.notRestored);
});
