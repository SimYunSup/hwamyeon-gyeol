import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {componentTokens} from './component-tokens.ts';
import {frequentAccent,rankColors} from './color-usage.ts';

test('회색·상태색·한 번만 쓰인 색을 제외하고 동작에 반복된 강조색을 고른다',()=>{
  const counts={'#ffffff':30,'#535968':17,'#2e7d32':14,'#7353ea':7,'#205cbd':3,'#ef3c26':1};
  const actions=['#535968','#ffffff','#205cbd','#ef3c26','#7353ea'];
  assert.equal(frequentAccent({counts,actions},'#6040d9'),'#7353ea');
  assert.equal(frequentAccent({counts,actions:['#ffffff','#535968','#ef3c26']},'#6040d9'),'#6040d9');
  const tied={...counts,'#205cbd':7};
  for(const order of [actions,actions.toReversed()])assert.equal(frequentAccent({counts:tied,actions:order},'#205cbd'),'#205cbd');
  assert.deepEqual(rankColors(counts).slice(0,3),[['#ffffff',30],['#535968',17],['#2e7d32',14]]);
  // A common deep navy action must not be dropped in favor of a rarer bright link.
  assert.equal(frequentAccent({counts:{'#06285d':7,'#064787':4},actions:['#064787','#06285d']},'#064787'),'#06285d');
});

