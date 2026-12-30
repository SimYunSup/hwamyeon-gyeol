import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {capturePage} from '../src/screen/capture-screen.ts';
import {compileScreen,combineScreens,renderBoard} from '../src/screen/screen-system.ts';
import {createReview} from '../src/screen/screen-review.ts';
import {componentInventory} from '../src/screen/screen-inventory.ts';
import {researchFor} from '../src/screen/ux-research.ts';
import {taskLayout,checkTaskLayout} from '../src/screen/task-layout.ts';

test('다른 화면의 표와 입력을 계산기로 단정하지 않고, 연구에서 관찰한 출처로 돌아간다',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1140,height:800}});
  await page.setContent('<h1>작업</h1><textarea>개인 문장</textarea><button>정리</button>');
  const edit=await capturePage(page,true);
  await page.setContent('<table><tr><th>기간</th><td>7일</td></tr></table>');
  const table=await capturePage(page);
  await page.setContent('<form><input value="4"><button>계산</button></form><table><tr><th>기간</th><td>4일</td></tr></table>');
  const estimate=await capturePage(page);
  const snapshot=combineScreens([{name:'편집',snapshot:edit},{name:'열람',snapshot:table},{name:'계산',snapshot:estimate}]);
  const report=researchFor(componentInventory(snapshot),snapshot);
  const topics=report.cases.map(c=>c.questions.map(q=>q.topic));
  assert(topics[0].includes('workspace'));
  assert(topics[0].includes('editor')&&!topics[0].includes('match'));
  assert(!topics[1].includes('editor')&&!topics[2].includes('editor'));
  assert(!topics[0].includes('iterate')&&!topics[1].includes('iterate'));
  assert(topics[2].includes('iterate'));
  assert.doesNotMatch(JSON.stringify(report),/개인 문장|data:image/);
  const compiled=compileScreen(snapshot);
  await page.setContent(renderBoard(snapshot,compiled).html);
  await page.getByRole('button',{name:'UX 근거'}).click();
  const panel=page.locator('#research');
  const source=panel.getByRole('combobox',{name:'대조할 화면'});
  await source.selectOption({label:'계산'});
  const question=panel.locator('section').filter({has:page.locator('a[href*="calculator-expectations"]')});
  assert.match(await question.innerText(),/적용 한계/);
  await question.getByRole('button',{name:/입력칸/}).click();
  assert.equal(await page.locator('#inventorySource option:checked').innerText(),'계산');
  await page.locator('.inventory-card[data-kind=input]').click();
  assert.match(await page.locator('#inventoryMeta').innerText(),/계산/);
  await page.keyboard.press('Escape');
  assert.equal(createReview(compiled).approvedCSS(),'');
  assert(await page.locator('#export').isDisabled());
});

test('한 화면에 검색·표·여러 선택지가 있어도 계산 명령과 별개인 연구는 붙이지 않는다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const read=async (html:string)=>{
    await page.setContent(html);
    const s=await capturePage(page);
    return researchFor(componentInventory(s),s).cases[0].questions.map(q=>q.topic);
  };
  const table='<table><tr><th>월</th><th>시각</th></tr><tr><td>3월</td><td>08:00</td></tr></table>';
  const browse=await read(`<form role="search"><input><button>검색</button></form>
    <fieldset><label><input type="checkbox">가</label><label><input type="checkbox">나</label></fieldset>
    <details><summary>설명</summary></details>${table}`);
  assert.deepEqual(browse.filter(topic=>['iterate','context','payPeriod','fields','formStudy','workspace'].includes(topic)),[]);
  const split=await read('<form><input><input></form><form><input><button>검색</button></form>');
  assert(split.includes('fields')&&!split.includes('formStudy'));
  const calc=await read(`<form><input><input><input type="submit" value="Calculate"></form>${table}`);
  assert(calc.includes('iterate')&&calc.includes('context')&&!calc.includes('payPeriod'));
  const contrast=await read('<form><input type="color"><input type="color"></form><output>4.47:1</output>');
  assert(contrast.includes('iterate')&&!contrast.includes('payPeriod'));
});

