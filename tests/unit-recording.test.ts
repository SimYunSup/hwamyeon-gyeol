import assert from 'node:assert/strict';
import {after,before,test,type TestContext} from 'node:test';
import {chromium,type Browser} from 'playwright';
import {discoverInputEffects} from '../src/screen/input-effects.ts';

let browser:Browser;
before(async()=>{browser=await chromium.launch()});
after(async()=>{await browser.close()});

async function open(t:TestContext,html:string) {
  const page=await browser.newPage({offline:true});
  t.after(()=>page.close());
  await page.setContent(`<!doctype html><style>input{display:block;margin:8px;width:170px}</style>${html}`);
  return page;
}

function converter(extra='',initial=false) {
  return `<label>Metres<input type="number" min="-1000" max="1000" step="any" aria-describedby="metreHint metreError" ${initial?'value="333.30"':''}></label>
    <span id="metreHint">Number input hint</span><span id="metreError" role="alert" hidden>Outside allowed range</span>
    <label>Kilometres<input type="number" min="-1" max="1" step="any" ${initial?'value="0.3333"':''}></label>
    <script>
      const [metres,kilometres]=document.querySelectorAll('input');
      const error=document.getElementById('metreError');
      window.trusted=[];
      metres.oninput=event=>{
        trusted.push(event.isTrusted);
        const value=metres.value;
        if(value==='') {kilometres.value='';error.hidden=true;metres.removeAttribute('aria-invalid');return}
        if(metres.validity.rangeUnderflow||metres.validity.rangeOverflow){
          // Real delayed DOM work is necessary here: the probe observes browser frames.
          setTimeout(()=>{error.hidden=false;metres.setAttribute('aria-invalid','true');${extra}},75);
          return;
        }
        error.hidden=true;metres.removeAttribute('aria-invalid');
        setTimeout(()=>kilometres.value=(Number(value)/1000).toFixed(4),30);
      };
      kilometres.oninput=event=>{
        trusted.push(event.isTrusted);
        const value=kilometres.value;
        setTimeout(()=>metres.value=value===''?'':(Number(value)*1000).toFixed(2),30);
      };
    </script>`;
}

test('records a real bound violation, delayed error, keyboard correction, and restores originals',async t=>{
  const page=await open(t,converter('',true));
  const effects=await discoverInputEffects(page,[],[]);
  const study=effects?.units?.[0];
  assert(study&&study.status==='confirmed');
  const recording=study.recovery?.find(item=>item.plan.source===study.fields[0].node&&item.plan.boundary==='min');
  assert(recording);
  assert.equal(recording.issue,undefined);
  assert.equal(recording.frames.length,4);
  const [blank,valid,invalid,corrected]=recording.frames;
  assert.deepEqual(blank.values,['','']);
  assert.equal(blank.focus,study.fields[0].node);
  assert.equal(valid.values[0],String(recording.plan.inputs[0]));
  assert.equal(invalid.values[0],String(recording.plan.inputs[1]));
  assert.equal(invalid.values[1],valid.values[1]);
  assert.deepEqual(invalid.invalid,[study.fields[0].node]);
  assert.deepEqual(invalid.described,[study.fields[0].node]);
  assert.equal(invalid.focus,study.fields[0].node);
  assert.equal(corrected.values[0],String(recording.plan.inputs[2]));
  assert.deepEqual(corrected.invalid,[]);
  assert.deepEqual(corrected.described,[]);
  assert.equal(corrected.focus,study.fields[0].node);
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value)),
    ['333.30','0.3333']);
  assert((await page.evaluate<boolean[]>('trusted')).every(Boolean));
  assert.doesNotMatch(JSON.stringify(effects),/333\.30|0\.3333|Outside allowed range|Number input hint/);
});

test('a programmatically overwritten invalid edit records incomplete evidence without a fabricated frame',async t=>{
  const page=await open(t,converter("metres.value='0';"));
  const effects=await discoverInputEffects(page,[],[]);
  const study=effects?.units?.[0];
  assert(study&&study.status==='confirmed');
  const recording=study.recovery?.find(item=>item.plan.source===study.fields[0].node&&item.plan.boundary==='min');
  assert(recording);
  assert.equal(recording.issue,'incomplete');
  assert.equal(recording.frames.length,2);
  assert.equal(effects.notRestored,undefined);
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value)),['','']);
});

test('detached source during recovery yields notRestored and never probes a later group',async t=>{
  const page=await open(t,`${converter('metres.remove();')}
    <label>Grams<input type="number"></label><label>Kilograms<input type="number"></label>
    <script>
      const [grams,kilograms]=Array.from(document.querySelectorAll('input')).slice(2);
      window.laterEdits=0;
      grams.oninput=()=>{if(!metres.isConnected)laterEdits++;kilograms.value=grams.value===''?'':(Number(grams.value)/1000).toFixed(4)};
      kilograms.oninput=()=>{if(!metres.isConnected)laterEdits++;grams.value=kilograms.value===''?'':(Number(kilograms.value)*1000).toFixed(2)};
    </script>`);
  const effects=await discoverInputEffects(page,[],[]);
  assert.equal(effects?.units?.[0]?.status,'notRestored');
  assert.equal(effects?.units?.length,1);
  assert.equal(await page.evaluate('laterEdits'),0);
  assert.equal(await page.evaluate('document.querySelectorAll("input").length'),3);
});

test('covered fields are untested, not evidence that controls are independent',async t=>{
  const page=await open(t,`<input type="number" placeholder="m"><input type="number" placeholder="cm">
    <div style="position:fixed;inset:0;background:white">가려진 입력</div>
    <script>window.edits=0;document.oninput=()=>edits++;</script>`);
  const effects=await discoverInputEffects(page,[],[]);
  assert.equal(effects?.unreachable,2);
  assert.equal(effects?.attempted,0);
  assert.equal(await page.evaluate('edits'),0);
});

test('only real labelled decimal editors with verified arithmetic qualify for a text conversion',async t=>{
  const page=await open(t,`<label for="f">화씨 ℉ (Fahrenheit)<button type="button">복사</button></label>
    <input id="f" type="text" inputmode="decimal">
    <label>섭씨 [℃]<input type="text" inputmode="decimal"></label>
    <script>
      const [f,c]=document.querySelectorAll('input');
      f.oninput=()=>c.value=f.value===''?'':((Number(f.value)-32)/1.8).toFixed(2);
      c.oninput=()=>f.value=c.value===''?'':(Number(c.value)*1.8+32).toFixed(2);
    </script>`);
  const study=(await discoverInputEffects(page,[],[]))?.units?.[0];
  assert(study&&study.status==='confirmed');
  assert.deepEqual(study.fields.map(field=>field.unit),['°F','°C']);
  assert.deepEqual(study.trials.find(t=>t.source===1&&t.input===25)?.outputs,['77.00','25']);
  assert.deepEqual(study.recovery,[]);
});

test('a confirmed unconstrained study stores an explicit empty recovery array',async t=>{
  const page=await open(t,`<label>Metres<input type="number" step="any"></label><label>Kilometres<input type="number" step="any"></label>
    <script>
      const [m,km]=document.querySelectorAll('input');
      m.oninput=()=>km.value=m.value===''?'':(Number(m.value)/1000).toFixed(4);
      km.oninput=()=>m.value=km.value===''?'':(Number(km.value)*1000).toFixed(2);
    </script>`);
  const study=(await discoverInputEffects(page,[],[]))?.units?.[0];
  assert(study&&study.status==='confirmed');
  assert.deepEqual(study.recovery,[]);
});
