import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {chromium,type Browser} from 'playwright';
import {capturePage} from '../src/screen/capture-screen.ts';
import {withAdsHidden} from '../src/screen/capture-ads.ts';
import {combineScreens,compileScreen,renderBoard} from '../src/screen/screen-system.ts';
import {componentInventory} from '../src/screen/screen-inventory.ts';
import {currentSystem} from '../src/screen/screen-baseline.ts';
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
  const back=page.getByRole('button',{name:'이전 표본'}),next=page.getByRole('button',{name:'다음 표본'});
  assert(await back.isDisabled());
  await next.press('Enter');
  assert.equal(await img.getAttribute('src'),pieces[1].image);
  assert.match(await page.locator('#inventoryMeta').innerText(),/기간별 · 막대/);
  assert(await next.isDisabled());
  await back.press('Enter');
  assert.equal(await img.getAttribute('src'),pieces[0].image);
  await page.locator('#inventorySample').selectOption('1');assert.equal(await img.getAttribute('src'),pieces[1].image);
  assert.match(await page.locator('#inventoryMeta').innerText(),/기간별 · 막대/);
  assert.equal(await page.locator('#inventoryReview').isVisible(),false);
  await page.keyboard.press('Escape');await page.locator('#inventorySearch').fill('막대');
  assert.equal(await page.locator('.inventory-card').count(),1);
  assert.equal(await button.locator('img').getAttribute('src'),pieces[1].image);
  await page.locator('#inventorySource').selectOption('0');assert(await page.locator('#inventoryEmpty').isVisible());
  await page.locator('#inventoryAll').click();
  await page.locator('#inventoryNav').getByRole('button',{name:/액션/}).press('Enter');
  assert.equal(await page.locator('.inventory-card').count(),1);
  await page.locator('.inventory-card[data-kind=button]').click();
  assert(await page.locator('#samplePicker').isHidden());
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
  assert.ok(snapshot.variants.some(v=>v.role==='image'&&!v.contextOnly&&v.image&&v.box?.[2]===96));
  assert.ok(!families.some(row=>row.kind==='image'));
  const {candidates}=compileScreen(snapshot);
  assert.ok(candidates.every(c=>!c.groups.length&&c.variants.every(i=>!snapshot.variants[i].contextOnly)));
});

test('원본에 그림을 보존하고 사람을 식별하는 사진만 아바타로 보여 준다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  const art="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='96' height='96' fill='green'/%3E%3C/svg%3E";
  await page.setContent(`<style>img{width:96px;height:96px;border-radius:50%}</style>
    <article><img src="${art}" alt="도서 표지"><h2>목차</h2><button>읽기</button></article>
    <img src="${art}" alt="서비스 로고" class="avatar">
    <img src="${art}" alt="보호된이름 기사 사진" style="border-radius:0;width:62px">
    <user-avatar></user-avatar><script>document.querySelector('user-avatar').attachShadow({mode:'open'}).innerHTML=
      '<img width="62" height="68" alt="보호된이름" src="${art.replaceAll("'","%27")}">'</script>`);
  const snapshot=await capturePage(page);
  assert.doesNotMatch(JSON.stringify(snapshot),/보호된이름|data:image\/svg/);
  const families=componentInventory(snapshot);
  const avatar=families.find(row=>row.kind==='avatar')!;
  assert.equal(avatar.name,'아바타');
  assert.deepEqual(avatar.examples.map(e=>[e.count,e.box?.[2]]),[[2,62]]);
  assert.ok(!families.some(row=>row.kind==='image'));
  const card=families.find(row=>row.kind==='card')!.examples[0];
  assert.ok(snapshot.groups[card.id].parts.some(i=>snapshot.variants[i].role==='image'));
  const {html}=renderBoard(snapshot,compileScreen(snapshot));await page.setContent(html);
  assert.equal(await page.locator('.inventory-card[data-kind=image]').count(),0);
  assert.equal(await page.locator('.inventory-card[data-kind=card] img').getAttribute('src'),snapshot.groups[card.id].image);
  assert.equal(await page.locator('.inventory-card[data-kind=avatar] img').getAttribute('src'),snapshot.pieces![avatar.examples[0].id].image);
  const portrait=page.locator('.inventory-card[data-kind=avatar]');
  assert.match(await portrait.innerText(),/프로필.*표지/);
  await portrait.click();
  assert.match(await page.locator('#inventoryBasis').innerText(),/분류 근거.*인물/);
  await page.keyboard.press('Escape');
  await page.locator('.inventory-card[data-kind=card]').click();
  assert.match(await page.locator('#inventoryBasis').innerText(),/내부 버튼.*본문/);
  assert.doesNotMatch(await page.locator('#inventoryBasis').innerText(),/아바타/);
});

