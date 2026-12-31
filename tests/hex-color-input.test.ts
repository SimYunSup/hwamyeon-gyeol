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
    if (path !== '/system/hex-color-input.ts') return route.abort();
    const source = readFileSync(new URL('../system/hex-color-input.ts', import.meta.url), 'utf8');
    return route.fulfill({contentType: 'text/javascript', body: stripTypeScriptTypes(source)});
  });
  await page.goto('http://localhost/');
  await page.addStyleTag({content: readFileSync(new URL('../system/styles.css', import.meta.url), 'utf8')});
  return page;
}

test('입력 도중 결과를 무효화하고 짧은 접두사는 확정하지 않으며 같은 값 복구도 알린다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // Import in the offline page to exercise the browser module boundary and serialized function.
    const {hexColorInput} = await import('../system/hex-color-input.ts');
    const standalone = (0, eval)(`(${hexColorInput.toString()})`) as typeof hexColorInput;
    const events: unknown[] = [];
    const control = standalone({label: '<전경>', value: '#112233',
      onInvalid: invalid => events.push(['invalid', invalid]),
      onChange: value => events.push(['change', value])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
  });
  const code = page.getByRole('textbox', {name: '<전경>',exact:true});
  assert.equal(await page.locator('.ds-hex-color-label').textContent(), '<전경>');
  assert.equal(await page.locator('script').count(), 0);
  await code.fill('');
  await code.pressSequentially('#abc');
  assert.equal(await code.getAttribute('aria-invalid'), 'true');
  assert.equal(await page.locator('.ds-hex-color-error').textContent(), '');
  assert.deepEqual(await page.evaluate(() => (window as unknown as {events: unknown[]}).events), [['invalid', true]]);
  await code.pressSequentially('def');
  assert.equal(await code.inputValue(), '#abcdef');
  assert.equal(await code.getAttribute('aria-invalid'), null);
  assert.deepEqual(await page.evaluate(() => (window as unknown as {events: unknown[]}).events), [
    ['invalid', true], ['invalid', false], ['change', '#ABCDEF'],
  ]);
  await code.press('Enter');
  assert.equal(await code.inputValue(), '#ABCDEF');
  await code.fill('#');
  assert.equal(await page.locator('.ds-hex-color-error').textContent(), '');
  assert.equal(await code.evaluate(input => (input as HTMLInputElement).validity.valid), false);
  await code.press('Enter');
  assert.notEqual(await page.locator('.ds-hex-color-error').textContent(), '');
  await code.fill('#abcdef');
  assert.equal(await page.locator('.ds-hex-color-error').textContent(), '');
  assert.equal(await code.evaluate(input => (input as HTMLInputElement).validity.valid), true);
  assert.deepEqual(await page.evaluate(() => (window as unknown as {events: unknown[]}).events), [
    ['invalid', true], ['invalid', false], ['change', '#ABCDEF'], ['invalid', true], ['invalid', false],
  ]);
});

test('붙여넣기·약식 코드와 알파를 처리하며 스와치는 마지막 알파 바이트를 유지한다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    const {hexColorInput} = await import('../system/hex-color-input.ts');
    const events: unknown[] = [];
    const alpha = hexColorInput({label: '투명 색', value: '#12345680', alpha: true,
      onInvalid: invalid => events.push(['alpha-invalid', invalid]),
      onChange: value => events.push(['alpha-change', value])});
    const opaque = hexColorInput({label: '불투명 색', value: '#112233',
      onInvalid: invalid => events.push(['opaque-invalid', invalid]),
      onChange: value => events.push(['opaque-change', value])});
    (window as typeof window & {events: unknown[]}).events = events;
    document.body.append(alpha.element, opaque.element);
  });
  const alpha = page.getByRole('textbox', {name: '투명 색',exact:true});
  const opaque = page.getByRole('textbox', {name: '불투명 색',exact:true});
  await alpha.fill('');
  await page.keyboard.insertText('#abcd');
  assert.equal(await alpha.getAttribute('aria-invalid'), 'true');
  await alpha.press('Enter');
  assert.equal(await alpha.inputValue(), '#AABBCCDD');
  const swatch = page.locator('.ds-hex-color-swatch').first();
  // Native color inputs expose their value through input events; no RGB-only rewrite is allowed.
  await swatch.fill('#0f10aa');
  assert.equal(await alpha.inputValue(), '#0F10AADD');
  await opaque.fill('#abcd');
  await opaque.press('Enter');
  assert.equal(await opaque.getAttribute('aria-invalid'), 'true');
  assert.notEqual(await page.locator('.ds-hex-color-error').nth(1).textContent(), '');
  await opaque.fill('');
  await page.keyboard.insertText('f0a');
  await opaque.evaluate(input => (input as HTMLInputElement).blur());
  assert.equal(await opaque.inputValue(), '#FF00AA');
  assert.equal(await alpha.inputValue(), '#0F10AADD');
  await alpha.fill('aa22bb33');
  assert.equal(await alpha.inputValue(), 'aa22bb33');
  await alpha.press('Enter');
  assert.equal(await alpha.inputValue(), '#AA22BB33');
  assert.deepEqual(await page.evaluate(() => (window as unknown as {events: unknown[]}).events), [
    ['alpha-invalid', true], ['alpha-invalid', false], ['alpha-change', '#AABBCCDD'],
    ['alpha-change', '#0F10AADD'], ['opaque-invalid', true], ['opaque-invalid', false],
    ['opaque-change', '#FF00AA'], ['alpha-change', '#AA22BB33'],
  ]);
});

