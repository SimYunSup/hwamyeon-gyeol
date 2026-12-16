import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {chromium,type Browser} from 'playwright';
import {capturePage} from '../src/screen/capture-screen.ts';
import {withAdsHidden} from '../src/screen/capture-ads.ts';
import {combineScreens,compileScreen,renderBoard} from '../src/screen/screen-system.ts';
import {componentInventory} from '../src/screen/screen-inventory.ts';
import {createReview} from '../src/screen/screen-review.ts';
import type {Snapshot} from '../src/screen/observe-screen.ts';

let browser:Browser;
before(async()=>{browser=await chromium.launch()});
after(async()=>{await browser.close()});
const size={width:1080,height:790};

test('광고만 접고 남은 컨트롤의 사진과 좌표를 같이 옮긴 뒤 원본을 복원한다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  await page.setContent(`<!doctype html><style>body{margin:0}button{display:block;width:100px;height:42px}</style>
    <div class="ad-wrapper" style="height:200px"><div data-ad-slot="123"><button>광고 링크</button></div></div>
    <div class="banner" id="header"><button>서비스 안내</button></div>
    <aside aria-label="이용 약관"><button>동의 설정</button></aside>
    <div id="shadow"></div><script>document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<aside aria-label="광고"><button>광고</button></aside>'</script>`);
  const original=await capturePage(page);
  const hidden=await capturePage(page,false,true);
  const buttons=(s:Snapshot)=>s.variants.filter(v=>v.role==='button').reduce((n,v)=>n+v.count,0);
  assert.equal(buttons(original),4);assert.equal(buttons(hidden),2);
  assert.deepEqual(hidden.adExclusions,[2]);assert.equal(original.adExclusions,undefined);
  const button=hidden.variants.find(v=>v.role==='button')!;
  assert.deepEqual(button.box,[0,0,100,42]);assert.ok(button.image?.startsWith('data:image/webp;base64,'));
  assert.equal((await page.locator('#header button').boundingBox())!.y,200);
  assert.equal(await page.getByRole('button').count(),4);
  assert.deepEqual(combineScreens([{name:'전체',snapshot:original},{name:'정리',snapshot:hidden}]).adExclusions,[null,2]);
  await assert.rejects(withAdsHidden(page,async()=>{throw Error('중단')}),/중단/);
  assert.equal(await page.locator('.ad-wrapper').isVisible(),true);
  assert.equal(await page.evaluate(()=>document.adoptedStyleSheets.length),0);
});

