import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { compileScreen, renderBoard } from '../src/screen/screen-system.ts';
import { createReview } from '../src/screen/screen-review.ts';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { observed } from './fixtures/screen-evidence.ts';
import { reportScales } from '../src/screen/screen-scales.ts';
import { luminance, type RGB } from '../system/theme.ts';

const snapshot: Snapshot = {
  schema: 'screen-styles/1',
  viewport: [900, 600],
  groups: [],
  variants: [
    {
      role: 'button',
      count: 9,
      style: {
        color: 'rgb(255, 255, 255)',
        'background-color': 'rgb(201, 31, 105)',
        padding: '4px 12px 0px',
        'font-size': '15px',
        'font-weight': '500',
        'line-height': 'normal',
        'font-family': 'Arial',
        'border-radius': '50%',
      },
    },
    {
      role: 'link',
      count: 2,
      style: {
        color: 'rgb(0, 70, 170)',
        'border-color': 'rgb(255, 255, 255) rgb(0, 70, 170)',
        'font-size': '14.9px',
        'border-width': '1px 0px',
      },
    },
  ],
};
test('회색 본문과 테두리를 강조색에 섞지 않고 실측색을 그대로 보존한다', () => {
  const muted = ['rgb(83, 89, 104)', 'rgb(187, 174, 183)', 'rgb(57, 61, 69)', 'rgb(114, 114, 114)', 'rgb(118, 125, 135)'];
  const sky = 'rgb(0, 89, 137)';
  const scales = reportScales([...muted, sky, 'rgb(186, 21, 95)'].map(value => ({ value, count: 3 })), []);
  const measured = (name: string) => scales.find(s => s.name === name)!.steps.filter(s => s.observed).map(s => s.value);
  assert.deepEqual(measured('sky'), [sky]);
  assert.deepEqual(measured('neutral'), [muted[3]]);
  assert.deepEqual(measured('neutral-warm'), [muted[1]]);
  assert.deepEqual(new Set(measured('neutral-cool')), new Set([muted[0], muted[2], muted[4]]));
  for (const step of scales.find(s => s.name === 'sky')!.steps) {
    const [r, g, b] = step.value.match(/\d+/g)!.map(Number);
    assert(r < g && g < b, step.value);
  }
});

test('밝기가 뒤집힌 파랑과 짙은 남색 사이에도 보간 단계를 둔다', () => {
  const colors = ['rgb(72, 79, 189)', 'rgb(51, 102, 204)', 'rgb(8, 61, 140)', 'rgb(16, 37, 61)'];
  const scale = reportScales(colors.map(value => ({ value, count: 1 })), []).find(s => s.name === 'blue')!;
  assert.deepEqual(new Set(scale.steps.filter(s => s.observed).map(s => s.value)), new Set(colors));
  const steps = scale.steps.map(s => s.value.match(/\d+/g)!.map(Number) as RGB);
  for (let i = 1; i < steps.length; i++) {
    assert(luminance(steps[i - 1]) > luminance(steps[i]));
    assert(steps[i].every((channel, j) => Math.abs(channel - steps[i - 1][j]) <= 60));
  }
});

