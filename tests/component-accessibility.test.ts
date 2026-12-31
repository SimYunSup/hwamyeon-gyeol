import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test, type TestContext } from 'node:test';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser } from 'playwright';
import { auditRender } from '../src/audit/render-audit.ts';
import { replayPage } from '../src/review/behavior-browser.ts';
import { captureProbedPage } from '../src/screen/capture-screen.ts';
import { componentLibrary } from '../src/screen/component-library.ts';
import { compileScreen, renderBoard } from '../src/screen/screen-system.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

async function open(t: TestContext, html: string) {
  const dir = mkdtempSync(join(tmpdir(), 'gyol-controls-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'index.html');
  writeFileSync(file, html);
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  page.setDefaultTimeout(3000);
  await page.goto(pathToFileURL(file).href);
  return page;
}

test('보드에서 키보드로 예시를 선택하고 색상 입력 오류를 고친다', async t => {
  const original = await browser.newPage({ offline: true });
  t.after(() => original.close());
  await original.setContent(`<!doctype html><fieldset><legend>글자색</legend>
    <input type="color" value="#664499"><input value="#664499"></fieldset>
    <button style="background:rgba(0,0,255,.5);color:white">저장</button>
    <script>const [swatch,field]=document.querySelectorAll('input');
      swatch.onchange=()=>field.value=swatch.value;field.onchange=()=>swatch.value=field.value;</script>`);
  const snapshot = await captureProbedPage(original, false, undefined);
  const page = await open(t, renderBoard(snapshot, compileScreen(snapshot)).html);
  const menu = page.getByRole('navigation', { name: '구현된 컴포넌트' });
  await menu.getByRole('button', { name: 'HexColorInput' }).press('Enter');
  const sheet = page.locator('#componentSheet');
  assert(await sheet.evaluate(el => el === document.activeElement));
  await page.keyboard.press('Tab');
  const swatch = sheet.getByLabel('글자색 선택', { exact: true });
  assert(await swatch.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineStyle !== 'none'));
  await page.keyboard.press('Tab');
  const code = sheet.getByRole('textbox', { name: '글자색', exact: true });
  assert(await code.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineStyle !== 'none'));
  await code.fill('#gg');
  await code.press('Enter');
  const error = sheet.getByRole('status');
  assert.match(await error.innerText(), /16진수/);
  assert.equal(await code.getAttribute('aria-describedby'), await error.getAttribute('id'));
  assert.deepEqual((await auditRender(page, '#componentPanel')).violations, []);
  await code.fill('#777');
  await code.press('Enter');
  assert.equal(await swatch.inputValue(), '#777777');
  assert.equal(await code.getAttribute('aria-invalid'), null);
  assert.equal(await code.getAttribute('aria-describedby'), null);
  assert(await code.evaluate(el => el === document.activeElement));
  await page.setViewportSize({ width: 320, height: 680 });
  assert(await sheet.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.getByRole('combobox', { name: '컴포넌트 선택' }).selectOption('button');
  await sheet.getByRole('button', { name: '추가' }).press('Space');
  assert.equal(await sheet.getByRole('status').innerText(), '1개');
  const unverified = structuredClone(snapshot);
  unverified.inputProbes![0]!.checks[0].status = 'oneWay';
  assert.throws(() => compileScreen(unverified), /색상 선택과 HEX/);
});

test('생성한 미리보기의 기본·오류·선택 상태와 내려받은 사용 코드가 레이블과 키보드 동작을 유지한다', async t => {
  // Mount the same templates and standalone runtime used in the offline board.
  const kinds = ['dimensionInput', 'sliderInput', 'hexColorInput', 'statusBanner', 'cardCheckbox', 'cardRadio',
    'checkbox', 'radio', 'input', 'textarea', 'select', 'toggle', 'tabs', 'summary', 'dialog', 'CardLink', 'link', 'card', 'badge', 'button'];
  const library = componentLibrary(kinds.map(kind => ({ kind, category: '데이터 입력', name: kind, examples: [] })));
  const page = await open(t, `<!doctype html><html lang="ko"><title>컴포넌트 예시</title><style>${library.styles}</style>
    <main>${library.templates}<div id="componentEvidence" tabindex="-1">사용 근거</div></main>
    <script>const mount = ${library.runtime};
      for (const template of document.querySelectorAll('template[data-component]')) {
        const root = document.createElement('article');
        root.id = template.dataset.component;
        root.append(template.content);
        template.replaceWith(root);
        mount(root, root.id);
      }</script></html>`);
  const email = page.getByRole('textbox', { name: /회신 이메일/ });
  await email.fill('wrong');
  await email.press('Tab');
  assert.equal(await email.getAttribute('aria-invalid'), 'true');
  assert.match(await email.evaluate(el => document.getElementById(el.getAttribute('aria-describedby')!)!.innerText), /이메일/);
  const toggle = page.getByRole('switch', { name: '알림 받기' });
  await toggle.press('Space');
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  await page.getByRole('tab', { name: '진행 중' }).press('End');
  assert.equal(await page.getByRole('tabpanel').innerText(), '완료 목록');
  const selected = page.locator('#cardRadio').getByRole('radio', { name: '매주' });
  await selected.press('Space');
  assert(await selected.isChecked());
  const report = await auditRender(page, '.api-stage');
  assert.deepEqual(report.violations, []);
  await email.fill('example@example.org');
  assert.equal(await email.getAttribute('aria-invalid'), 'false');
  const opener = page.getByRole('button', { name: '내용 확인' });
  await opener.press('Enter');
  const dialog = page.getByRole('dialog', { name: '내용 확인' });
  assert.deepEqual((await auditRender(page, 'dialog[open]')).violations, []);
  await dialog.getByRole('button', { name: '닫기' }).press('Escape');
  assert(await opener.evaluate(el => el === document.activeElement));

  const code = await page.locator('#cardRadio pre code').innerText();
  const consumer = await replayPage(browser, code);
  t.after(() => consumer.close());
  // Load the exact generated module in the offline consumer, not in Node.
  await consumer.evaluate(async url => { await import(url); }, '/component.js');
  const group = consumer.getByRole('group', { name: '알림 주기' });
  await group.getByRole('radio', { name: '매주' }).press('ArrowLeft');
  assert(await group.getByRole('radio', { name: '매일' }).isChecked());
  assert.equal(await group.getByRole('radio', { checked: true }).count(), 1);
});
