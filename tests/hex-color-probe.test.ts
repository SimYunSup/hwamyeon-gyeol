import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { chromium } from 'playwright';
import { probeHexColors } from '../src/screen/hex-color-probe.ts';

async function browserPage(t:TestContext, html:string) {
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1000,height:700}});
  page.setDefaultTimeout(1800);
  await page.setContent(html);
  return page;
}

const controls=(text:string, color:string, suffix='')=>`<section><label>Swatch <input id="pick${suffix}" type="color" value="${color}"></label>
  <label>Hex <input id="hex${suffix}" type="text" value="${text}"></label></section>`;
const link=(suffix='')=>`<script>
  {
    const p=document.querySelector('#pick${suffix}'),h=document.querySelector('#hex${suffix}');
    p.addEventListener('input',()=>h.value=(h.value.startsWith('#')?'#':'')+p.value.slice(1).toUpperCase());
    h.addEventListener('change',()=>{p.value='#'+h.value.replace(/^#/,'').toLowerCase();
      h.value=(h.value.startsWith('#')?'#':'')+p.value.slice(1).toUpperCase();});
  }
</script>`;

for (const [text,color] of [['0000FF','#0000ff'],['#3333FF','#3333ff']]) {
  test(`confirms both directions and restores ${text.startsWith('#')?'prefixed':'bare'} RGB`,async t=>{
    const page=await browserPage(t,controls(text,color)+link());
    const original=await page.locator('input').evaluateAll(elements=>elements.map(e=>(e as HTMLInputElement).value));
    const checks=await probeHexColors(page);
    assert.equal(checks.length,1);
    assert.equal(checks[0].kind,'hexColorInput');
    assert.equal(checks[0].status,'verified');
    assert.equal(checks[0].boxes.length,2);
    assert.deepEqual(await page.locator('input').evaluateAll(elements=>elements.map(e=>(e as HTMLInputElement).value)),original);
    assert.deepEqual(Object.keys(checks[0]).sort(),['boxes','kind','status']);
  });
}

test('distinguishes identical starting colors by changed element identity',async t=>{
  const page=await browserPage(t,'<section>'+controls('0000FF','#0000ff','A')+
    controls('0000FF','#0000ff','B')+
    '<label>Unrelated hex <input id="other" value="0000FF"></label></section>'+link('A')+link('B'));
  const checks=await probeHexColors(page);
  assert.deepEqual(checks.map(check=>check.status),['verified','verified']);
  assert.deepEqual(await page.locator('input').evaluateAll(elements=>elements.map(e=>(e as HTMLInputElement).value)),
    ['#0000ff','0000FF','#0000ff','0000FF','0000FF']);
});

for (const mode of ['duplicate','competing'] as const) {
  test(`rejects ${mode} reactions and restores all controls`,async t=>{
    const page=await browserPage(t,`<section><input id="pick" type="color" value="#112233">
      <input id="hex" value="112233">
      ${mode==='duplicate'?'<input id="copy" value="112233">':'<input id="second" type="color" value="#445566">'}</section>
      <script>
        const p=document.querySelector('#pick'),h=document.querySelector('#hex');
        p.oninput=()=>{
          h.value=p.value.slice(1).toUpperCase();
          ${mode==='duplicate' ? "document.querySelector('#copy').value=h.value;" :
            "document.querySelector('#second').value=p.value==='#112233'?'#445566':p.value;"}
        };
      </script>`);
    const original=await page.locator('input').evaluateAll(elements=>elements.map(e=>(e as HTMLInputElement).value));
    const [check]=await probeHexColors(page);
    assert.equal(check.status,'ambiguous');
    assert.deepEqual(await page.locator('input').evaluateAll(elements=>elements.map(e=>(e as HTMLInputElement).value)),original);
  });
}

test('does not infer an inverse from a one-way update or identical unused text',async t=>{
  const page=await browserPage(t,controls('112233','#112233')+
    '<section><input type="text" id="other" value="112233"></section>'+`<script>
      const p=document.querySelector('#pick'),h=document.querySelector('#hex');
      p.oninput=()=>h.value=p.value.slice(1).toUpperCase();
    </script>`);
  const [check]=await probeHexColors(page);
  assert.equal(check.status,'oneWay');
  assert.deepEqual(await page.locator('input').evaluateAll(elements=>elements.map(e=>(e as HTMLInputElement).value)),
    ['#112233','112233','112233']);
  const unrelated=await browserPage(t,controls('112233','#112233'));
  const [independent]=await probeHexColors(unrelated);
  assert.equal(independent.status,'independent');
  assert.equal(await unrelated.locator('#hex').inputValue(),'112233');
});

test('stops at the first unrecoverable change and leaves subsequent controls untouched',async t=>{
  const page=await browserPage(t,controls('112233','#112233','A')+controls('445566','#445566','B')+
    `<script>
      const p=document.querySelector('#pickA'),h=document.querySelector('#hexA');
      p.oninput=()=>{if(p.value==='#112233')p.value='#17a3c5';h.value=p.value.slice(1).toUpperCase();};
      document.querySelector('#pickB').oninput=()=>window.secondTouched=true;
    </script>`);
  const checks=await probeHexColors(page);
  assert.deepEqual(checks.map(check=>check.status),['notRestored']);
  assert.equal(await page.locator('#pickB').inputValue(),'#445566');
  assert.equal(await page.evaluate(()=>Boolean((window as Window & {secondTouched?:boolean}).secondTouched)),false);
});

test('never edits sensitive, hidden, disabled, or occluded matching text',async t=>{
  const page=await browserPage(t,`<section><input id="pick" type="color" value="#112233">
    <input id="secret" type="text" aria-label="API token" value="112233">
    <input id="hidden" type="text" hidden value="112233">
    <input id="disabled" type="text" disabled value="112233">
    <input id="covered" type="text" value="112233" style="position:absolute;top:70px;left:15px;width:120px">
    <div style="position:absolute;top:65px;left:0;width:200px;height:50px;z-index:2;background:white"></div></section>
    <script>
      const p=document.querySelector('#pick'),covered=document.querySelector('#covered');
      p.oninput=()=>covered.value=p.value.slice(1).toUpperCase();
      for(const e of document.querySelectorAll('input')) e.addEventListener('input',()=>{
        if(e!==p) window.textEdited=true;
      });
    </script>`);
  const [check]=await probeHexColors(page);
  assert.equal(check.status,'unavailable');
  assert.equal(await page.locator('#pick').inputValue(),'#112233');
  assert.equal(await page.locator('#covered').inputValue(),'112233');
  assert.equal(await page.evaluate(()=>Boolean((window as Window & {textEdited?:boolean}).textEdited)),false);
});
