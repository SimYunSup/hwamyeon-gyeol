import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { auditRender } from '../src/audit/render-audit.ts';
import { contrastRatio } from '../system/theme.ts';

test('색상 대비는 표시값이 아닌 원래 비율로 판정하고 반투명 색을 흰색 위로 단정하지 않는다', () => {
  const white = 'rgb(255, 255, 255)';
  assert.equal(contrastRatio(white, 'rgb(0, 0, 0)'), 21);
  assert.ok(contrastRatio(white, 'rgb(118, 118, 118)') >= 4.5);
  assert.ok(contrastRatio('rgb(119, 119, 119)', white) < 4.5);
  assert.throws(() => contrastRatio(white, 'rgba(1, 2, 3, 0.3)'), TypeError);
});

test('여러 사용처에서 접근 가능한 이름과 텍스트 명도 오류를 찾고 기존 화면은 판정에서 분리한다', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'render-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const html = join(dir, 'index.html');
  writeFileSync(
    html,
    `<!doctype html><html lang="ko"><title>대비 확인</title><style>body{background:white;color:#222;font:16px sans-serif}button{padding:12px}</style><main>
    <section class="before"><input></section><section class="after"><button></button></section>
    <section class="after"><p style="color:#aaa">일반 안내</p></section><section class="good"><button>확인</button></section></main></html>`,
  );
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(pathToFileURL(html).href);
  const { violations } = await auditRender(page, '.after');
  const failures = violations.map((v) => v.rule);
  assert.ok(failures.includes('button-name'));
  assert.ok(failures.includes('color-contrast'));
  assert.ok(!failures.includes('label'));
  assert.deepEqual((await auditRender(page, '.good')).violations, []);
  await assert.rejects(auditRender(page, '.missing'), /검사 영역/);
});