test('그림 위의 지역 조작 영역을 지도 하나로 촬영하고 독립 조작은 남긴다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  await page.setContent(`<region-picker></region-picker>
    <script>document.querySelector('region-picker').attachShadow({mode:'open'}).innerHTML=\`
      <div style="position:relative;width:200px" role="group" aria-label="지도에서 지역 선택">
      <img width="200" height="130" alt="지역 지도" style="display:block">
      <svg style="position:absolute;inset:0;pointer-events:none" width="200" height="130">
        <polygon role="radio" aria-checked="true" tabindex="0" points="0,0 60,0 60,80" aria-label="도시이름" style="pointer-events:all"/>
        <polygon role="radio" aria-checked="false" tabindex="-1" points="130,0 190,0 130,80" aria-label="다른이름" style="pointer-events:all"/>
      </svg><button style="position:absolute;right:0;bottom:0">초기화</button>
      </div>\`</script>`);
  const snapshot=await capturePage(page);
  const rows=componentInventory(snapshot);
  const map=rows.find(row=>row.kind==='regionMap')!;
  assert.equal(map.name,'지역 선택 지도');
  assert.deepEqual(map.examples.map(e=>[e.count,e.box?.slice(2)]),[[1,[200,130]]]);
  assert.ok(snapshot.pieces![map.examples[0].id].image);
  assert.ok(snapshot.variants.some(v=>v.role==='image'&&v.image));
  assert.ok(!rows.some(row=>['image','radio','buttonGroup','icon'].includes(row.kind)));
  assert.equal(rows.find(row=>row.kind==='button')!.examples[0].count,1);
  assert.deepEqual(currentSystem(snapshot,[],new Map()).sources.RegionMap,['단일 화면']);
  assert.doesNotMatch(JSON.stringify(snapshot),/도시이름|다른이름/);
  assert.deepEqual(compileScreen(snapshot).plans.map(p=>p.name),['Button']);
});

