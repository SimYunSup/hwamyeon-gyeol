import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import type { BehaviorReport } from '../src/review/behavior-replay.ts';

async function output(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'gyol-example-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const run = promisify(execFile);
const args = ['src/cli/hwamyeon-gyeol.ts', 'review', '--examples', '--out'];

test('독립 실행한 두 화면의 결과와 권한 거절을 확인하고 고장 난 제안에서 처음 달라진 조작을 찾는다', async t => {
  const dir = await output(t);
  await run(process.execPath, [...args, dir]);
  const report: BehaviorReport = JSON.parse(await readFile(join(dir, 'behavior.json'), 'utf8'));
  assert.equal(report.cases.length, 12);
  assert.deepEqual(report.cases.filter(c => c.status !== 'match'), []);
  for (const [id, source] of [['copy-command', 'npm ci'], ['copy-table', 'build-42']]) {
    const [success, denied] = report.cases.find(c => c.id === id)!.flows;
    for (const side of ['original', 'proposal'] as const) {
      assert.equal(success.steps[2][side].clipboard, source);
      assert.equal(denied.steps[2][side]['text:notice'], '복사 거절');
      assert.equal(denied.steps[3][side]['text:notice'], '');
      assert.equal(denied.steps[3][side].focus, 'reset');
    }
  }
  const broken = report.controls.map(({ id, detected, flow }) => {
    const step = flow.steps[flow.first!];
    return [id, detected, flow.first, step.original['text:result'] ?? step.original['value:first'] ?? step.original['text:notice'],
      step.proposal['text:result'] ?? step.proposal['value:first'] ?? step.proposal['text:notice']];
  });
  assert.deepEqual(broken.sort(), [
    ['copy-command', true, 2, '복사 완료', ''], ['linked', true, 3, '10', '20'], ['total', true, 1, '34', '30'],
  ]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 360, height: 760 } });
  page.setDefaultTimeout(2500);
  await page.goto(pathToFileURL(join(dir, 'behavior.html')).href);
  await page.getByText('합계를 처음 값으로 고정', { exact: false }).first().click();
  assert.match(await page.locator('details[open] .fault').innerText(), /첫 불일치.*첫 값 변경/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole('link', { name: /복사 전후와 판정 근거/ }).click();
  assert.match(await page.locator('#total').innerText(), /단정 4건 중 근거 부족 2건.*판단 가능 6건 중 보류 2건/);
  assert.match(await page.locator('#findings').innerText(), /필수 근거 1.*원문.*무조건 재사용.*인용 누락/s);
  await page.locator('#filter').selectOption('전후 비교');
  await page.locator('#after').click();
  assert.equal(await page.locator('#after').getAttribute('aria-pressed'), 'true');
});

test('브라우저가 설치되지 않은 실행은 제품 불일치에 넣거나 지난 유효 기록을 덮지 않는다', async t => {
  const dir = await output(t);
  const prior = join(dir, 'behavior.json');
  await writeFile(prior, '{"prior":true}');
  await assert.rejects(run(process.execPath, [...args, dir], { env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: dir } }), { code: 2 });
  const invalid = JSON.parse(await readFile(join(dir, 'invalid/behavior.json'), 'utf8'));
  assert.equal(invalid.summary.invalid, 12);
  assert.equal(invalid.summary.mismatch, 0);
  assert.equal(invalid.summary.match, 0);
  assert.equal(invalid.review, undefined);
  assert.deepEqual(JSON.parse(await readFile(prior, 'utf8')), { prior: true });
  await assert.rejects(run(process.execPath, [...args, dir, '--url', 'https://example.org/']), { code: 2 });
});
