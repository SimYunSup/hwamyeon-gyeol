import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { measureAction } from '../src/screen/action-scope.ts';
import { capturePage } from '../src/screen/capture-screen.ts';
import { compileScreen, renderBoard } from '../src/screen/screen-system.ts';
import { taskLayout, checkTaskLayout } from '../src/screen/task-layout.ts';
import { snapshotEvidence } from '../src/review/domain-eval.ts';

test('목록의 누락·중복·일반 문구와 그림이 속한 실제 버튼을 구분한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 500, height: 400 } });
  await page.setContent(`<style>body{margin:0}button{position:absolute;left:30px;top:45px;width:110px;height:60px}
    svg{width:18px;height:18px}</style>
    <button id="button"><span id="caption">Go</span><svg viewBox="0 0 18 18"><path id="path" d="M1 1h16v16H1z"/></svg></button>
    <div id="plain">ordinary copy</div><button style="left:210px">Other</button>`);
  assert.deepEqual(await page.locator('.absent').evaluateAll(measureAction), { state: 'missing' });
  assert.deepEqual(await page.locator('button').evaluateAll(measureAction), { state: 'ambiguous' });
  assert.deepEqual(await page.locator('#plain').evaluate(measureAction), { state: 'unresolved' });
  const viaPath = await page.locator('#path').evaluate(measureAction);
  assert.equal(viaPath.state, 'hit');
  assert.deepEqual(viaPath.box, [30, 45, 110, 60]);
  assert.equal(viaPath.kind, 'graphic');
  assert(viaPath.cue && viaPath.cue[2] < viaPath.box![2]);
  const bulk = await page.locator('#button').evaluateAll(measureAction);
  assert.equal(bulk.kind, 'graphic');
  assert.deepEqual(bulk.box, viaPath.box);
  const premeasured = await page.locator('#button').evaluate(el => {
    const r = el.getBoundingClientRect();
    return [r.left + scrollX, r.top + scrollY, r.width, r.height] as [number, number, number, number];
  });
  assert.deepEqual((await page.locator('#button').evaluate(measureAction, premeasured)).box, bulk.box);
  const caption = await page.locator('#caption').evaluate(measureAction);
  assert.equal(caption.kind, 'content');
  assert.deepEqual(caption.box, viaPath.box);
  assert.notDeepEqual(caption.cue, viaPath.cue);
});

