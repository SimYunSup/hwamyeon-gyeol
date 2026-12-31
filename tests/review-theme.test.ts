import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { chromium } from 'playwright';
import { contrastRatio } from '../system/theme.ts';
import { buildScales } from '../src/screen/screen-scales.ts';
import type { ReviewTheme } from '../src/review/review-theme.ts';

test('관찰한 색은 보존하고 표시·호버·누름·선택·오류에 적용한 색은 실제 배경에서 구분된다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  page.setDefaultTimeout(2500);
  await page.route('http://localhost/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({contentType: 'text/html', body: '<!doctype html><html lang="ko"><body></body></html>'});
    if (!path.endsWith('.ts')) return route.abort();
    const source = readFileSync(new URL('..' + path, import.meta.url), 'utf8');
    return route.fulfill({contentType: 'text/javascript', body: stripTypeScriptTypes(source)});
  });
  await page.goto('http://localhost/');
  await page.addStyleTag({content: readFileSync(new URL('../system/styles.css', import.meta.url), 'utf8')});
  const white = 'rgb(255, 255, 255)';
  const scales = buildScales([white, 'rgb(119, 119, 119)', 'rgb(118, 118, 118)', 'rgb(245, 245, 10)',
    'rgb(250, 180, 20)', 'rgb(252, 44, 44)', 'rgba(255, 255, 0, 0.3)'].map((value, i) => ({name:`--ui-color-${i}`,value,count:1})));
  const themes: ReviewTheme[] = [
    {color:'yellow-01',ink:'yellow-02',soft:'yellow-03',secondary:{ink:'orange-03',soft:'orange-02',indicator:'yellow-02'}},
    {color:'neutral-07',ink:'neutral-08',soft:'neutral-11'},
    {color:'yellow-a0_3-01',ink:'yellow-a0_3-02',soft:'yellow-a0_3-03'},
  ];
  for (const theme of themes) {
    await page.mouse.move(0, 0);
    const {checks, stops} = await page.evaluate(async ({scales,theme}) => {
      // Exercise the browser module boundary; the Node imports cannot access this DOM.
      const {applyReviewTheme} = await import('../src/review/review-theme.ts');
      const {button, badge, field, cardCheckbox} = await import('../system/index.ts');
      const root = document.createElement('main');
      document.body.replaceChildren(root);
      const checks = applyReviewTheme(root, scales, theme);
      const email = field({id:'email',label:'이메일'});
      email.setError('이메일 주소를 확인하세요.');
      root.append(button('확인'), button('취소', {variant:'soft'}), button('삭제', {variant:'danger'}),
        badge('저장됨','success'), badge('확인 필요','attention'), badge('오류','danger'), email.root,
        cardCheckbox({name:'choices',label:'안내 받기',value:'yes',hint:'선택 사항',checked:true}));
      const style = getComputedStyle(root);
      return {checks, stops: scales.flatMap(ramp => ramp.steps.map(step => style.getPropertyValue(step.name).trim()))};
    }, {scales, theme});
    assert.deepEqual(stops, scales.flatMap(scale => scale.steps.map(step => step.value)));
    for (const check of checks) {
      assert.equal(check.ratio, contrastRatio(check.foreground, check.background), check.name);
      assert.ok(check.ratio >= check.threshold, `${theme.color}: ${check.name} ${check.ratio}`);
    }
    for (const pair of await page.locator('.ds-badge,.ds-card-choice,.ds-button,.ds-input').evaluateAll(nodes =>
      nodes.map(node => {
        const style = getComputedStyle(node);
        const hint = node.querySelector('small');
        return {text:style.color, bg:style.backgroundColor, hint:hint && getComputedStyle(hint).color};
      }))) {
      assert.ok(contrastRatio(pair.text,pair.bg) >= 4.5, JSON.stringify(pair));
      if (pair.hint) assert.ok(contrastRatio(pair.hint,pair.bg) >= 4.5, JSON.stringify(pair));
    }
    const error = await page.locator('.ds-error').evaluate(el => getComputedStyle(el).color);
    assert.ok(contrastRatio(error, white) >= 4.5);
    const primary = page.getByRole('button', {name:'확인'});
    await primary.press('Tab');
    await page.keyboard.press('Shift+Tab');
    const focus = await primary.evaluate(el => {
      const css = getComputedStyle(el);
      return { visible: el.matches(':focus-visible') && css.outlineStyle !== 'none', color: css.outlineColor };
    });
    assert.ok(focus.visible && contrastRatio(focus.color, white) >= 3);
    for (const state of ['기본', '호버', '눌린']) {
      if (state === '호버') await primary.hover();
      if (state === '눌린') await page.mouse.down();
      const [text,bg,edge] = await primary.evaluate(el => {
        const style = getComputedStyle(el);
        return [style.color,style.backgroundColor,style.borderTopColor];
      });
      assert.ok(contrastRatio(text,bg) >= 4.5, `${theme.color} ${state}`);
      assert.ok(contrastRatio(edge,white) >= 3);
      const pair = checks.find(check => check.name === `${state} 버튼 글자`)!;
      assert.deepEqual([text,bg], [pair.foreground,pair.background]);
    }
    await page.mouse.up();
  }
});
