import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { auditRender } from '../src/audit/render-audit.ts';
import { compareBehavior, type BehaviorReport } from '../src/review/behavior-replay.ts';
import { behaviorCases } from '../src/review/behavior-cases.ts';

async function output(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'gyol-example-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const run = promisify(execFile);
const args = ['src/cli/hwamyeon-gyeol.ts', 'review', '--examples', '--out'];

test('두 화면이 똑같이 틀려도 기준과 대조하고, 마지막에 복구돼도 첫 오류를 놓치지 않는다', () => {
  const sum = behaviorCases.find(item => item.id === 'total')!;
  const states = [sum.initial, ...sum.steps.map(s => s.expect)];
  const stale = states.map((state,i) => i === 1 ? {...state, 'text:result':'30'} : state);
  const result = compareBehavior(sum, {states:stale}, {states:stale});
  assert.equal(result.status, 'mismatch');
  assert.equal(result.first, 1);
  assert.deepEqual(result.steps[1].differences, ['text:result']);
  assert.equal(result.steps[1].expect['text:result'], '34');
});

test('안내 문구, 선택 수, 키보드 초점은 각각 비교하고 누락되거나 막힌 조작을 불일치로 세지 않는다', () => {
  const guidance = behaviorCases.find(item => item.id === 'guidance')!;
  const states = [guidance.initial, ...guidance.steps.map(s => s.expect)];
  for (const [key, value] of [['text:notice','한 개 더 선택하세요'], ['text:count','1/2'], ['focus','first']]) {
    const changed = structuredClone(states);
    changed[4][key] = value;
    const result = compareBehavior(guidance, {states}, {states:changed});
    assert.equal(result.status, 'mismatch');
    assert.equal(result.first, 4);
    assert.deepEqual(result.steps[4].differences, [key]);
  }
  const missing = structuredClone(states);
  delete missing[4]['text:notice'];
  const incomplete = compareBehavior(guidance, {states}, {states:missing});
  assert.equal(incomplete.status, 'invalid');
  assert.match(incomplete.issue!, /두 번째 항목 선택.*누락/);
  assert.equal(incomplete.first, undefined);
  const blocked = compareBehavior(guidance, {states:states.slice(0,2), issue:'입력란이 가려졌습니다.'}, {states});
  assert.equal(blocked.status, 'invalid');
  assert.equal(blocked.issue, '입력란이 가려졌습니다.');
  assert.deepEqual(blocked.steps.map(step => step.original.focus), ['', 'first']);
});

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
  const controls = Object.fromEntries(report.controls.map(control => [control.id, control]));
  assert.deepEqual(report.controls.filter(c => !c.detected), []);
  assert.deepEqual(Object.keys(controls).sort(), report.cases.map(c => c.id).sort());
  const failure = (id: string) => {
    const { flow } = controls[id];
    assert.equal(flow.status, 'mismatch');
    return flow.steps[flow.first!];
  };
  assert.equal(failure('linked').proposal['value:first'], '20');
  assert.equal(failure('total').original['text:result'], '34');
  assert.equal(failure('total').proposal['text:result'], '30');
  assert.equal(failure('copy-command').proposal['text:notice'], '');
  const denial = failure('copy-table');
  assert.equal(controls['copy-table'].flow.permission, 'deny');
  assert.equal(denial.proposal['text:notice'], '복사 거절');
  assert.equal(denial.original.falseSuccess, false);
  assert.equal(denial.proposal.falseSuccess, true);
  assert.equal(failure('single').proposal['checked:first'], true);
  assert.equal(failure('multiple').proposal['checked:first'], false);
  assert.equal(failure('rating-read').proposal.focus, 'rating');
  assert.equal(failure('rating-edit').proposal['text:result'], '1점');
  assert.equal(failure('current').proposal['exists:previous'], true);
  assert.equal(failure('history').proposal['text:missing'], '6월 2일 · 정상');
  assert.equal(failure('plain').proposal['text:count'], '1/2');
  assert.equal(failure('guidance').proposal['text:notice'], '한 개 더 선택하세요');
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 360, height: 760 } });
  page.setDefaultTimeout(2500);
  await page.goto(pathToFileURL(join(dir, 'behavior.html')).href);
  assert.match(await page.getByRole('heading',{level:1}).innerText(), /12개가 모두 기준과 일치/);
  assert.deepEqual(await page.locator('#check-total li strong').allTextContents(), ['30','34','54','30']);
  assert.deepEqual(await page.locator('#check-guidance li strong').allTextContents(),
    ['선택하세요','한 개 더 선택하세요','준비 완료','한 개 더 선택하세요','선택하세요']);
  assert.equal(await page.locator('input,textarea').count(),0);
  assert.deepEqual((await auditRender(page, 'main')).violations, []);
  assert.equal(await page.locator('script').count(), 0);
  assert.match(await page.locator('.control-summary').innerText(), /일부러 넣은 오류 12개 중 12개 발견/);
  await page.locator('#check-guidance a').press('Enter');
  await page.locator('#normal-guidance').waitFor({state:'visible'});
  assert.match(await page.locator('#normal-guidance').innerText(), /두 번째 항목 선택.*준비 완료/s);
  await page.locator('summary').filter({hasText:'합계를 처음 값으로 고정'}).click();
  assert.match(await page.locator('details[open] .fault').innerText(), /첫 불일치.*첫 값 변경.*결과 · 기준 34 → 설계안 30/s);
  await page.locator('summary').filter({hasText:'거절 안내 직전에 성공 문구 노출'}).click();
  assert.match(await page.locator('#fault-copy-table .fault').innerText(), /권한을 거절한 상태에서 Enter.*거절 전 성공 안내 · 기준 없음 → 설계안 있음/s);
  await page.locator('#fault-copy-table').getByRole('link', {name:'정상 예제와 대조'}).click();
  await page.locator('#normal-copy-table').waitFor({state:'visible'});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole('link', { name: /복사 전후와 판정 근거/ }).click();
  assert.match(await page.locator('#total').innerText(), /단정 6건 중 근거 부족 2건.*판단 가능 8건 중 보류 2건.*같은 인용 재검토 1건/);
  assert.match(await page.locator('#findings').innerText(), /필수 근거 1.*원문.*무조건 재사용.*인용 누락/s);
  await page.locator('#filter').selectOption('같은 인용 재검토');
  assert.match(await page.locator('#findings').innerText(), /같은 구절을 1·2번에 인용/);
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
  assert.equal(invalid.summary.skipped, 12);
  assert.equal(invalid.summary.missed, 0);
  const outputHTML = await readFile(join(dir, 'invalid/behavior.html'), 'utf8');
  assert.match(outputHTML, /끝내지 못한 검사가 있습니다/);
  assert.match(outputHTML, /Chromium을 시작하지 못했습니다/);
  assert.doesNotMatch(outputHTML, /모두 기준과 일치합니다/);
  assert.equal(invalid.review, undefined);
  assert.deepEqual(JSON.parse(await readFile(prior, 'utf8')), { prior: true });
  await assert.rejects(run(process.execPath, [...args, dir, '--url', 'https://example.org/']), { code: 2 });
});