test('레이블 안의 독립 링크와 멀리 떨어진 입력까지 선택 범위에 합치지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`<style>body{margin:0}input{position:absolute;left:20px;top:20px;width:20px;height:20px}
    label{position:absolute;left:300px;top:20px;width:200px;height:60px;background:#ddd}
    a{position:absolute;left:80px;top:5px;width:70px;height:40px;background:blue;color:white}</style>
    <input id="c" type="checkbox"><label for="c"><span id="label-text">Option</span><a id="link" href="#else">Other</a></label>`);
  const input = await page.locator('#c').evaluate(measureAction);
  assert.equal(input.state, 'hit');
  assert(input.box && input.box[0]+input.box[2]<300);
  assert.equal(input.cue,undefined);
  const label = await page.locator('#label-text').evaluate(measureAction);
  assert.equal(label.state, 'partial'); // Its own anchor occupies one of the label's sample points.
  assert.equal(label.box?.[0], 300);
  assert.equal(label.kind, 'label');
  assert.equal((await page.locator('#link').evaluate(measureAction)).state, 'hit');
  await page.locator('#c').evaluate(el => { (el as HTMLElement).style.opacity = '0'; });
  const proxy = await page.locator('#c').evaluate(measureAction);
  assert.equal(proxy.state, 'partial');
  assert.equal(proxy.box?.[0], 300);
  assert.equal(proxy.cue?.[0], input.box?.[0]);
  assert.equal(proxy.kind, 'label');
});

test('독립 명령이 없는 선택 행은 작은 입력을 포함한 레이블 전체가 대표 위치다', async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.setContent(`<style>
    label{display:flex;align-items:center;width:280px;height:44px}
    input{width:20px;height:20px}
  </style>
    <label><input type="checkbox">프로젝트</label>
    <label><input type="checkbox">동의<a href="#terms">약관</a></label>`);
  const snapshot=await capturePage(page);
  const rows=snapshot.domainRegions!.filter(r=>r.basis==='labelControl');
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0].box.slice(2),[280,44]);
  assert.deepEqual(rows[0].targets?.[0].slice(2),[20,20]);
  const separate=await page.locator('input').last().evaluate(measureAction);
  assert.deepEqual(separate.box?.slice(2),[20,20]);
  assert.notDeepEqual((await page.locator('a').evaluate(measureAction)).box,separate.box);
});

test('상속된 비활성·ARIA 선언·inert·포인터 제한·비표시를 구분한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`<style>button{width:110px;height:35px} .no-pointer{pointer-events:none}
    #restored{pointer-events:auto}</style>
    <fieldset disabled><legend><button id="legend">Allowed</button></legend><button id="disabled">Disabled</button></fieldset>
    <div aria-disabled="true"><button id="aria">ARIA</button></div>
    <div inert><button id="inert">Inert</button></div>
    <div class="no-pointer"><button id="pointer">Pointer</button><button id="restored">Restored</button></div>
    <button id="hidden" hidden>Hidden</button>
    <button id="transparent" style="opacity:0">Invisible</button>
    <button id="external" style="position:absolute;left:1500px;top:20px">Far</button>`);
  for (const [id, state] of Object.entries({ legend: 'hit', disabled: 'disabled', aria: 'aria-disabled',
    inert: 'inert', pointer: 'pointer-none', restored: 'hit', hidden: 'hidden',
    transparent: 'hidden', external: 'offscreen' })) {
    assert.equal((await page.locator(`#${id}`).evaluate(measureAction)).state, state, id);
  }
});

test('다른 요소의 전체·부분 가림과 스크롤 영역의 잘림을 구분한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 500, height: 300 } });
  await page.setContent(`<style>body{margin:0}button{position:absolute;left:50px;top:40px;width:100px;height:80px}
    #overlay{position:absolute;left:50px;top:40px;width:100px;height:80px;background:#444;z-index:2}
    #clip{position:absolute;left:200px;top:40px;width:50px;height:60px;overflow:hidden}
    #clipped{position:absolute;left:0;top:0;width:100px;height:60px}</style>
    <button id="covered">Behind</button><div id="overlay"></div>
    <div id="clip"><button id="clipped">Half</button></div>`);
  assert.equal((await page.locator('#covered').evaluate(measureAction)).state, 'blocked');
  await page.locator('#overlay').evaluate(el => { (el as HTMLElement).style.width = '45px'; });
  assert.equal((await page.locator('#covered').evaluate(measureAction)).state, 'partial');
  await page.locator('#overlay').evaluate(el => { (el as HTMLElement).style.pointerEvents = 'none'; });
  assert.equal((await page.locator('#covered').evaluate(measureAction)).state, 'hit');
  const clipped = await page.locator('#clipped').evaluate(measureAction);
  assert.deepEqual(clipped.box, [200, 40, 50, 60]);
  assert.equal(clipped.state, 'hit');
});

test('열린 섀도 트리의 슬롯에 넣은 그림은 바깥 카드가 아니라 안쪽 버튼에 속한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent('<div id="card" role="button" style="width:120px;height:80px"></div>');
  await page.locator('#card').evaluate(el => {
    const shadow = el.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<button id="inner" style="width:100px;height:55px"><slot></slot></button>';
    el.innerHTML = '<svg slot="" width="16" height="16"><path id="icon" d="M1 1h14v14H1z"/></svg>';
  });
  const path = await page.locator('#icon').evaluate(measureAction);
  assert.equal(path.state, 'hit');
  assert.equal(path.kind, 'graphic');
  assert(path.box && path.box[2] >= 100);
  assert.equal((await page.locator('#card').evaluate(measureAction)).state, 'partial');
});

