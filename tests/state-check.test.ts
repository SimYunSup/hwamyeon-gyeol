import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { isStateCheck, rememberState } from '../src/screen/state-check.ts';

test('같은 대상의 선택·입력·누름 상태를 재방문과 새 페이지에서 독립적으로 대조한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  const html = `<label><input id="choice" type="checkbox" checked>Choice</label>
    <button id="toggle" aria-pressed="true">Toggle</button>
    <input id="entry" value="private-initial-value">`;
  await page.goto(`data:text/html,${encodeURIComponent(html)}`);
  const choice = await rememberState(page, 'choose', '#choice', 'checked');
  const toggle = await rememberState(page, 'choose', '#toggle', 'pressed');
  const entry = await rememberState(page, 'choose', '#entry', 'value');
  await page.locator('#choice').uncheck();
  const unchecked = await rememberState(page, 'after-uncheck', '#choice', 'checked');
  await page.locator('#toggle').evaluate(el => el.setAttribute('aria-pressed', 'false'));
  await page.locator('#entry').fill('another-private-value');
  assert.deepEqual(await choice(), { from: 'choose', property: 'checked', result: 'changed' });
  assert.deepEqual(await toggle(), { from: 'choose', property: 'pressed', result: 'changed' });
  assert.deepEqual(await entry(), { from: 'choose', property: 'value', result: 'changed' });
  await page.locator('#choice').check();
  await page.locator('#toggle').evaluate(el => el.setAttribute('aria-pressed', 'true'));
  await page.reload();
  assert.deepEqual(await choice(), { from: 'choose', property: 'checked', result: 'kept' });
  assert.deepEqual(await unchecked(), { from: 'after-uncheck', property: 'checked', result: 'changed' });
  assert.deepEqual(await toggle(), { from: 'choose', property: 'pressed', result: 'kept' });
  assert.deepEqual(await entry(), { from: 'choose', property: 'value', result: 'kept' });
  assert.doesNotMatch(JSON.stringify([await choice(), await entry()]), /#choice|#entry|private|data:text/);
  const other = await browser.newPage({ offline: true });
  await other.setContent(html.replace('checked>Choice', '>Choice'));
  assert.deepEqual(await choice(other), { from: 'choose', property: 'checked', result: 'changed' });
});

test('누락·중복·숨김·인증 입력·다른 항목은 상태 유지의 근거가 아니다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`<input id="single" class="candidate" type="checkbox" checked>
    <input id="secret" type="password" value="private-password">
    <input id="token" name="api_token" value="private-token">
    <input id="hidden" type="checkbox" hidden checked><label for="hidden">Hidden</label>
    <input id="empty" value="">`);
  const single = await rememberState(page, 'start', '.candidate', 'checked');
  const secret = await rememberState(page, 'start', '#secret', 'value');
  const token = await rememberState(page, 'start', '#token', 'value');
  const hidden = await rememberState(page, 'start', '#hidden', 'checked');
  const empty = await rememberState(page, 'start', '#empty', 'value');
  const missing = await rememberState(page, 'start', '#absent', 'checked');
  await page.locator('#single').evaluate(el => el.remove());
  for (const read of [single, secret, token, hidden, empty, missing]) {
    const report = await read();
    assert.equal(report.result, 'unknown');
    assert.deepEqual(Object.keys(report), ['from', 'property', 'result']);
  }
  await page.setContent('<input id="other" class="candidate" type="checkbox" checked>');
  assert.equal((await single()).result, 'unknown'); // Different stable identity.
  await page.setContent('<input id="single" class="candidate" type="radio" checked>');
  assert.equal((await single()).result, 'unknown'); // Different native type.
  await page.setContent('<input id="single" class="candidate" type="checkbox" checked><input class="candidate" type="checkbox" checked>');
  assert.equal((await single()).result, 'unknown');
  await page.setContent('<input class="candidate" type="checkbox" name="team" value="A" checked>');
  const team=await rememberState(page,'select','.candidate','checked');
  await page.setContent('<input class="candidate" type="checkbox" name="team" value="B" checked>');
  assert.equal((await team()).result,'unknown');
});

test('네이티브·ARIA·레이블로 표시된 선택의 실제 상태만 비교한다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(`<style>.sr{position:absolute;width:1px;height:1px;opacity:0}</style>
    <input id="sr" class="sr" type="checkbox" checked><label for="sr">Visible choice</label>
    <select id="multi" multiple><option value="a" selected>A</option><option value="b" selected>B</option><option value="c">C</option></select>
    <details id="details" open><summary id="summary">Details</summary></details>
    <div id="aria" role="switch" aria-checked="true">Switch</div>
    <button id="expand" aria-expanded="true">Expand</button>
    <div id="tab" role="tab" aria-selected="true">Tab</div>
    <div id="slider" role="slider" aria-valuenow="3">Slider</div>
    <button id="unset">No pressed state</button>`);
  const capture = async (selector: string, property: Parameters<typeof rememberState>[3]) =>
    rememberState(page, 'step', selector, property);
  const readings = await Promise.all([
    capture('#sr', 'checked'), capture('#multi', 'value'), capture('#summary', 'open'),
    capture('#aria', 'checked'), capture('#expand', 'expanded'), capture('#tab', 'selected'),
    capture('#slider', 'value'), capture('#unset', 'pressed'),
  ]);
  assert.deepEqual(await Promise.all(readings.map(read => read().then(result => result.result))),
    ['kept', 'kept', 'kept', 'kept', 'kept', 'kept', 'kept', 'unknown']);
  await page.locator('#multi option[value="a"]').evaluate(el => (el as HTMLOptionElement).selected = false);
  await page.locator('#details').evaluate(el => (el as HTMLDetailsElement).open = false);
  await page.locator('#slider').evaluate(el => el.setAttribute('aria-valuenow', '4'));
  assert.equal((await readings[1]()).result, 'changed');
  assert.equal((await readings[2]()).result, 'changed');
  assert.equal((await readings[6]()).result, 'changed');
  await page.locator('label[for="sr"]').evaluate(el => el.remove());
  assert.equal((await readings[0]()).result, 'unknown');
});

test('유지 결과에 원본 값이나 빈 단계명, 정의하지 않은 상태를 넣을 수 없다', () => {
  const report = { from: 'step', property: 'selected', result: 'unknown' };
  assert(isStateCheck(report));
  for (const invalid of [null, [], { ...report, from: ' step' }, { ...report, from: '' },
    { ...report, property: 'label' }, { ...report, result: 'certain' }, { ...report, value: 'secret' }])
    assert(!isStateCheck(invalid));
});