test('각 계열은 12단계이고 원본값은 단계 충돌·복합 속성에서도 손실되지 않는다', () => {
  const compiled = compileScreen(snapshot);
  const css = createReview(compiled).tokenCSS();
  const variables = new Map([...css.matchAll(/\s+([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]));
  for (const scale of compiled.scales) {
    assert.equal(scale.steps.length, 12);
    assert.equal(new Set(scale.steps.map((t) => t.name)).size, 12);
    assert.ok(scale.steps.some((t) => t.observed));
    for (const step of scale.steps) assert.equal(variables.get(step.name), step.value);
  }
  for (const token of compiled.tokens) {
    const expanded = variables
      .get(token.name)!
      .replace(/var\(([^)]+)\)/g, (_, key: string) => variables.get(key)!);
    assert.equal(expanded, token.value);
  }
  assert.match(css, /--ui-size-1: var\(--scale-size-/);
  assert.match(css, /--ui-size-2: 14\.9px;/);
  assert.match(css, /--ui-leading-1: normal;/);
  assert.match(
    css,
    /--ui-inset-1: var\(--scale-inset-\d+\) var\(--scale-inset-\d+\) var\(--scale-inset-\d+\);/,
  );
});
test('승인 CSS는 사용한 계열만 전체 단계로 제공하고 미승인 링크의 파랑과 선 두께는 제외한다', () => {
  const behavior = observed();
  const data = {
    ...snapshot,
    captures: [{ run: behavior.run, source: behavior.source }],
    variants: [{ ...snapshot.variants[0], behavior }, snapshot.variants[1]],
  };
  const review = createReview(compileScreen(data));
  review.decide(0, 'approved');
  const css = review.approvedCSS();
  for (const family of ['neutral', 'pink', 'size', 'weight', 'inset', 'radius-percent']) {
    assert.equal(css.match(new RegExp(`--scale-${family}-\\d+:`, 'g'))?.length, 12, family);
  }
  assert.doesNotMatch(css, /--scale-(blue|stroke)-/);
  review.decide(0, 'rejected');
  assert.equal(review.approvedCSS(), '');
});

test('두 보기에서 같은 12단계 실측·생성 값을 읽고 결정 배경을 펼치지 않고 검토한다', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'screen-scales-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const compiled = compileScreen(snapshot);
  const file = join(dir, 'board.html');
  writeFileSync(file, renderBoard(snapshot, compiled).html);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.goto(pathToFileURL(file).href);
  for (const [mode, width] of [['browseMode', 1365], ['reviewMode', 360]] as const) {
    await page.setViewportSize({ width, height: 768 });
    await page.locator(`#${mode}`).click();
    await page.locator('a[href="#tokenPanel"]:visible').press('Enter');
    const panel = page.locator('#tokenPanel');
    assert.ok(await panel.locator('h2').evaluate((h) => {
      const { left, top, bottom } = h.getBoundingClientRect();
      return top >= 0 && bottom < innerHeight && h.contains(document.elementFromPoint(left + 5, top + 5));
    }));
    assert.equal(await panel.locator('details, pre').count(), 0);
    const rendered = await panel.locator('.ramp').evaluateAll((ramps) =>
      ramps.map((ramp) => [...ramp.querySelectorAll<HTMLElement>('.stop')].map((step) => {
        const rect = step.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.right <= innerWidth
          ? step.classList.contains('measured') : null;
      })),
    );
    assert.deepEqual(rendered, compiled.scales.map((scale) => scale.steps.map((step) => step.observed)));
    await panel.locator('a[href="#scale-pink"]').click();
    assert.equal(await page.locator(':target .measured i').evaluate((el) => getComputedStyle(el).backgroundColor),
      snapshot.variants[0].style['background-color']);
  }
  const download = page.waitForEvent('download');
  await page.locator('#tokenJson').click();
  assert.deepEqual(JSON.parse(readFileSync(await (await download).path(), 'utf8')),
    { tokens: compiled.tokens, scales: compiled.scales });
  const candidate = page.locator('#candidates article').first();
  await candidate.locator('.editStory').click();
  const dialog = page.locator('#storyDialog');
  const fields = {
    rule: '관찰한 크기 보존', reason: '본문과 구분', trigger: '두 원본 크기가 같은 단계에 대응',
    alternatives: '한 단계로 통일', evidence: '15px와 14.9px', cost: '두 값 관리',
    outcome: '원본 유지', revisit: '크기 규칙 변경 시',
  };
  for (const [name, value] of Object.entries(fields)) await dialog.locator(`[name="${name}"]`).fill(value);
  await dialog.locator('button.primary').click();
  await page.reload();
  await page.locator('#reviewMode').click();
  const story = candidate.locator('.story');
  assert.equal(await story.locator('details').count(), 0);
  const visible = await story.innerText();
  for (const text of Object.values(fields)) assert.ok(visible.includes(text));
});
