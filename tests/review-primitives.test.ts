import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { chromium } from 'playwright';
import { buildScales } from '../src/screen/screen-scales.ts';

// Load the browser modules directly, without a generated catalog or remote page.
test('관찰한 버튼과 아이콘의 모든 제안 크기, 링크, 배지와 공통 단계 표시', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.route('http://localhost/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({
      contentType: 'text/html', body: '<!doctype html><html lang="ko"><body class="ds-root"></body></html>',
    });
    if (!path.endsWith('.ts')) return route.abort();
    const source = readFileSync(new URL('..' + path, import.meta.url), 'utf8');
    return route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(source) });
  });
  await page.goto('http://localhost/');
  await page.addStyleTag({ content: readFileSync(new URL('../system/styles.css', import.meta.url), 'utf8') });
  const scales = buildScales([
    { name: '--ui-color-1', value: 'rgb(30, 30, 30)', count: 2 },
    { name: '--ui-size-1', value: '14px', count: 2 },
  ]);
  await page.evaluate(async (scales) => {
    // page.evaluate runs in Chromium, outside the Node test's module graph.
    const { foundations } = await import('../src/review/primitives.ts');
    const icon = document.createElement('span');
    icon.textContent = '×';
    const { base, sheet } = foundations({
      name: '도서', color: 'neutral-02', ink: 'neutral-11', soft: 'neutral-01',
      sources: { Button: ['목록', '상세'], Link: ['목록'], Badge: ['상세'], 'Segmented control': ['목록'] },
      buttons: ['담기', { label: '예약', disabled: true }, '구매', '공유',
        { label: '닫기', icon, iconOnly: true, variant: 'outline' }, '검색', '담기'],
      statuses: ['판매 중', '예약 가능', '무료배송', '오늘 도착', '소득공제'],
      links: [['상세', '/book']], choices: ['종이책', '전자책'],
      previews: [], query: '', actions: '도서별 실행', statusUse: '판매 상태',
    }, scales);
    document.body.append(base, sheet);
  }, scales);
  const buttons = page.locator('[data-component="Button"]');
  assert.equal(await buttons.count(), 1);
  const primary = buttons.getByRole('button', { name: '구매', exact: true }).first();
  const colors = await primary.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
  const { contrastRatio } = await import('../system/theme.ts');
  assert(contrastRatio(colors[0], colors[1]) >= 4.5);
  assert.deepEqual(await page.locator('.contrast-pair b').filter({ hasText: '기본 버튼 글자' }).evaluate(el =>
    [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]), colors);
  assert.equal(await page.getByRole('link', { name: '상세' }).getAttribute('href'), '/book');
  const sizes = { xs: 24, sm: 32, md: 40, lg: 48, xl: 56 };
  for (const [size, height] of Object.entries(sizes)) {
    const row = buttons.getByRole('group', { name: size.toUpperCase() });
    const forms = await row.getByRole('button').evaluateAll((nodes) => nodes.map((node) => ({
      name: node.ariaLabel || node.textContent, height: node.getBoundingClientRect().height,
    })));
    assert.deepEqual(forms, ['담기', '예약', '구매', '공유', '닫기', '검색'].map((name) => ({ name, height })));
    assert.ok(await row.getByRole('button', { name: '예약' }).isDisabled());
    const close = row.getByRole('button', { name: '닫기' });
    assert.ok(await close.evaluate((button) => {
      const outer = button.getBoundingClientRect();
      const icon = button.firstElementChild!.getBoundingClientRect();
      return outer.width === outer.height && icon.width > 0 && icon.height > 0 &&
        Math.abs(outer.left + outer.right - icon.left - icon.right) < 1 &&
        Math.abs(outer.top + outer.bottom - icon.top - icon.bottom) < 1;
    }));
    await close.press('Enter');
    assert.ok((await buttons.locator('output').innerText()).includes(size.toUpperCase()));
  }
  const selection = page.locator('[data-component="Segmented control"]');
  await selection.getByRole('button', { name: '전자책' }).press('Space');
  assert.equal(await selection.getByRole('button', { pressed: true }).innerText(), '전자책');
  for (const width of [1280, 340]) {
    await page.setViewportSize({ width, height: 760 });
    const badges = await page.locator('.ds-badge').evaluateAll((nodes) => nodes.map((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = node.getBoundingClientRect();
      const css = getComputedStyle(node);
      return { top: box.top, fits: range.getClientRects().length === 1 && box.right <= innerWidth &&
        Math.abs(box.width - range.getBoundingClientRect().width - parseFloat(css.paddingInlineStart) -
          parseFloat(css.paddingInlineEnd)) < 1 };
    }));
    assert.ok(badges.length && badges.every((badge) => badge.fits));
    if (width === 340) assert.ok(new Set(badges.map((badge) => badge.top)).size > 1);
    assert.equal(await page.locator('.scale-line').count(), scales.length);
    for (const { name } of scales)
      assert.equal(await page.locator(`[data-scale="${name}"] .sample-stop:visible`).count(), 12);
  }
});