test('정렬이 있는 원본에만 열과 행의 순서를 대조할 자료를 연결한다',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const read=async(header:string)=>{
    await page.setContent(`<table><tr><th>분류</th>${header}</tr><tr><td>가</td><td>8</td></tr><tr><td>나</td><td>12</td></tr></table>`);
    return capturePage(page);
  };
  const snapshot=combineScreens([
    {name:'가격',snapshot:await read('<th>금액</th>')},
    {name:'기록',snapshot:await read('<th aria-sort="ascending"><button>시간</button></th>')},
  ]);
  const report=researchFor(componentInventory(snapshot),snapshot);
  assert.deepEqual(report.cases.map(c=>c.questions.map(q=>q.topic)),[[],['sorting']]);
  await page.setContent(renderBoard(snapshot,compileScreen(snapshot)).html);
  await page.locator('#researchMode').click();
  await page.locator('#researchSource').selectOption({label:'기록'});
  await page.getByRole('link',{name:'열 정렬과 행 순서 위치 보기'}).press('Enter');
  const region=page.locator('#discovery li:visible');
  await region.locator('img').first().waitFor({timeout:3500});
  assert.equal(await page.locator('#inventorySource option:checked').innerText(),'기록');
  assert.equal(await region.locator('img').count(),3);
  assert(await region.locator('a').evaluate(a=>a===document.activeElement && a.getAttribute('href')===location.hash));
  await page.locator('#researchMode').click();
  await page.locator('#researchList').getByRole('button',{name:/표 .*보기/}).click();
  assert.equal(await page.locator('#inventorySource option:checked').innerText(),'기록');
  assert.equal(await page.locator('.inventory-card[data-kind=table]').count(),1);
});

test('정보를 확인할 작업 영역과 사례가 바뀌면 해당 화면의 반례만 노출한다',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.setContent(`<input aria-label="표현식"><label><input type="checkbox">g</label>
    <textarea>비공개 테스트 입력</textarea><button>실행</button>`);
  const edit=await capturePage(page,true);
  await page.setContent(`<div class="route_line"><div style="background-image:url('data:image/svg+xml,%3Csvg/%3E')">
    <button>첫째</button><button>둘째</button><button>셋째</button></div></div>`);
  const route=await capturePage(page);
  const snapshot=combineScreens([{name:'조건',snapshot:edit},{name:'노선',snapshot:route}]);
  const evidence=researchFor(componentInventory(snapshot),snapshot);
  const [a,b]=evidence.cases.map(screen=>screen.questions.map(q=>q.topic));
  assert(a.includes('match')&&!a.includes('route'));
  assert(b.includes('route')&&!b.includes('match'));
  assert.doesNotMatch(JSON.stringify(evidence),/비공개 테스트 입력|data:image/);
  await page.setContent(renderBoard(snapshot,compileScreen(snapshot)).html);
  await page.locator('#researchMode').click();
  await page.locator('#researchSource').selectOption({label:'노선'});
  const panel=page.locator('#researchList');
  assert.match(await panel.innerText(),/환승/);
  assert.equal(await panel.locator('a[href*="regex101"]').count(),0);
  await panel.getByRole('button',{name:/노선도/}).click();
  assert(await page.locator('.inventory-card[data-kind=routeMap] img').isVisible());
});

test('색만 바꾼 세로 시안, 결과가 가려진 시안, 좁은 화면의 읽기 순서를 구분한다',async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,viewport:{width:1200,height:800}});
  const selectors={input:'textarea',action:'button',result:'output'};
  const render=async(style:string)=>{
    await page.setContent(`<style>main{display:grid}textarea,output{display:block;height:120px}button{height:44px}${style}</style>
      <main><div><textarea>변환할 값</textarea><button>실행</button></div><output>변환 결과</output></main>`);
    return taskLayout(page,selectors);
  };
  const goal={arrangement:'parallel',visibleHeight:800,resultBy:150} as const;
  const paint=await render('button{background:navy;color:white}');
  assert(checkTaskLayout(paint,goal).some(e=>e.includes('병치')));
  const side=await render('main{grid-template-columns:1fr 1fr}');
  assert.deepEqual(checkTaskLayout(side,goal),[]);
  const low=await render('main{grid-template-columns:1fr 1fr;margin-top:760px}');
  assert(checkTaskLayout(low,goal).some(e=>e.includes('800px')));
  await assert.rejects(render('output{visibility:hidden}'),/보이지 않/);
  await page.setViewportSize({width:320,height:640});
  const stacked=await render('main{grid-template-columns:1fr}');
  assert.deepEqual(checkTaskLayout(stacked,{arrangement:'sequential'}),[]);
  const clipped=await render('main{width:740px}');
  assert(checkTaskLayout(clipped,{arrangement:'sequential'}).some(e=>e.includes('넘침')));
});