test('컴포넌트 토큰은 현재 예시의 렌더링과 캐스케이드를 따른다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.setContent(`<!doctype html><style>
    :root {--ds-brand:#111111;--ds-unused:9px;--ink:#111222;--off:#ff0000;--hidden:45px}
    status-row {--ds-brand:#19734d}
    .original-choice,other-example {color:var(--off)}
  </style><main style="--space:3px;--radius:5px;--fallback:var(--space)">
    <div class="spec-view" id="status"><label class="original-choice">비교</label><demo-group></demo-group></div>
    <div class="spec-view" id="image"><demo-picture></demo-picture></div>
    <div id="gallery"><gyol-button-gallery>
      <div slot="inventory" class="bg-inventory"><button style="background:#f00">xl</button></div>
      <demo-action></demo-action>
    </gyol-button-gallery></div>
    <div class="spec-view"><other-example>다른 예시</other-example></div>
  </main>`);
  await page.evaluate(()=>{
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(`
      :host {display:flex;--status-gap:var(--absent, var(--fallback));gap:var(--status-gap);--ds-brand:#ffffff;--status-ok:var(--ds-brand);
        --status-warn:#ffcc00;--status-down:#ff1010;--status-height:18px;--status-radius:var(--radius)}
      .cell {width:12px;height:var(--status-height);background:var(--status-ok);border-radius:var(--status-radius,var(--hidden));--ds-brand:#999999}
      .warn {background:var(--status-warn)} .down {background:var(--status-down)}
      :host([offline]) .cell {background:var(--status-down)}
      @media print {.cell {background:var(--off)}}
      @supports (display:unknown) {.cell {height:var(--hidden)}}
      @container (max-width: 100px) {.cell {padding:var(--hidden)}}
    `);
    customElements.define('status-row',class extends HTMLElement{
      connectedCallback(){
        const root=this.attachShadow({mode:'open'});
        root.adoptedStyleSheets=[sheet];
        root.innerHTML='<i class="cell"></i><i class="cell warn"></i><i class="cell down" hidden></i>';
      }
    });
    customElements.define('demo-group',class extends HTMLElement{
      connectedCallback(){
        this.attachShadow({mode:'open'}).innerHTML=`<style>
          :host{display:block;width:300px;container-type:inline-size;--state:#908070}
          status-row{--ds-brand:#339966}
          #switch{color:var(--ink);border-color:var(--ink)} button{color:var(--off);background:var(--off);border:1px solid var(--off)}
          button:hover{padding:var(--hidden)}
          button:focus::after{content:'!';color:var(--state)}
          button:not(:focus)::after{content:none;color:var(--off)}
          dialog,slot span,.hidden{color:var(--off);margin:var(--hidden)}
        </style><status-row></status-row><slot><span>대체 내용</span></slot>
          <button id="switch" style="background-color:white">선택</button>
          <dialog>숨김</dialog><div class="hidden" style="opacity:0">숨김</div>`;
        this.innerHTML='<status-row style="--ds-brand:#19734d"></status-row>';
      }
    });
    customElements.define('demo-action',class extends HTMLElement{
      connectedCallback(){
        this.attachShadow({mode:'open'}).innerHTML='<button style="background:#155cd7;color:white">복사</button>';
      }
    });
    customElements.define('demo-picture',class extends HTMLElement{
      connectedCallback(){
        this.attachShadow({mode:'open'}).innerHTML=`<style>
          :host{display:flex;gap:var(--hidden);--art:url('data:image/svg+xml,<svg/>');--hidden:40px;color:var(--ink);font:var(--hidden) serif}
          img{display:block;width:96px;height:48px;border-radius:6px;background-image:var(--art)}
          dialog img{border:var(--hidden) solid red}
        </style><img alt="표식" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='48'/%3E">
        <dialog><img></dialog>`;
      }
    });
  });
  const gallery=page.locator('#gallery');
  const initial=await gallery.evaluate(componentTokens);
  assert(initial.actionColors.includes('rgb(21, 92, 215)'));
  assert(!initial.actionColors.includes('rgb(255, 0, 0)'));
  await gallery.locator('demo-action').evaluate(host=>host.style.backgroundColor='#f5f7fc');
  assert.deepEqual(await gallery.evaluate(componentTokens),initial);
  const status=page.locator('#status');
  const first=await status.evaluate(componentTokens);
  const variables=first.variables.map(({name,value})=>`${name}:${value}`).sort();
  assert.deepEqual(variables,[
    '--status-ok:#339966','--status-ok:#19734d','--ds-brand:#339966','--ds-brand:#19734d',
    '--status-warn:#ffcc00','--status-height:18px','--status-radius:5px','--radius:5px',
    '--status-gap:3px','--fallback:3px','--space:3px','--ink:#111222',
  ].sort());
  const values=Object.fromEntries(first.measurements.map(({name,values})=>[name,values]));
  assert(first.actionColors.includes('rgb(17, 18, 34)'));
  assert(!first.actionColors.includes('rgb(255, 204, 0)'));
  assert(values['색상'].includes('rgb(255, 204, 0)'));
  assert(!values['색상'].includes('rgb(255, 0, 0)'));
  assert.deepEqual(values['간격'],['3px']);
  assert(values['테두리'].includes('1px solid rgb(17, 18, 34)'));
  assert(values['글자 크기'].length);
  await status.locator('button').focus();
  await status.locator('status-row').evaluateAll(rows=>rows.forEach(row=>row.toggleAttribute('offline',true)));
  const second=await status.evaluate(componentTokens);
  assert(second.variables.some(v=>v.name==='--state'&&v.value==='#908070'));
  assert(second.variables.some(v=>v.name==='--status-down'&&v.value==='#ff1010'));
  assert(!second.variables.some(v=>['--status-warn','--status-ok','--ds-brand'].includes(v.name)));

  await page.evaluate(()=>{
    const view=document.createElement('div');
    view.id='pair';
    view.style.setProperty('--state','#315170');
    view.innerHTML=`<a style="color:var(--ink);font-size:44px">목록 보기</a>
      <span data-token-subject style="font-size:17px;color:var(--ds-brand);border:2px solid black">16,650원</span>
      <strong data-token-subject style="font-size:24px;color:var(--state);border:3px solid transparent">10,000원</strong>`;
    document.body.append(view);
  });
  const pair=await page.locator('#pair').evaluate(componentTokens);
  assert.deepEqual(pair.variables.map(v=>v.name).sort(),['--ds-brand','--state']);
  assert.deepEqual(pair.measurements.find(row=>row.name==='글자 크기')!.values.sort(),['17px','24px']);
  assert.deepEqual(pair.measurements.find(row=>row.name==='테두리')!.values,['2px solid rgb(0, 0, 0)']);

  const image=await page.locator('#image').evaluate(componentTokens);
  assert.deepEqual(image.variables,[]);
  assert.deepEqual(Object.fromEntries(image.measurements.map(({name,values})=>[name,values])),{
    '모서리 반경':['6px'],'크기':['96px × 48px'],
  });
});
