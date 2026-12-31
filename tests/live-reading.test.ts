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
  await page.setContent(`<!doctype html><style>input{display:block;margin:8px;width:180px}</style>${html}`);
  return page;
}

const reading=(change='paint()')=>`<input type="number" value="40">
  <input type="range" min="0" max="100" value="50">
  <span aria-live="polite"><b>8.59</b>:1</span>
  <script>
    const [number,slider]=document.querySelectorAll('input'),live=document.querySelector('[aria-live]');
    window.events=[];
    function paint(){
      const bold=document.createElement('b');
      bold.textContent=(8.59+(Number(number.value)-40)/10+(Number(slider.value)-50)/10).toFixed(2);
      live.replaceChildren(bold,document.createTextNode(':1'));
    }
    number.oninput=event=>{events.push(['number',event.isTrusted]);${change}};
    slider.oninput=event=>{events.push(['slider',event.isTrusted]);paint()};
  </script>`;

test('numeric and slider edits follow the original live result shell across child rerenders and reversal',async t=>{
  const page=await open(t,reading());
  const live=await page.locator('[aria-live]').elementHandle();
  const effects=await discoverInputEffects(page,[],[]);
  assert(effects);
  assert.equal(effects.attempted,2);
  assert.equal(effects.notRestored,undefined);
  assert.deepEqual(effects.nodes.map(node=>[node.kind,node.affects]),[
    ['number',[2]],['slider',[2]],['output',[]],
  ]);
  assert.equal(await live!.evaluate(el=>el.isConnected),true);
  assert.equal(await page.locator('[aria-live]').textContent(),'8.59:1');
  assert.deepEqual(await page.locator('input').evaluateAll(els=>els.map(el=>(el as HTMLInputElement).value)),['40','50']);
  const events=await page.evaluate<[string,boolean][]>('events');
  assert(events.some(([kind])=>kind==='number') && events.some(([kind])=>kind==='slider'));
  assert(events.every(([,trusted])=>trusted));
  assert.doesNotMatch(JSON.stringify(effects),/8\.59|8\.69|:1/);
});

test('removing, hiding or replacing the live shell fails even if an identical result reappears',async t=>{
  for (const change of [
    'if(number.value!=="40")live.remove()',
    'if(number.value!=="40")live.style.opacity="0"',
    'if(number.value!=="40")live.replaceWith(live.cloneNode(true))',
  ]) {
    const page=await open(t,reading(change));
    const effects=await discoverInputEffects(page,[],[]);
    assert(effects?.notRestored);
    assert(effects.unresolved?.includes('missing'));
    assert.equal(effects.attempted,1);
    assert.equal(await page.locator('input').first().inputValue(),'40');
  }
});

test('a live result changed on reversal is not treated as restored',async t=>{
  const page=await open(t,reading('paint();if(number.value==="40")live.lastChild.textContent=":2"'));
  const effects=await discoverInputEffects(page,[],[]);
  assert(effects?.notRestored);
  assert(effects.unresolved?.includes('output'));
  assert(!effects.unresolved?.includes('missing'));
  assert.equal(effects.attempted,1);
  assert.equal(await page.locator('[aria-live]').textContent(),'8.59:2');

  const hiddenChild=await open(t,reading('if(number.value!=="40")live.firstElementChild.style.opacity="0"'));
  const hidden=await discoverInputEffects(hiddenChild,[],[]);
  assert(hidden?.notRestored);
  assert(hidden.unresolved?.includes('output'));
  assert.equal(await hiddenChild.locator('[aria-live]').textContent(),'8.59:1');
});

test('live prose with digits is not promoted as a result, nor is a numeric result turning into prose',async t=>{
  const prose=await open(t,`<input type="number" value="40"><span aria-live="polite"><b>8.59</b> results in 2 places</span>
    <script>const input=document.querySelector('input'),bold=document.querySelector('b');input.oninput=()=>bold.textContent=String(Number(input.value)/10)</script>`);
  assert.equal(await discoverInputEffects(prose,[],[]),undefined);

  const page=await open(t,reading('live.replaceChildren(document.createTextNode(number.value==="40"?"8.59:1":"Result 9 in 2 places"))'));
  const effects=await discoverInputEffects(page,[],[]);
  assert(effects);
  assert.equal(effects.attempted,2);
  assert.equal(effects.notRestored,undefined);
  // Only the independent slider still produces a numeric readout.
  assert.deepEqual(effects.nodes.map(node=>[node.kind,node.affects]),[['slider',[1]],['output',[]]]);
  assert.equal(await page.locator('[aria-live]').textContent(),'8.59:1');
});
