import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { observeScreen } from '../src/screen/observe-screen.ts';
import { capturePage } from '../src/screen/capture-screen.ts';
import { currentSystem } from '../src/screen/screen-baseline.ts';
import { compileScreen, renderBoard } from '../src/screen/screen-system.ts';
import { observed } from './fixtures/screen-evidence.ts';

test('나란히 놓인 독립 동작은 버튼으로 남기고 같은 대상을 제어하는 도구만 묶는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<style>button{height:44px;min-width:80px}</style>
    <div><button aria-pressed="false">보고싶어</button><button>예매</button></div>
    <div><button aria-pressed="false">보고싶어</button><button>예매</button></div>
    <div><button aria-pressed="false">찜</button><button aria-pressed="false">좋아요</button></div>
    <div role="toolbar"><button aria-controls="photos">이전</button><button aria-controls="photos">다음</button></div>
    <div id="photos">사진</div>`);
  const snapshot = await page.evaluate(observeScreen, false);
  assert.equal(snapshot.variants.filter(v => v.role === 'button').reduce((n, v) => n + v.count, 0), 8);
  assert.equal(snapshot.groups.filter(g => g.kind === 'toolbar').reduce((n, g) => n + g.count, 0), 1);
});

test('태그나 외형보다 명시한 조작 역할을 먼저 분류한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true});
  await page.setContent(`<button role="switch" aria-checked="false">배송비 포함</button>
    <button role="switch" aria-checked="true">카드할인</button>
    <button role="radio" aria-checked="true">단일 선택</button>
    <button role="checkbox" aria-checked="false">여러 개 선택</button>
    <button role="tab" aria-selected="true">상품 정보</button>
    <a class="btn" href="/detail">상세 보기</a>
    <button aria-pressed="true">목록으로 보기</button><div role="button" tabindex="0">복사</div>`);
  const { variants } = await page.evaluate(observeScreen, false);
  const count = (role:string) => variants.filter(v=>v.role===role).reduce((sum,v)=>sum+v.count,0);
  assert.equal(count('toggle'),2);
  assert.equal(count('button'),2);
  for(const role of ['radio','checkbox','tab','link'])assert.equal(count(role),1,role);
});

test('클릭 가능한 라벨이 그리는 선택 항목은 기본 체크박스로 남고 숨김이나 배타 정책에서 새 부품을 만들지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true});
  await page.setContent(`<style>
    input{opacity:0;width:40px;height:40px;vertical-align:middle;margin:0}
    label{position:relative;display:inline-block;padding:8px}
    label::before{content:"";position:absolute;left:-40px;top:0;width:36px;height:36px;border:2px solid}
    input:checked+label::before{background:teal}
  </style><fieldset><legend>지역</legend>
    <input id="a" type="checkbox" checked><label for="a">비공개 지역 A</label>
    <input id="b" type="checkbox"><label for="b">비공개 지역 B</label>
  </fieldset>
  <input id="c" type="radio" style="width:1px;height:1px;opacity:1"><label for="c">예</label>
  <input id="d" type="checkbox"><label for="d" style="visibility:hidden">숨김</label>
  <input id="e" type="checkbox" hidden><label for="e">별도 안내</label>
  <span style="opacity:0"><input id="f" type="checkbox"></span><label for="f">관련 없음</label>
  <input id="g" type="checkbox"><label for="g" aria-hidden="true">숨김</label>
  <input type="checkbox"><strong>무관한 문구</strong>`);
  const shot = await capturePage(page);
  const choices = shot.variants.filter(v => v.role === 'checkbox');
  assert.deepEqual(choices.map(c => c.count), [1, 1]);
  assert.notEqual(choices[0].image, choices[1].image);
  const hit = (await page.locator('#a').boundingBox())!;
  const label = (await page.locator('label[for=a]').boundingBox())!;
  assert.equal(choices[0].box![0], hit.x);
  assert(choices[0].box![2] >= hit.width + label.width);
  assert.equal(shot.variants.find(v => v.role === 'radio')?.count, 1);
  assert.equal(shot.domainRegions!.find(r => r.signals.includes('checkbox'))?.count, 2);
  assert.doesNotMatch(JSON.stringify(shot), /비공개 지역|별도 안내/);
  const compiled = compileScreen(shot);
  assert.deepEqual(compiled.plans.filter(p => p.name === 'Checkbox').map(p => p.count), [2]);
  assert(!compiled.candidates.some(c => c.groups.length));
  await page.locator('label[for=b]').click();
  assert(await page.locator('#a').isChecked() && await page.locator('#b').isChecked());
});

test('실제 패널이 없는 날짜별 SVG 설명은 한 이력으로 남기고 선택 탭·깨진 설명·불일치 기간과 분리한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true});
  const timeline = `<article><svg width="60" height="25">
    ${Array.from({length:6}, (_, i) => `<rect x="${10*i}" width="8" height="24" fill="teal"
      role="tab" tabindex="${i ? -1 : 0}" aria-describedby="private-hint" />`).join('')}
    </svg><div>6 days ago · 99.28% uptime · Today</div></article>`;
  await page.setContent(`<div role="tooltip" id="private-hint" hidden>비공개 날짜</div>
    ${timeline}${timeline.replace('role="tab"', 'role="tab" aria-controls="panel"')}
    ${timeline.replace('role="tab"', 'role="tab" aria-selected="true"')}
    ${timeline.replace('private-hint', 'missing')}${timeline.replace('6 days', '30 days')}
    <div role="tablist">${timeline}</div><article role="tabpanel" id="panel">현재 날짜</article>`);
  const snapshot = await capturePage(page);
  const bars = snapshot.variants.filter(v => v.role === 'statusHistoryBar');
  assert.equal(bars.length, 1);
  assert.equal(bars[0].count, 1);
  assert.deepEqual(bars[0].segmentColors, ['rgb(0, 128, 128)']);
  assert.equal(snapshot.variants.filter(v => v.role === 'tab').reduce((n, v) => n + v.count, 0), 30);
  const [period] = snapshot.domainRegions!.filter(r => r.signals.includes('history'));
  assert.equal(period.count, 6);
  assert.equal(period.targets?.length, 1);
  assert.doesNotMatch(JSON.stringify(snapshot), /private-hint|비공개 날짜|99\.28%/);
});

test('좁은 SVG는 화면에 보이는 기간과 색상만 남기고 잘린 날을 포함한 범례는 거절한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true, viewport:{width:390,height:844}});
  const strip = `<svg width="220" height="32" viewBox="40 0 58 32" preserveAspectRatio="none">
    ${Array.from({length:10},(_,i)=>`<rect width="8" height="32" x="${10*i}" fill="${i<4?'red':'teal'}"
      role="tab" tabindex="${i?-1:0}" aria-describedby="day"/>`).join('')}</svg><p>6 days ago 100% uptime Today</p>`;
  await page.setContent(`<div hidden id="day">비공개 이력</div>${strip}${strip.replace('6 days','10 days')}`);
  const snapshot = await page.evaluate(observeScreen, false);
  assert.deepEqual(snapshot.domainRegions?.filter(r => r.signals.includes('history')).map(r => r.count),[6]);
  const bar = snapshot.variants.find(v=>v.role==='statusHistoryBar')!;
  assert.equal(bar.count,1);
  assert.deepEqual(bar.segmentColors,['rgb(0, 128, 128)']);
  assert.equal(snapshot.variants.filter(v=>v.role==='tab').reduce((n,v)=>n+v.count,0),6);
});

test('두 슬라이더의 상호 경계는 관계만 제안하고 입력·이미지·공용 복합으로 단정하지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true});
  await page.setContent(`<svg width="288" height="56" aria-label="개인 한도">
    <line x1="0" y1="25" x2="288" y2="25" stroke="black"/>
    <g role="slider" aria-valuemin="0" aria-valuenow="1375" aria-valuemax="3671">
      <circle cx="40" cy="25" r="8"/></g>
    <g role="slider" aria-valuemin="1375" aria-valuenow="3671" aria-valuemax="6666">
      <circle cx="240" cy="25" r="8"/></g>
  </svg>
  <fieldset><input type="range" value="0"><input type="range" value="100"></fieldset>
  <div><input type="range" value="25"><input type="range" value="75"></div>`);
  const shot = await capturePage(page);
  assert.equal(shot.variants.filter(v => v.role === 'slider').reduce((n, v) => n + v.count, 0), 6);
  assert(!shot.variants.some(v => ['input','icon'].includes(v.role)));
  const bounds = shot.domainRegions!.filter(r => r.signals.includes('bounds'));
  assert.equal(bounds.length, 1);
  assert.deepEqual(bounds[0].box.slice(2), [288, 56]);
  assert.doesNotMatch(JSON.stringify(shot, (key, value) => key === 'image' ? undefined : value), /개인 한도|1375|3671|6666/);
  const compiled = compileScreen(shot);
  assert(compiled.plans.some(plan => plan.name === 'Slider'));
  assert(compiled.candidates.every(c => !c.groups.length && !c.guardrail?.contract));
  assert.deepEqual(currentSystem(shot, [], new Map()).sources.Slider, ['단일 화면']);
});

const stripStyle = `<style>
  .strip { display:flex; gap:2px; width:358px; padding:2px 0 }
  .strip > * { flex:1; height:19px; background:#2e9e5b; border-radius:2px }
  .strip > .warn { background:#d98a00 }
</style>`;
const cells = '<i class="ok"></i>'.repeat(30);

test('같은 외곽선의 두 상태 이력은 각 날짜의 실제 색을 보존하고 장식 아이콘이나 그룹으로 중복 집계하지 않는다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`${stripStyle}
    <article>
      <span role="group" class="strip" tabindex="0" aria-label="챗GPT 최근 30일 — 화살표로 날짜 이동">
        ${cells.replace('ok', 'warn')}
      </span>
      <span role="img" class="strip" aria-label="Private uptime history">${cells}</span>
      <meter value="0.7321" aria-label="비공개 측정"></meter>
      <div role="meter" aria-valuenow="24" aria-label="비공개 측정 2" style="width:100px;height:12px">
        <i style="display:block;background:red;width:24%;height:100%"></i>
      </div>
      <progress value="0.4291"></progress>
    </article>`);
  const snapshot = await capturePage(page);
  const bars = snapshot.variants.filter(v => v.role === 'statusHistoryBar');
  assert.deepEqual(bars.map(v => v.box?.slice(2)), [[358, 23], [358, 23]]);
  assert.ok(bars.every(v => v.image?.startsWith('data:image/webp;')));
  assert.notEqual(bars[0].image, bars[1].image);
  assert.ok(!snapshot.variants.some(v => ['group', 'icon', 'link'].includes(v.role)));
  assert.doesNotMatch(JSON.stringify(snapshot), /챗GPT|화살표|Private|비공개|0\.7321|0\.4291/);
  const compiled = compileScreen(snapshot);
  const baseline = currentSystem(snapshot, [], new Map());
  const histories = compiled.plans.filter(plan => plan.name === 'StatusHistoryBar');
  assert.equal(histories.length, 1);
  assert.equal(histories[0].regions[0].variants.length, 2);
  const warning = compiled.tokens.find(token => token.value === 'rgb(217, 138, 0)');
  assert.ok(warning);
  assert.ok(compiled.rules[snapshot.variants.indexOf(bars[0])].includes(`var(${warning.name})`));
  assert.ok(!compiled.rules[snapshot.variants.indexOf(bars[1])].includes(`var(${warning.name})`));
  assert.throws(() => compileScreen({...snapshot, variants:[{...bars[0], segmentColors:['red; background:url(https://example.org)']}]}), /색상/);
  const board = renderBoard(snapshot, compiled);
  for (const [role, name, label, count] of [
    ['statusHistoryBar', 'StatusHistoryBar', '상태 이력 막대', 2],
    ['meter', 'Meter', '측정 막대', 2],
    ['progress', 'ProgressBar', '진행 막대', 1],
  ] as const) {
    assert.deepEqual(baseline.sources[name], ['단일 화면']);
    const plans = compiled.plans.filter(p => p.name === name);
    assert.equal(plans.reduce((sum, p) => sum + p.count, 0), count);
    for (const plan of plans) {
      assert.equal(plan.regions[0].key, role);
      assert.equal(plan.regions[0].label, label);
      assert.deepEqual(plan.options, {});
      assert.deepEqual(compiled.candidates[compiled.plans.indexOf(plan)].guardrail?.allowed, ['hold']);
    }
    assert.ok(board.html.includes(`alt="${label} 원본"`));
  }
  const uncaptured = await page.evaluate(observeScreen, false);
  const { html } = renderBoard(uncaptured, compileScreen(uncaptured));
  assert.match(html, /진행 막대 · 원본 이미지 미수집/);
  assert.doesNotMatch(html, /<progress[^>]*value="60"/);
});

test('기간 없는 장식, 날짜별 독립 동작, 탐색·평점, 숨거나 어긋난 칸은 상태 이력이 아니다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`${stripStyle}
    <div role="group" class="strip" aria-label="색상 목록">${cells}</div>
    <div role="group" class="strip" aria-label="최근 30일 별점">${cells}</div>
    <nav><div class="strip" aria-label="Last 30 days">${cells}</div></nav>
    <div role="group" class="strip" aria-label="최근 30일">${'<button></button>'.repeat(30)}</div>
    <div role="group" class="strip" aria-label="최근 30일">${'<a href="/private" aria-label="날짜 보기"></a>'.repeat(30)}</div>
    <div role="group" class="strip" aria-label="최근 30일">${cells.replace('<i', '<i tabindex="0"')}</div>
    <div class="strip" aria-label="Status history" hidden>${cells}</div>
    <div class="strip" aria-label="Status history">${cells.replace('<i', '<i hidden')}</div>
    <div class="strip" aria-label="Status history">${cells.replace('<i', '<i style="opacity:0"')}</div>
    <div class="strip" aria-label="Status history">${cells.replace('<i', '<i style="height:7px"')}</div>
    <div class="strip" aria-label="Status history">${cells.replace('<i', '<i style="margin-right:6px"')}</div>
    <div class="strip" aria-label="Status history" style="flex-direction:column">${cells}</div>
    <div class="strip" aria-label="Status history">${cells.replace('<i', '<i style="background:none"')}</div>
    <div class="strip" aria-label="Status history">${cells.replace('<i', '<i style="background:rgba(255,0,0,0)"')}</div>
    <meter hidden value="0.3"></meter><input type="range" value="66">`);
  const snapshot = await page.evaluate(observeScreen, false);
  assert.ok(!snapshot.variants.some(v => ['meter', 'statusHistoryBar'].includes(v.role)));
  for (const role of ['button', 'link'])
    assert.equal(snapshot.variants.filter(v => v.role === role).reduce((n, v) => n + v.count, 0), 30);
});

test('명시된 기간과 일치하는 SVG만 이력으로 묶고 접힌 하위 차트와 다른 요약은 제외한다', async t => {
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const cells=Array.from({length:4},(_,i)=>`<rect x="${12*i}" width="9" height="22" fill="${i===1?'red':'green'}"/>`).join('');
  const series=`<section style="width:48px"><div>99% uptime</div><div><svg width="48" height="22" role="img"
    aria-label="Service uptime from Feb 27, 2024 to Mar 1, 2024: 99%">${cells}</svg></div></section>`;
  await page.setContent(`${series}<div style="visibility:hidden">${series}</div>${series.replace('99% uptime','97% uptime')}
    ${series.replace('Feb 27','Feb 28')}${series.replace('height="22" fill','role="tab" height="22" fill')}
    ${series.replace('uptime from','products from')}`);
  const shot=await page.evaluate(observeScreen,false);
  const bars=shot.domainRegions?.filter(r=>r.signals.includes('history'));
  assert.deepEqual(bars?.map(b=>[b.count,b.targets?.length]),[[4,1],[4,undefined]]);
  assert.equal(shot.variants.filter(v=>v.role==='statusHistoryBar').reduce((n,v)=>n+v.count,0),2);
  assert.equal(shot.variants.filter(v=>v.role==='tab').reduce((n,v)=>n+v.count,0),1);
  assert.doesNotMatch(JSON.stringify(shot),/Feb 27|Service uptime|97% uptime/);
});

test('세로 조절 세 칸이 한 날짜를 구성하되 별도의 이전·다음 명령까지 흡수하지 않는다', async t => {
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  const field = (name:string) => `<div style="display:inline-grid">
    <button tabindex="-1" aria-label="previous ${name}">−</button>
    <div tabindex="0" role="spinbutton" aria-label="${name}" aria-valuenow="14">14</div>
    <button tabindex="-1" aria-label="next ${name}">+</button></div>`;
  await page.setContent(`<div role="group">${field('Day')}${field('Month')}${field('Year')}</div>
    <div><button>이전 페이지</button><input type="number"><button>다음 페이지</button></div>
    <input type="color" value="#ae325f">`);
  const shot=await capturePage(page);
  const roles=currentSystem(shot,[],new Map()).sources;
  assert.deepEqual(roles.SpinButton,['단일 화면']);
  assert.deepEqual(roles.ColorInput,['단일 화면']);
  const count=(role:string)=>shot.variants.filter(v=>v.role===role&&!v.contextOnly).reduce((n,v)=>n+v.count,0);
  assert.equal(count('spinbutton'),4);
  assert.equal(count('button'),2);
  assert.equal(count('colorInput'),1);
  assert.equal(count('input'),0);
  const date=shot.domainRegions!.find(r=>r.signals.includes('dateParts'))!;
  assert.equal(date.count,3);
  const owner=(await page.locator('[role=group]>div').first().boundingBox())!;
  assert(date.box[1]===Math.floor(owner.y) && date.box[3]>=owner.height);
  assert.doesNotMatch(JSON.stringify(shot),/ae325f|previous Day|다음 페이지/);
  assert(compileScreen(shot).candidates.every(c=>!c.guardrail?.contract));
});

test('동작 근거가 있는 지표도 링크나 명령이 아닌 측정값·이력으로 계약을 제안한다', () => {
  const { run, source } = observed();
  const variants = ['meter', 'progress', 'statusHistoryBar'].map(role =>
    ({ role, count: 1, style: { color: 'green' }, behavior: observed(role) }));
  const { plans } = compileScreen({
    schema: 'screen-styles/1', viewport: [800, 600], captures: [{ run, source }], variants,
    groups: [{ family: 1, kind: 'card', count: 1, align: 'left', parts: [0, 1, 2], behavior: observed('card') }],
  });
  for (const plan of plans) {
    const proposal = (plan.name==='CardRow' ? plan.options.composite : plan.options.primitive)!;
    assert.doesNotMatch(proposal.api + proposal.composition, /href|onPress|<a /);
    if (plan.name === 'StatusHistoryBar') assert.match(proposal.composition, /segments\.map/);
    if (plan.name === 'Meter') assert.match(proposal.composition, /<meter .*min=.*max=.*value=/);
    if (plan.name === 'ProgressBar') assert.match(proposal.composition, /<progress .*max=.*value=/);
  }
});
