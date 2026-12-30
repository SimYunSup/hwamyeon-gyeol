import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import test, {type TestContext} from 'node:test';
import {chromium} from 'playwright';

async function setup(t: TestContext) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({offline: true});
  await page.route('http://localhost/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({contentType: 'text/html', body: '<!doctype html><html lang="ko"><body class="ds-root"></body></html>'});
    if (!path.startsWith('/system/') || !path.endsWith('.ts')) return route.abort();
    const source = readFileSync(new URL('..' + path, import.meta.url), 'utf8');
    return route.fulfill({contentType: 'text/javascript', body: stripTypeScriptTypes(source)});
  });
  await page.goto('http://localhost/');
  await page.addStyleTag({content: readFileSync(new URL('../system/styles.css', import.meta.url), 'utf8')});
  return page;
}

test('비율 고정은 연속 정수 반올림에서 기준 비율을 보존하고 잘못된 값을 복구한다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // The offline browser imports the public source module across its own module boundary.
    const {dimensionInput} = await import('../system/index.ts');
    const events: unknown[] = [];
    const control = dimensionInput({label: '<이미지 크기>', width: 300, height: 200, unit: 'px', max: 500,
      onInvalid: invalid => events.push(['invalid', invalid]),
      onChange: size => events.push(['change', size])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  });
  const width = page.getByRole('spinbutton', {name: '너비 (px)'});
  const height = page.getByRole('spinbutton', {name: '높이 (px)'});
  const lock = page.getByRole('button', {name: '가로세로 비율 고정 해제'});
  assert.equal(await page.locator('.ds-number-heading').textContent(), '<이미지 크기>px');
  assert.equal(await page.locator('script').count(), 0);
  assert.equal(await lock.getAttribute('aria-pressed'), 'true');
  await width.fill('301');
  assert.equal(await height.inputValue(), '201');
  await page.evaluate(() => (window as typeof window & {control: {update(next: {max: number}): void}}).control.update({max: 501}));
  await height.fill('202');
  assert.equal(await width.inputValue(), '303');
  await width.fill('');
  assert.equal(await width.getAttribute('aria-invalid'), 'true');
  assert.equal(await lock.isDisabled(), true);
  await width.fill('303');
  assert.equal(await width.getAttribute('aria-invalid'), null);
  assert.equal(await lock.isEnabled(), true);
  await height.fill('400');
  assert.equal(await height.getAttribute('aria-invalid'), 'true');
  assert.equal(await width.inputValue(), '303');
  await height.fill('200');
  assert.equal(await width.inputValue(), '300');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & {events: unknown[]}).events), [
    ['change', {width: 301, height: 201, locked: true}],
    ['change', {width: 303, height: 202, locked: true}],
    ['invalid', true], ['invalid', false], ['invalid', true], ['invalid', false],
    ['change', {width: 300, height: 200, locked: true}],
  ]);
});

test('치수의 부분 업데이트와 잠금 전환, 비활성 상태는 값을 보존하고 이벤트를 누출하지 않는다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // The offline browser imports the public source module across its own module boundary.
    const {dimensionInput} = await import('../system/index.ts');
    const events: unknown[] = [];
    const control = dimensionInput({label: '크기', width: 120, height: 60, locked: false,
      onInvalid: invalid => events.push(['invalid', invalid]),
      onChange: size => events.push(['change', size])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  });
  const width = page.getByRole('spinbutton', {name: '너비'});
  const height = page.getByRole('spinbutton', {name: '높이'});
  await width.fill('150');
  assert.equal(await height.inputValue(), '60');
  await page.getByRole('button', {name: '가로세로 비율 고정'}).click();
  await height.fill('61');
  assert.equal(await width.inputValue(), '153');
  await page.evaluate(() => (window as typeof window & {control: {update(next: {height?: number; max?: number; disabled?: boolean}): void}}).control.update({height: 75, max: 200, disabled: true}));
  assert.equal(await width.inputValue(), '153');
  assert.equal(await height.inputValue(), '75');
  assert.equal(await width.getAttribute('max'), '200');
  assert.equal(await width.isDisabled(), true);
  assert.equal(await page.getByRole('button', {name: '가로세로 비율 고정 해제'}).isDisabled(), true);
  await page.evaluate(() => (window as typeof window & {control: {update(next: {disabled: boolean}): void}}).control.update({disabled: false}));
  await height.fill('90');
  assert.equal(await width.inputValue(), '184');
  await width.fill('250');
  assert.equal(await width.getAttribute('aria-invalid'), 'true');
  await page.evaluate(() => (window as typeof window & {control: {update(next: {max: number}): void}}).control.update({max: 300}));
  assert.equal(await width.inputValue(), '184');
  assert.equal(await width.getAttribute('aria-invalid'), null);
  assert.deepEqual(await page.evaluate(() => (window as typeof window & {events: unknown[]}).events), [
    ['change', {width: 150, height: 60, locked: false}],
    ['change', {width: 150, height: 60, locked: true}],
    ['change', {width: 153, height: 61, locked: true}],
    ['change', {width: 184, height: 90, locked: true}],
    ['invalid', true],
  ]);
});

