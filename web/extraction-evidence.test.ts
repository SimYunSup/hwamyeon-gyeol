import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {compareExtraction,readExtraction,readTokenTarget} from './extraction-evidence.ts';

test('두 화면에서 보인 부품과 목록의 반복을 구분하고, 인용한 속성과 실제 적용값이 맞을 때만 원본 일치로 센다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.setContent(`<!doctype html><style>
    :root{--base:#123;--ink:var(--base);--label:14px;--pad:14px;--unit:4px;--unused:#888;--late:#000}
    body{--face:monospace;font-family:var(--face)}
    .money{color:var(--ink);font-size:var(--label);padding:var(--pad)}
    .row{display:flex;gap:calc(2 * var(--unit))}.row i{color:var(--late)}.row i{color:#999}
  </style><button onclick="list.hidden=true;item.hidden=false">상세로</button><main>
    <section id="list"><div class="row"><i>1</i><b class="money">10,000원</b></div><div class="row"><i>2</i><b class="money">3,000원</b></div></section>
    <section id="item" hidden><b class="money">12,500원</b><span hidden class="row">비공개</span></section>
  </main>`);
  const inventory={
    components:['.row','.money','['].map(selector=>({name:selector,selector,implementation:selector,source:'목록',reason:'가격 구분'})),
    tokens:[['--ink','#123','color'],['--label','14px','size'],['--pad','14px','size'],['--unit','4px','gap'],['--late','#000','color'],['--unused','#888','missing']]
      .map(([name,value,id])=>({name,value,source:[id],reason:'원본에서 추출'})),
  };
  const first=await readExtraction(page,'list',inventory);
  const price=await readTokenTarget(page.locator('.money').first(),'font-size');
  assert.deepEqual(price,{property:'font-size',actual:'14px',variables:[{name:'--label',value:'14px'}]});
  const ink=await readTokenTarget(page.locator('.money').first(),'color');
  assert.equal(ink?.actual,'#112233');
  assert.deepEqual(ink?.variables.map(v=>v.name).sort(),['--base','--ink']);
  await page.getByText('상세로').click();
  const second=await readExtraction(page,'item',inventory);
  const report=compareExtraction(inventory,[
    {id:'color',screen:'item',kind:'color',value:'#112233'},
    {id:'size',screen:'list',kind:'font-size',value:'14px'},
    {id:'gap',screen:'list',kind:'gap',value:'4px'},
  ],[first,second]);
  assert.deepEqual(report.components.map(p=>p.screens),[['list'],['list','item'],[]]);
  assert(report.components[2].invalidSelector);
  assert.deepEqual(report.tokens.filter(t=>t.matched.length).map(t=>t.name),['--ink','--label']);
  assert.deepEqual(report.tokens.filter(t=>!t.screens.length).map(t=>t.name),['--late','--unused']);
  assert.deepEqual(report.tokens.at(-1)?.unknown,['missing']);
  assert.deepEqual(report.unlisted.sort(),['--base','--face']);
  assert(report.tokens[3].uses.some(u=>u.rendered==='8px'));
});
