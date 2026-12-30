import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test, { type TestContext } from 'node:test';
import { chromium } from 'playwright';

async function setup(t: TestContext) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.route('http://localhost/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="ko"><body class="ds-root"></body></html>' });
    if (path !== '/system/card-choice.ts') return route.abort();
    const source = readFileSync(new URL('../system/card-choice.ts', import.meta.url), 'utf8');
    return route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(source) });
  });
  await page.goto('http://localhost/');
  await page.addStyleTag({ content: readFileSync(new URL('../system/styles.css', import.meta.url), 'utf8') });
  return page;
}

test('카드 체크박스의 기본값, 힌트, 혼합 상태와 폼 초기화', async (t) => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // Browser module boundary: this test deliberately loads the source served by the offline route.
    const { cardCheckbox } = await import('../system/card-choice.ts');
    const form = document.createElement('form');
    const changes: unknown[] = [];
    (window as typeof window & { changes: unknown[] }).changes = changes;
    form.append(
      cardCheckbox({ label: '<선택>', name: 'item', value: 'first', checked: true, hint: '<안내>', onChange: (checked, value) => changes.push([checked, value]) }),
      cardCheckbox({ label: '보류', name: 'item', value: 'mixed', indeterminate: true, onChange: (checked, value) => changes.push([checked, value]) }),
      cardCheckbox({ label: '제외', name: 'item', value: 'disabled', disabled: true, onChange: (checked, value) => changes.push([checked, value]) }),
    );
    document.body.append(form);
  });
  const first = page.getByRole('checkbox', { name: '<선택>' });
  const mixed = page.getByRole('checkbox', { name: '보류' });
  const disabled = page.getByRole('checkbox', { name: '제외' });
  assert.equal(await first.isChecked(), true);
  assert.equal(await first.getAttribute('aria-describedby') !== null, true);
  assert.equal(await first.evaluate(el => document.getElementById(el.getAttribute('aria-describedby')!)?.textContent), '<안내>');
  assert.equal(await page.locator('script').count(), 0);
  assert.equal(await mixed.evaluate((el: HTMLInputElement) => el.indeterminate), true);
  assert.equal(await disabled.isDisabled(), true);
  await page.locator('label.ds-card-choice').first().click();
  await mixed.press('Space');
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { changes: unknown[] }).changes), [[false, 'first'], [true, 'mixed']]);
  assert.equal(await mixed.evaluate((el: HTMLInputElement) => el.indeterminate), false);
  assert.deepEqual(await page.locator('form').evaluate((form: HTMLFormElement) => [...new FormData(form).entries()]), [['item', 'mixed']]);
  await page.locator('form').evaluate((form: HTMLFormElement) => form.reset());
  assert.equal(await first.isChecked(), true);
  assert.equal(await mixed.isChecked(), false);
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { changes: unknown[] }).changes), [[false, 'first'], [true, 'mixed']]);
});

test('카드 라디오의 그룹은 독립적이며 화살표 선택에서만 통지한다', async (t) => {
  const page = await setup(t);
  await page.evaluate(async () => {
    // Browser module boundary: this test deliberately loads the source served by the offline route.
    const { cardRadio } = await import('../system/card-choice.ts');
    const changes: string[] = [];
    (window as typeof window & { changes: string[] }).changes = changes;
    for (const [name, values] of [['team', ['small', 'large']], ['schedule', ['now', 'later']]] as const) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = name;
      group.append(legend);
      for (const value of values) group.append(cardRadio({ label: value, name, value, checked: value === values[0], onChange: selected => changes.push(selected) }));
      document.body.append(group);
    }
  });
  const small = page.getByRole('radio', { name: 'small' });
  await small.focus();
  await small.press('ArrowRight');
  assert.equal(await page.getByRole('radio', { name: 'large' }).isChecked(), true);
  assert.equal(await page.getByRole('radio', { name: 'now' }).isChecked(), true);
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { changes: string[] }).changes), ['large']);
  await page.getByRole('radio', { name: 'later' }).check();
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { changes: string[] }).changes), ['large', 'later']);
});