test('소수 및 음수 슬라이더는 키보드·수치 입력에서 공유하고 오류에서 회복한다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // The offline browser imports the public source module across its own module boundary.
    const {sliderInput} = await import('../system/index.ts');
    const events: unknown[] = [];
    const control = sliderInput({label: '<품질>', value: 0, min: -2.5, max: 2.5, step: 0.25, unit: '%',
      onInvalid: invalid => events.push(['invalid', invalid]),
      onChange: value => events.push(['change', value])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  });
  const range = page.getByRole('slider', {name: '<품질> 슬라이더'});
  const number = page.getByRole('spinbutton', {name: '<품질> 수치'});
  assert.equal(await page.locator('.ds-number-heading').textContent(), '<품질>');
  assert.equal(await page.locator('.ds-slider-row > label > span').textContent(), '%');
  assert.equal(await page.locator('script').count(), 0);
  await number.fill('-1.25');
  assert.equal(await range.inputValue(), '-1.25');
  await range.press('ArrowRight');
  assert.equal(await number.inputValue(), '-1');
  await number.fill('0.8');
  assert.equal(await number.getAttribute('aria-invalid'), 'true');
  assert.equal(await range.inputValue(), '-1');
  await number.fill('');
  await number.fill('1.5');
  assert.equal(await range.inputValue(), '1.5');
  assert.equal(await number.getAttribute('aria-invalid'), null);
  assert.deepEqual(await page.evaluate(() => (window as typeof window & {events: unknown[]}).events), [
    ['change', -1.25], ['change', -1], ['invalid', true], ['invalid', false], ['change', 1.5],
  ]);
});

test('슬라이더 업데이트는 새 제약조건과 비활성 상태를 조용히 적용하고 잘못된 값을 지운다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // The offline browser imports the public source module across its own module boundary.
    const {sliderInput} = await import('../system/index.ts');
    const events: unknown[] = [];
    const control = sliderInput({label: '품질', value: 5, onInvalid: invalid => events.push(['invalid', invalid]),
      onChange: value => events.push(['change', value])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  });
  const number = page.getByRole('spinbutton', {name: '품질 수치'});
  const range = page.getByRole('slider', {name: '품질 슬라이더'});
  await number.fill('101');
  assert.equal(await number.getAttribute('aria-invalid'), 'true');
  await page.evaluate(() => (window as typeof window & {control: {update(next: {value?: number; min?: number; max?: number; step?: number; disabled?: boolean; unit?: string}): void}}).control.update({value: 0.3, min: -1, max: 1, step: 0.1, disabled: true, unit: '점'}));
  assert.equal(await number.inputValue(), '0.3');
  assert.equal(await range.inputValue(), '0.3');
  assert.equal(await number.getAttribute('aria-invalid'), null);
  assert.equal(await number.isDisabled(), true);
  assert.equal(await range.isDisabled(), true);
  assert.equal(await page.locator('.ds-slider-row > label > span').textContent(), '점');
  await page.evaluate(() => (window as typeof window & {control: {update(next: {disabled: boolean}): void}}).control.update({disabled: false}));
  await number.fill('-0.2');
  assert.equal(await range.inputValue(), '-0.2');
  await page.evaluate(() => (window as typeof window & {control: {update(next: {min: number}): void}}).control.update({min: 0}));
  assert.deepEqual([await range.inputValue(), await number.inputValue()], ['0', '0']);
  await range.press('ArrowRight');
  assert.equal(await number.inputValue(), '0.1');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & {events: unknown[]}).events), [
    ['invalid', true], ['change', -0.2], ['change', 0.1],
  ]);
});
