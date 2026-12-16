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
      assert.equal(plan.options.primitive, null);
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

test('동작 근거가 있는 지표도 링크나 명령이 아닌 측정값·이력으로 계약을 제안한다', () => {
  const { run, source } = observed();
  const variants = ['meter', 'progress', 'statusHistoryBar'].map(role =>
    ({ role, count: 1, style: { color: 'green' }, behavior: observed(role) }));
  const { plans } = compileScreen({
    schema: 'screen-styles/1', viewport: [800, 600], captures: [{ run, source }], variants,
    groups: [{ family: 1, kind: 'card', count: 1, align: 'left', parts: [0, 1, 2], behavior: observed('card') }],
  });
  for (const plan of plans) {
    const proposal = plan.options[plan.recommended]!;
    assert.doesNotMatch(proposal.api + proposal.composition, /href|onPress|<a /);
    if (plan.name === 'StatusHistoryBar') assert.match(proposal.composition, /segments\.map/);
    if (plan.name === 'Meter') assert.match(proposal.composition, /<meter .*min=.*max=.*value=/);
    if (plan.name === 'ProgressBar') assert.match(proposal.composition, /<progress .*max=.*value=/);
  }
});
