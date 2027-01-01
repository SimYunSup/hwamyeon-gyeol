import assert from 'node:assert/strict';
import {after,before,test,type TestContext} from 'node:test';
import {chromium,type Browser} from 'playwright';
import {discoverInputEffects} from '../src/screen/input-effects.ts';
import {sumPlan,sumText,validSumStudies,type SumStudy} from '../src/screen/sum-study.ts';
import type {InputEffects} from '../src/screen/input-checks.ts';

let browser:Browser;
before(async()=>{browser=await chromium.launch()});
after(async()=>{await browser.close()});

async function open(t:TestContext,html:string) {
  const page=await browser.newPage({offline:true});
  t.after(()=>page.close());
  await page.setContent(`<!doctype html><style>input,output{display:block;margin:8px;width:160px;height:25px}</style>${html}`);
  return page;
}

function fixture({attributes='',initial=['',''],format='String(total)',fault='',order=false}:{
  attributes?:string;initial?:string[];format?:string;fault?:string;order?:boolean;
}={}) {
  const a=`<label>First private quantity<input type="number" ${attributes} value="${initial[0]}"></label>`;
  const b=`<label>Second private quantity<input type="number" ${attributes} value="${initial[1]}"></label>`;
  const total=initial.every(Boolean)?String(Number(initial[0])+Number(initial[1])):'0';
  return `${order?b:a}<output>${total}</output>${order?a:b}
    <script>
      const [first,second]=document.querySelectorAll('input');
      const result=document.querySelector('output');
      window.events=[];
      for(const input of [first,second]) input.addEventListener('input',event=>{
        events.push(event.isTrusted);
        const total=Number(first.value)+Number(second.value);
        result.textContent=${format};
        ${fault}
      });
    </script>`;
}

function confirmed(effects:InputEffects):Extract<SumStudy,{status:'confirmed'}> {
  assert(effects.sums?.length===1);
  const study=effects.sums[0];
  assert.equal(study.status,'confirmed');
  return study as Extract<SumStudy,{status:'confirmed'}>;
}

test('implicit integer step and bounded integer fields execute distinct ordered edits and reverse restoration',async t=>{
  for (const attributes of ['', 'min="0" max="100" step="1"']) {
    const page=await open(t,fixture({attributes}));
    const effects=await discoverInputEffects(page,[],[],true);
    assert(effects);
    const study=confirmed(effects);
    const [a,b]=study.fields.map(f=>f.node);
    assert.deepEqual(study.steps.map(step=>step.source),[null,a,b,b,a,b,a,a,b]);
    assert.deepEqual(study.steps[2].values,study.steps[6].values);
    assert.equal(study.steps[2].output,study.steps[6].output);
    assert.deepEqual(study.steps.map(step=>step.focus),study.steps.map(step=>step.source));
    assert.deepEqual(study.steps.map(step=>step.values),sumPlan(study.fields)!.steps.map(step=>step.values));
    assert(study.steps.every(step=>step.output===sumText(step.values,study.format)));
    assert.deepEqual(await page.locator('input').evaluateAll(nodes=>nodes.map(el=>(el as HTMLInputElement).value)),['','']);
    assert((await page.evaluate<boolean[]>('events')).every(Boolean));
    assert(validSumStudies(effects));
  }
});

test('fractional values, reordered controls and actual private originals remain isolated',async t=>{
  const page=await open(t,fixture({attributes:'min="0" max="100" step="any"',
    initial:['27.50','4.25'],order:true,format:'total.toFixed(2)'}));
  const effects=await discoverInputEffects(page,[],[],true);
  assert(effects);
  const study=confirmed(effects);
  assert(study.steps.some(step=>step.values.some(value=>!Number.isInteger(value))));
  assert.equal(study.format.digits,2);
  assert.deepEqual(await page.locator('input').evaluateAll(nodes=>nodes.map(el=>(el as HTMLInputElement).value)),['4.25','27.50']);
  assert.equal(await page.locator('output').textContent(),'31.75');
  assert.doesNotMatch(JSON.stringify(effects),/27\.50|4\.25|First private|Second private/);
  assert(validSumStudies(effects));
  for (const mutate of [
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.steps.pop();},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.steps[1].source=s.target;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.steps[1].focus=null;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.steps[1].values[0]=99;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.steps[1].output='<script>';},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.format.digits=99;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.fields[0].node=s.target;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.steps[1]=null as never;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.fields[0]=0 as never;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.format=null as never;},
    (s:Extract<SumStudy,{status:'confirmed'}>)=>{s.steps[1].values=null as never;},
  ]) {
    const forged:InputEffects=structuredClone(effects);
    mutate(forged.sums![0] as Extract<SumStudy,{status:'confirmed'}>);
    assert.equal(validSumStudies(forged),false);
  }
});

test('an actually executed weighted output cannot be recorded as an additive sum',async t=>{
  const page=await open(t,fixture({format:'String(first.value*2+Number(second.value))'}));
  const effects=await discoverInputEffects(page,[],[],true);
  assert(effects);
  assert((await page.evaluate<boolean[]>('events')).length>0);
  assert.equal(effects.sums?.[0]?.status,'mismatch');
  assert(validSumStudies(effects));
  assert.deepEqual(await page.locator('input').evaluateAll(nodes=>nodes.map(el=>(el as HTMLInputElement).value)),['','']);
});

test('a total correct only when the first box is edited first is not exported',async t=>{
  const page=await open(t,fixture({fault:`if(first.value==='0' && Number(second.value)>0){
    window.stale=true;result.textContent='0';
  }`}));
  const effects=await discoverInputEffects(page,[],[],true);
  assert.equal(await page.evaluate('window.stale'),true);
  assert.equal(effects?.sums?.[0]?.status,'mismatch');
  assert.equal(await page.locator('output').innerText(),'0');
  assert.deepEqual(await page.locator('input').evaluateAll(nodes=>nodes.map(n=>(n as HTMLInputElement).value)),['','']);
});

test('coupled controls are not independent candidates',async t=>{
  const page=await open(t,fixture({fault:'if(event.target===first)second.value=first.value;'}));
  const effects=await discoverInputEffects(page,[],[],true);
  assert(effects);
  assert.equal(effects.sums,undefined);
  assert(validSumStudies(effects));
});

test('sum mode does not edit nearby numeric text or sliders',async t=>{
  const page=await open(t,fixture()+
    '<input type="text" inputmode="decimal" value="7"><input type="range" value="50">');
  await page.evaluate(()=>{
    const events=Object.assign(window,{otherEdits:0});
    for(const input of [...document.querySelectorAll('input')].slice(2))
      input.addEventListener('input',()=>events.otherEdits++);
  });
  const effects=await discoverInputEffects(page,[],[],true);
  assert(effects);
  confirmed(effects);
  assert.equal(await page.evaluate('window.otherEdits'),0);
});

test('removed controls report failed restoration without a guessed result',async t=>{
  const page=await open(t,fixture({fault:`if(first.value==='3')first.remove();`}));
  const effects=await discoverInputEffects(page,[],[],true);
  assert(effects);
  assert.equal(effects.sums?.[0]?.status,'notRestored');
  assert(!effects.sums?.[0] || !('steps' in effects.sums[0]));
});

test('replaced original controls stop probes and never become substituted handles',async t=>{
  const page=await open(t,fixture({fault:`if(first.value==='3')first.outerHTML='<input type="number" value="3">';`}));
  const effects=await discoverInputEffects(page,[],[],true);
  assert(effects);
  assert.equal(effects.sums?.[0]?.status,'notRestored');
  assert(!effects.sums?.[0] || !('steps' in effects.sums[0]));
});