test('중첩된 섀도 버튼의 슬롯 글자도 눌리지만 다른 요소가 가린 글자는 예외다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true});
  await page.setContent('<div id="tools"></div>');
  await page.locator('#tools').evaluate(tools => {
    const root = tools.attachShadow({mode:'open'});
    root.innerHTML = '<div id="action">포맷 (2space)</div>';
    const host = root.querySelector('#action')!;
    host.attachShadow({mode:'open'}).innerHTML =
      '<button style="width:120px;height:38px;font-size:14px"><slot></slot></button>';
    host.addEventListener('click', event => {
      if (event.composedPath().includes(host.shadowRoot!.querySelector('button')!)) tools.textContent = 'formatted';
    });
  });
  const action = page.getByRole('button',{name:'포맷 (2space)'});
  assert.equal((await action.evaluate(measureAction)).state,'hit');
  await action.click();
  assert.equal(await page.locator('#tools').textContent(),'formatted');
  await action.evaluate(button => {
    const cover = document.createElement('div');
    const {x,y,width} = button.getBoundingClientRect();
    cover.style.cssText = `position:fixed;top:${y+13}px;left:${x}px;width:${width}px;height:12px;background:white`;
    document.body.append(cover);
  });
  assert.equal((await action.evaluate(measureAction)).state,'partial');
});

test('같은 스타일의 버튼도 위치별로 도달을 검사하고 원본에서 내부 그림과 조작 범위를 함께 보여 준다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true,viewport:{width:480,height:600}});
  page.setDefaultTimeout(3500);
  await page.setContent(`<style>
    body{margin:0}button{position:relative;display:block;color:black;background:white;width:140px;height:48px}
    #cover{position:absolute;left:0;top:48px;width:140px;height:48px}
  </style>
    <button id="execute" onclick="throw Error('unexpected action')"><svg width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="6"/></svg>비공개 명령</button>
    <button>가려진 명령</button><button disabled>실행 제한</button><div id="cover"></div>
    <input><output>결과</output>`);
  const shot=await capturePage(page);
  const regions=shot.domainRegions!;
  const scope=regions.find(r=>r.basis==='graphicControl')!;
  assert.deepEqual(scope.box,[0,0,140,48]);
  assert.equal(scope.targets!.length,1);
  assert.deepEqual(regions.filter(r=>r.signals.includes('actionLimit')).map(r=>[r.basis,r.box[1]]),
    [['blocked',48],['disabled',96]]);
  const data=snapshotEvidence(shot);
  assert.doesNotMatch(JSON.stringify(data),/비공개 명령|실행 제한|data:image/);
  const read=(action:string)=>taskLayout(page,{action,input:'input',result:'output'});
  const measured=await read('#execute svg');
  assert.equal(measured.action.width,140);
  for (const [selector,problem] of [['button:nth-of-type(2)',/가림/],['button:disabled',/비활성/]] as const)
    assert.match(checkTaskLayout(await read(selector),{arrangement:'sequential'}).join(' '),problem);
  await assert.rejects(read('#absent'),/대상이 없습니다/);
  await assert.rejects(read('button'),/여러 개/);

  await page.setContent(renderBoard(shot,compileScreen(shot)).html);
  assert.equal(await page.locator('.inventory-card[data-kind=icon]').count(),0);
  await page.locator('#researchMode').click();
  await page.getByRole('link',{name:'누를 수 있는 곳 보기'}).click();
  const evidence=page.locator('#discovery li:visible');
  await evidence.locator('img').first().waitFor();
  assert.equal(await evidence.locator('img').count(),2);
  assert.match(await evidence.innerText(),/버튼·링크 전체.*확대/s);
  await page.locator('#inventorySearch').fill('비활성');
  assert.match(await evidence.innerText(),/비활성/);
  assert.equal(await evidence.locator('img').count(),1);
  assert(await page.locator('#export').isDisabled());
});