test('체크 카드의 상태와 일반 체크박스를 구별하고 독립 실행 버튼이 있는 카드를 합치지 않는다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  await page.setContent(`<style>.card{display:block;width:240px;padding:10px;border:1px solid}</style>
    <section><label class="card"><input type="checkbox" checked><strong>개별선택</strong><span>500원</span></label>
    <label class="card"><input type="checkbox"><strong>별도선택</strong><span>900원</span></label></section>
    <input id="linked" type="checkbox"><label for="linked" class="card"><b>묶음선택</b><small>1,000원</small></label>
    <div role="checkbox" aria-checked="mixed" class="card"><strong>여러 항목</strong><p>일부만 선택</p></div>
    <label><input type="checkbox"><span>유지</span></label>
    <article><h2>상세</h2><input type="checkbox"><button>미리 듣기</button></article>
    <label class="card"><input type="checkbox"><b>제목</b> 설명 <a href="#terms">약관</a></label>
    <label class="card"><input type="checkbox"><b>제목</b> 설명 <input type="checkbox"></label>`);
  const snapshot=await capturePage(page);
  assert.doesNotMatch(JSON.stringify(snapshot),/개별선택|별도선택|묶음선택/);
  const families=componentInventory(snapshot);
  const cards=families.find(row=>row.kind==='cardCheckbox')!;
  assert.equal(cards.name,'카드형 체크박스');
  assert.deepEqual(cards.examples.map(e=>[e.label,e.count,e.box?.[2]]),[['선택',1,262],['미선택',2,262],['부분 선택',1,262]]);
  assert.ok(cards.examples.every(e=>snapshot.pieces![e.id].image));
  assert.equal(families.find(row=>row.kind==='checkbox')!.examples.reduce((n,e)=>n+e.count,0),5);
  assert.ok(!families.some(row=>row.kind==='cardGroup'));
  assert.equal(families.find(row=>row.kind==='card')!.examples.length,1);
  assert.ok(compileScreen(snapshot).candidates.every(c=>c.guardrail?.allowed[0]==='hold'));
});

test('한 줄 선택 카드도 복수·단일 동작을 나누고 같은 카드를 입력과 별도 위치로 중복 표시하지 않는다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});
  t.after(()=>page.close());
  page.setDefaultTimeout(3500);
  const options=(type:string,name:string)=>`<fieldset><legend>${name}</legend>
    <label class="tile"><input type="${type}" name="${name}"><span>첫 항목</span></label>
    <label class="tile"><input type="${type}" name="${name}"><span>둘째 항목</span></label></fieldset>`;
  const screen=async(width:number)=>{
    await page.setContent(`<style>.tile{display:flex;align-items:center;box-sizing:border-box;border:1px solid;padding:8px;width:${width}px;height:44px}</style>
      ${options('checkbox','project')}${options('radio','size')}${options('radio','timeline')}`);
    const choices=page.locator('.tile');
    for(const i of [0,1,2,3,4])await choices.nth(i).click({position:{x:width-12,y:22}});
    assert.deepEqual(await page.locator('input').evaluateAll(ns=>ns.map(el=>(el as HTMLInputElement).checked)),[true,true,false,true,true,false]);
    return capturePage(page);
  };
  const first=await screen(280);
  assert.deepEqual(first.domainRegions?.map(r=>[r.signals,r.count]),[
    [['cardCheckbox'],2],[['cardRadio'],2],[['cardRadio'],2],
  ]);
  const inventory=componentInventory(first);
  assert(!inventory.some(f=>['radio','checkbox'].includes(f.kind)));
  assert.equal(inventory.find(f=>f.kind==='cardRadio')!.examples.reduce((n,e)=>n+e.count,0),4);
  const combined=combineScreens([{name:'문의',snapshot:first},{name:'지원서',snapshot:await screen(200)}]);
  const input=compileScreen(combined);
  assert.equal(input.branches.candidates.length,0);
  await page.setContent(renderBoard(combined,input).html);
  const sheet=page.locator('#componentSheet');
  const liveOptions=sheet.locator('.choice-options input');
  await sheet.getByLabel('label',{exact:true}).fill('관심 분야 <A>');
  await sheet.getByLabel('hint',{exact:true}).fill('선택 사항');
  await sheet.getByLabel('value',{exact:true}).fill('a"b');
  await sheet.getByLabel('name · 그룹').fill('interests');
  await sheet.getByLabel('indeterminate').check();
  assert(await liveOptions.first().evaluate((n:HTMLInputElement)=>n.indeterminate));
  await sheet.getByRole('checkbox',{name:'관심 분야 <A>'}).press('Space');
  assert.equal(await sheet.locator('output').innerText(),'onChange(true, "a\\\"b")');
  await liveOptions.nth(1).check();
  assert.deepEqual(await sheet.locator('form').evaluate((n:HTMLFormElement)=>new FormData(n).getAll('interests')),['a"b','sms']);
  await sheet.getByLabel('disabled').check();
  assert(await liveOptions.first().isDisabled());
  const code=await sheet.locator('pre').innerText();
  assert(code.includes('a\\\"b')&&code.includes('disabled: true')&&code.includes('선택 사항'));
  assert.equal(await sheet.locator('pre a').count(),0);
  await page.locator('#inventorySearch').fill('CardRadio');
  assert.equal(await sheet.getByLabel('indeterminate').count(),0);
  await liveOptions.first().check();
  await liveOptions.first().press('ArrowRight');
  assert(!await liveOptions.first().isChecked()&&await liveOptions.nth(1).isChecked());
  assert.equal(await sheet.locator('output').innerText(),'onChange("week")');
  assert(await page.locator('#export').isDisabled());
  await page.locator('#inventorySource').selectOption('1');
  const uses=page.locator('#componentEvidence .component-captures button');
  assert.equal(await uses.count(),1);
  assert.match(await uses.first().innerText(),/지원서/);
  await page.locator('#inventorySource').selectOption('');
  await page.locator('.inventory-card[data-kind=cardRadio]').click();
  const gallery=page.locator('#inventoryScreens');
  assert.equal(await gallery.locator('button img').count(),2);
  for (const [screen,name] of [[1,'지원서'],[0,'문의']] as const) {
    await gallery.getByRole('button',{name:new RegExp(name)}).click();
    const original=combined.pieces!.find(p=>p.screen===screen && p.kind==='cardRadio')!;
    const [, ,w,h]=original.box!;
    const meta=await page.locator('#inventoryMeta').innerText();
    assert(meta.startsWith(name) && meta.includes(`${w} × ${h}px`));
    assert.equal(await page.locator('#inventoryFull img').getAttribute('src'),original.image);
  }
  await page.keyboard.press('Escape');
  await page.locator('#inventorySearch').fill('카드형');
  await page.locator('#discovery summary').click();
  assert.match(await page.locator('#discovery').innerText(),/CardCheckbox.*CardRadio/s);
  assert.doesNotMatch(await page.locator('#discovery').innerText(),/조작 범위|선택 표시와 옆에/);
});

test('같은 섀도 입력이라도 카드 본문까지 레이블이 덮는 경우만 카드형으로 구분한다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  await page.setContent(`<style>article{position:relative;border:1px solid;width:300px;height:90px}
    x-pick{position:static;display:block;text-align:right}button{position:relative;z-index:1}</style>
    <article>카드<x-pick extended></x-pick><button>미리 보기</button></article>
    <article>일반<x-pick></x-pick></article>
    <script>for(const n of document.querySelectorAll('x-pick'))n.attachShadow({mode:'open'}).innerHTML=
    '<style>label{display:inline-flex;padding:4px}:host([extended]) label::before{content:\"\";position:absolute;inset:0}</style><label><input aria-label=\"선택\" type=\"checkbox\"></label>'</script>`);
  for(const row of await page.locator('article').all())await row.click({position:{x:15,y:12}});
  await page.getByRole('button').click();
  assert.deepEqual(await page.locator('input').evaluateAll(es=>es.map(e=>(e as HTMLInputElement).checked)),[true,false]);
  const data=await capturePage(page);
  const cards=data.pieces!.filter(p=>p.kind==='cardCheckbox');
  assert.deepEqual(cards.map(p=>[p.variant,p.count,p.box?.[2]]),[['checked',1,302]]);
  const families=componentInventory(data);
  assert(families.some(f=>f.kind==='checkbox') && families.some(f=>f.kind==='button'));
});

test('표면 없는 일반 입력·혼합 묶음·독립 링크·스위치·유효하지 않은 라디오 상태를 카드로 바꾸지 않는다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});
  t.after(()=>page.close());
  await page.setContent(`<style>.box{display:flex;padding:12px;border:1px solid}</style>
    <fieldset>
      <label class="box"><input type="radio" name="size">소형</label>
      <label><input type="radio" name="size">대형</label>
    </fieldset>
    <label class="box"><input type="checkbox">동의 <a href="#terms">약관</a></label>
    <label class="box"><input type="checkbox" role="switch">알림</label>
    <fieldset class="box"><label><input type="checkbox">A</label><label><input type="checkbox">B</label></fieldset>
    <div class="box" role="radio" aria-checked="mixed">잘못된 상태</div>
    <div class="box" role="radio" aria-checked="false">직접 만든 항목</div>`);
  const shot=await capturePage(page);
  assert.deepEqual(shot.pieces?.filter(p=>p.kind.startsWith('card')).map(p=>[p.kind,p.variant,p.count]),
    [['cardRadio','unchecked',2]]);
  const signals=shot.domainRegions!.flatMap(r=>r.signals);
  assert(signals.includes('radio') && signals.includes('checkbox'));
  assert(!signals.includes('cardRadio') && !signals.includes('cardCheckbox'));
});

test('내비게이션 포함·제외 근거를 출처별로 제시하고 접힌 메뉴에서도 연결된 하위 링크를 찾는다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});t.after(()=>page.close());
  await page.setContent(`<header><a href="#a">첫 화면</a><a href="#b">소개</a></header>
    <nav><ul><li><a href="#here" aria-current="page">현재</a><ul><li><a href="#static">항목</a></li></ul></li></ul></nav>
    <nav><button aria-controls="dialog" aria-expanded="false">정보</button><a href="#info">소개</a>
    <dialog id="dialog"><a href="#details">상세</a></dialog></nav>
    <header><a href="#top">홈</a><details><summary>이용 안내</summary><p>이용 전 <a href="#terms">약관</a>을 확인하세요.</p></details></header>`);
  const plain=await capturePage(page);
  await page.setContent(`<nav><details><summary>분류</summary><ul><li><a href="#child">세부 분류</a></li></ul></details></nav>
    <nav><button aria-controls="children" aria-expanded="false">둘러보기</button>
      <ul hidden id="children"><li><a href="#next">다음</a></li></ul></nav>`);
  const managed=await capturePage(page);
  const snapshot=combineScreens([{name:'링크 모음',snapshot:plain},{name:'하위 목록',snapshot:managed}]);
  const rows=componentInventory(snapshot);
  assert.deepEqual(rows.find(r=>r.kind==='navigation')!.examples.map(e=>e.screen),[1,1]);
  assert.deepEqual(currentSystem(snapshot,[],new Map()).sources.Navigation,['하위 목록']);
  assert.ok(rows.find(r=>r.kind==='link')!.examples.every(e=>e.screen===0));
  const {html}=renderBoard(snapshot,compileScreen(snapshot));await page.setContent(html);
  const note=page.locator('#inventoryNavigation');
  await page.locator('#inventorySource').selectOption('0');
  assert.match(await note.innerText(),/4곳 제외.*하위 목록/);
  assert.doesNotMatch(await note.innerText(),/포함/);
  await page.locator('#inventorySource').selectOption('1');
  assert.match(await note.innerText(),/2곳 포함.*하위 링크.*별도 확인/);
  assert.doesNotMatch(await note.innerText(),/제외/);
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

test('좁은 후보 미리보기에서 목록과 사진으로 같은 위치를 고정하고 해제할 수 있다',async t=>{
  const page=await browser.newPage({offline:true,viewport:size});
  t.after(()=>page.close());
  page.setDefaultTimeout(3500);
  await page.setContent(`<form style="display:flex;width:820px"><label for="item">항목</label>
    <input id="item" style="width:600px"><button type="button">추가</button></form>`);
  const source=await capturePage(page);
  await page.setViewportSize({width:360,height:700});
  await page.setContent(renderBoard(source,compileScreen(source)).html);
  await page.locator('#reviewMode').click();
  const stage=page.locator('.stage').first();
  const picker=stage.getByRole('combobox',{name:/원본 위치 고정/});
  await picker.selectOption({index:1});
  const first=await stage.locator('output').innerText();
  assert.match(first,/px/);
  await picker.press('Escape');
  assert.equal(await picker.inputValue(),'');
  await stage.locator('.hit-area').first().click();
  assert.equal(await picker.evaluate((s:HTMLSelectElement)=>s.selectedIndex),1);
  assert.equal(await stage.locator('output').innerText(),first);
  // Numbered options let keyboard users distinguish identical labels and sizes.
  await picker.press('2');
  assert.match(await stage.locator('output').innerText(),/^2\. .*input/);
  assert.equal(await stage.locator('[data-pinned]').getAttribute('data-part'),'1');
});

test('캔버스 단독 화면도 남기되 외부 변형 문자열과 잘못된 수집 좌표는 거부한다',()=>{
  const source:Snapshot={schema:'screen-styles/1',viewport:[800,600],variants:[],groups:[],pieces:[{kind:'chart',variant:'bar',count:1}]};
  assert.deepEqual(compileScreen(source).candidates,[]);
  for(const invalid of [{variant:'__proto__'},{kind:'toString'},{count:-1},{box:[0,0,120,0]},{screen:8}]){
    assert.throws(()=>compileScreen({...source,pieces:[{...source.pieces![0],...invalid} as NonNullable<Snapshot['pieces']>[number]]}));
  }
  assert.throws(()=>compileScreen({...source,adExclusions:[1,2]}),/광고/);
});