test('촬영 시 접히는 배너 아래의 문구는 이동한 위치에서 잘라 낸다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  await page.setContent(`<style>
    body,h2{margin:0}#spacer{animation:collapse 60s steps(1,end) forwards}
    @keyframes collapse{from{height:1260px}to{height:920px}}
    h2{width:220px;height:40px;font-size:22px}
    </style><div id="spacer"></div><h2>다음 섹션</h2>`);
  const snapshot=await capturePage(page);
  const heading=snapshot.variants.find(v=>v.role==='heading')!;
  assert.deepEqual(heading.box,[0,920,220,40]);
  assert.equal(await page.locator('h2').evaluate(n=>n.getBoundingClientRect().top),heading.box[1]);
  assert.ok(heading.image?.startsWith('data:image/webp;base64,'));
});

test('실측 도표의 변형과 출처를 바꿔 보아도 임의의 재사용 후보나 승인 결과를 만들지 않는다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(`<svg width="220" height="90" aria-label="line chart"><path d="M0 50L40 10L80 70L120 0" stroke="green" fill="none"/></svg><button>조회</button>`);
  const first=await capturePage(page);
  await page.setContent(`<svg width="160" height="80" aria-label="bar chart"><rect width="15" height="33"/><rect x="25" width="15" height="56"/><rect x="50" width="15" height="24"/></svg><input type="radio">`);
  const second=await capturePage(page);
  const combined=combineScreens([{name:'일별',snapshot:first},{name:'기간별',snapshot:second}]);
  const {pieces,...without}=combined;
  assert.ok(pieces?.length);assert.ok(pieces.every(p=>p.image&&p.box));
  const chart=componentInventory(combined).find(row=>row.kind==='chart')!;
  assert.deepEqual(chart.examples.map(e=>[e.label,e.screen]),[['선',0],['막대',1]]);
  const compiled=compileScreen(combined);assert.deepEqual(compiled.candidates,compileScreen(without).candidates);
  assert.equal(createReview(compiled).approvedCSS(),'');
  const {html}=renderBoard(combined,compiled);await page.setContent(html);
  const button=page.locator('.inventory-card[data-kind=chart]');await button.click();
  const img=page.locator('#inventoryFull img');assert.equal(await img.getAttribute('src'),pieces[0].image);
  await page.locator('#inventorySample').selectOption('1');assert.equal(await img.getAttribute('src'),pieces[1].image);
  assert.match(await page.locator('#inventoryMeta').innerText(),/기간별 · 막대/);
  assert.equal(await page.locator('#inventoryReview').isVisible(),false);
  await page.keyboard.press('Escape');await page.locator('#inventorySearch').fill('막대');
  assert.equal(await page.locator('.inventory-card').count(),1);
  assert.equal(await button.locator('img').getAttribute('src'),pieces[1].image);
  await page.locator('#inventorySource').selectOption('0');assert(await page.locator('#inventoryEmpty').isVisible());
  await page.locator('#inventoryAll').click();await page.locator('.inventory-card[data-kind=button]').click();
  await page.locator('#inventoryReview').click();assert(await page.locator('#candidates').isVisible());
  assert.equal(await page.locator('#export').isDisabled(),true);assert.deepEqual(errors,[]);
});

test('로고·제목·출처와 링크 목록은 원본에 두고 같은 스타일의 실제 링크와 그림은 유지한다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  const art="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='96' height='48' fill='green'/%3E%3C/svg%3E";
  await page.setContent(`<header><a class="wordmark" href="#home"><img alt="서비스 로고" width="96" height="48" src="${art}"></a></header>
    <h2>색인</h2><p>출처</p><label for="query">검색어</label><input id="query">
    <nav><ul><li><a href="#one" aria-current="page">목록</a></li><li><a href="#two">소개</a></li></ul></nav>
    <ul>${['a','b'].map(id=>`<li><a href="#${id}"><img src="${art}" width="16" height="16" alt="${id}"></a></li>`).join('')}</ul>
    <img alt="표지" width="96" height="48" src="${art}">`);
  const snapshot=await capturePage(page);
  const families=componentInventory(snapshot);
  assert.ok(snapshot.variants.some(v=>v.role==='heading'&&v.image));
  assert.ok(snapshot.variants.some(v=>v.role==='image'&&v.contextOnly&&v.image));
  assert.ok(snapshot.variants.some(v=>v.role==='link'&&v.contextOnly&&v.image));
  assert.ok(!families.some(row=>['heading','label','text','navigation','menu','itemList','CardLink'].includes(row.kind)));
  assert.equal(families.find(row=>row.kind==='link')!.examples.reduce((n,e)=>n+e.count,0),4);
  assert.ok(families.find(row=>row.kind==='image')!.examples.some(e=>e.box?.[2]===96));
  const {candidates}=compileScreen(snapshot);
  assert.ok(candidates.every(c=>!c.groups.length&&c.variants.every(i=>!snapshot.variants[i].contextOnly)));
});

test('같은 대상을 조작하는 컨트롤과 하위 목록을 여는 메뉴는 관찰하되 동작 검증과 구별한다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  await page.setContent(`<div role="toolbar"><button aria-controls="photos">이전</button><button aria-controls="photos">다음</button></div>
    <output id="photos">2</output>
    <nav><button aria-expanded="false" aria-controls="more">더 보기</button><a href="#index">목록</a>
      <ul hidden id="more"><li><a href="#details">상세</a></li></ul></nav>
    <script>
      const photos=document.querySelector('output');
      const [back,next,toggle]=document.querySelectorAll('button');
      back.onclick=()=>photos.value--;next.onclick=()=>photos.value++;
      toggle.onclick=()=>{const list=document.querySelector('ul');list.hidden=!list.hidden;toggle.setAttribute('aria-expanded',String(!list.hidden))};
    </script>`);
  await page.getByRole('button',{name:'다음'}).click();
  assert.equal(await page.locator('output').innerText(),'3');
  await page.getByRole('button',{name:'이전'}).click();
  assert.equal(await page.locator('output').innerText(),'2');
  await page.getByRole('button',{name:'더 보기'}).click();
  assert.ok(await page.getByRole('link',{name:'상세'}).isVisible());
  const snapshot=await capturePage(page);
  const families=componentInventory(snapshot);
  assert.deepEqual(families.flatMap(row=>row.examples.filter(e=>e.source==='group').map(e=>snapshot.groups[e.id].interaction)).sort(),
    ['sharedTarget','submenu']);
  const compiled=compileScreen(snapshot);
  assert.ok(compiled.plans.some(plan=>plan.name==='Navigation'));
  assert.ok(compiled.candidates.every(c=>c.guardrail?.allowed[0]==='hold'));
  assert.equal(createReview(compiled).approvedCSS(),'');
});

test('캔버스 단독 화면도 남기되 외부 변형 문자열과 잘못된 수집 좌표는 거부한다',()=>{
  const source:Snapshot={schema:'screen-styles/1',viewport:[800,600],variants:[],groups:[],pieces:[{kind:'chart',variant:'bar',count:1}]};
  assert.deepEqual(compileScreen(source).candidates,[]);
  for(const invalid of [{variant:'__proto__'},{kind:'toString'},{count:-1},{box:[0,0,120,0]},{screen:8}]){
    assert.throws(()=>compileScreen({...source,pieces:[{...source.pieces![0],...invalid} as NonNullable<Snapshot['pieces']>[number]]}));
  }
  assert.throws(()=>compileScreen({...source,adExclusions:[1,2]}),/광고/);
});