test('동일 이름의 색상 그룹은 오류 참조를 격리하고 입력·재설정 시 지운다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // Browser-side import verifies the offline source-module boundary.
    const {hexColorInput} = await import('../system/hex-color-input.ts');
    const first = hexColorInput({label: '색상', value: '#112233'});
    const second = hexColorInput({label: '색상', value: '#445566'});
    Object.assign(window, {first});
    document.body.append(first.element, second.element);
  });
  const groups = page.getByRole('group', {name: '색상'});
  assert.equal(await groups.count(), 2);
  const first = groups.nth(0);
  const code = first.getByRole('textbox', {name: '색상', exact: true});
  assert.equal(await first.getByLabel('색상 선택', {exact: true}).inputValue(), '#112233');
  await code.fill('not-hex');
  assert.equal(await code.getAttribute('aria-invalid'), 'true');
  assert.match((await code.getAttribute('aria-description'))!, /16진수/);
  assert.equal(await code.getAttribute('aria-describedby'), null);
  await code.press('Enter');
  assert.equal(await code.getAttribute('aria-describedby'), await first.locator('.ds-hex-color-error').getAttribute('id'));
  assert.equal(await code.getAttribute('aria-description'), null);
  await code.fill('#ABCDEF');
  assert.equal(await code.getAttribute('aria-describedby'), null);
  assert.equal(await code.getAttribute('aria-invalid'), null);
  assert.equal(await first.locator('.ds-hex-color-error').textContent(), '');
  assert.equal(await groups.nth(1).getByRole('textbox', {name: '색상', exact: true}).inputValue(), '#445566');
  await code.fill('invalid');
  await code.press('Enter');
  await page.evaluate(() => (window as typeof window & {first: {update(next: {value: string}): void}}).first.update({value: '#123456'}));
  assert.equal(await code.getAttribute('aria-describedby'), null);
  assert.equal(await code.getAttribute('aria-invalid'), null);
  assert.equal(await first.locator('.ds-hex-color-error').textContent(), '');
  const ids = await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('외부 값 재설정은 조용하고 좁은 레이아웃·포커스·안전한 레이블을 유지한다', async t => {
  const page = await setup(t);
  await page.evaluate(async () => {
    const {hexColorInput} = await import('../system/hex-color-input.ts');
    const events: unknown[] = [];
    const control = hexColorInput({label: '<img src=x onerror=alert(1)>', value: '#ABC',
      onInvalid: invalid => events.push(['invalid', invalid]),
      onChange: value => events.push(['change', value])});
    (window as typeof window & {events: unknown[]; control: typeof control}).events = events;
    (window as typeof window & {control: typeof control}).control = control;
    document.body.append(control.element);
    control.element.style.width = '150px';
  });
  const code = page.getByRole('textbox', {name: '<img src=x onerror=alert(1)>',exact:true});
  assert.equal(await code.inputValue(), '#AABBCC');
  assert.equal(await page.locator('img, script').count(), 0);
  await code.focus();
  assert.equal(await page.locator('.ds-hex-color-row').evaluate(row => getComputedStyle(row).outlineStyle), 'solid');
  const rowBox = await page.locator('.ds-hex-color-row').boundingBox();
  const codeBox = await code.boundingBox();
  assert.ok(rowBox && codeBox && codeBox.x + codeBox.width <= rowBox.x + rowBox.width);
  await code.fill('wrong');
  assert.equal(await code.getAttribute('aria-invalid'), 'true');
  await page.evaluate(() => (window as unknown as {control: {update(next: {value: string; label: string; alpha: boolean}): void}}).control.update({value: '#1234', label: '새 색', alpha: true}));
  const updated = page.getByRole('textbox', {name: '새 색',exact:true});
  assert.equal(await updated.inputValue(), '#11223344');
  assert.equal(await updated.getAttribute('aria-invalid'), null);
  assert.equal(await page.locator('.ds-hex-color-swatch').inputValue(), '#112233');
  assert.deepEqual(await page.evaluate(() => (window as unknown as {events: unknown[]}).events), [['invalid', true]]);
  await updated.fill('#44556677');
  assert.deepEqual(await page.evaluate(() => (window as unknown as {events: unknown[]}).events), [
    ['invalid', true], ['change', '#44556677'],
  ]);
});
