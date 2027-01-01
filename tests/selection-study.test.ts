import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { chromium } from 'playwright';
import { probeSelections, validSelectionStudies, type SelectionStudy } from '../src/screen/selection-study.ts';

async function pageFor(t: TestContext, html: string) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, viewport: { width: 900, height: 700 } });
  page.setDefaultTimeout(1200);
  await page.setContent(html);
  return page;
}

const group = (contents = '') => `<fieldset><legend>준비물 선택</legend>
  <label><input type="checkbox" name="items">지도</label>
  <label><input type="checkbox" name="items">나침반</label>
  <output id="count">0/2</output><output id="notice">선택하세요</output>${contents}</fieldset>`;
const countScript = (notice = "n===0?'선택하세요':n===1?'한 개 더 선택하세요':'준비 완료'") => `<script>
  document.querySelector('fieldset').addEventListener('change',()=>{
    const n=[...document.querySelectorAll('input[type=checkbox]')].filter(input=>input.checked).length;
    document.querySelector('#count').textContent=n+'/2';
    document.querySelector('#notice').textContent=${notice};
  });
</script>`;

test('confirms each count in both selection orders, preserves focus and restores the checked vector', async t => {
  const page = await pageFor(t, group() + countScript());
  const studies = await probeSelections(page);
  assert.equal(studies.length, 1);
  assert.equal(studies[0].status, 'confirmed');
  assert.equal(validSelectionStudies(studies), true);
  if (studies[0].status !== 'confirmed') return;
  assert.equal(studies[0].steps.length, 13);
  assert.deepEqual(studies[0].steps.map(step => step.source),
    [null, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1]);
  assert.deepEqual(studies[0].steps.filter(step => step.count === '1/2').map(step => step.notice),
    Array(6).fill('한 개 더 선택하세요'));
  assert.deepEqual(await page.locator('input').evaluateAll(nodes =>
    nodes.map(node => (node as HTMLInputElement).checked)), [false, false]);
  assert.equal(await page.locator('#notice').textContent(), '선택하세요');
});

test('confirms a neutral role group with no notice and three independent checkboxes', async t => {
  const page = await pageFor(t, `<div role="group" aria-label="Checklist">
    <label><input type="checkbox">Map</label><label><input type="checkbox">Compass</label>
    <label><input type="checkbox">Water</label><output id="count">0/3</output></div>
    <script>
      document.querySelector('[role=group]').addEventListener('change',()=>{
        const n=document.querySelectorAll('input:checked').length;
        document.querySelector('#count').textContent=n+'/3';
      });
    </script>`);
  const studies = await probeSelections(page);
  assert.deepEqual(studies.map(study => study.status), ['confirmed']);
  assert.equal(validSelectionStudies(studies), true);
  if (studies[0].status === 'confirmed') {
    assert.deepEqual(new Set(studies[0].steps.map(step => step.count)), new Set(['0/3', '1/3', '2/3', '3/3']));
    assert.equal(studies[0].steps.every(step => step.notice === null), true);
  }
  assert.equal(await page.locator('input:checked').count(), 0);
});

test('measures four count-dependent guidance states with a changed selection order', async t => {
  const page = await pageFor(t, `<fieldset><legend>준비물</legend>
    <label><input type="checkbox">지도</label><label><input type="checkbox">나침반</label>
    <label><input type="checkbox">물</label><label><input type="checkbox">랜턴</label>
    <output id="count">0/4</output><span role="status" id="notice">선택하세요</span></fieldset>
    <script>
      document.querySelector('fieldset').addEventListener('change',()=>{
        const n=document.querySelectorAll('input:checked').length;
        document.querySelector('#count').textContent=n+'/4';
        document.querySelector('#notice').textContent=['선택하세요','3개 더 선택하세요',
          '2개 더 선택하세요','한 개 더 선택하세요','준비 완료'][n];
      });
    </script>`);
  const studies = await probeSelections(page);
  assert.deepEqual(studies.map(study => study.status), ['confirmed']);
  assert.equal(validSelectionStudies(studies), true);
  if (studies[0].status === 'confirmed') {
    const byCount = new Map(studies[0].steps.map(step => [step.count, step.notice]));
    assert.deepEqual([...byCount.values()], ['선택하세요', '3개 더 선택하세요',
      '2개 더 선택하세요', '한 개 더 선택하세요', '준비 완료']);
  }
  assert.equal(await page.locator('input:checked').count(), 0);
});

test('rejects item-dependent notices even when counts remain correct and restores', async t => {
  const page = await pageFor(t, group() + countScript("n===0?'선택하세요':n===2?'준비 완료':document.querySelectorAll('input')[0].checked?'한 개 더 선택하세요':'1개 더 선택하세요'"));
  const studies = await probeSelections(page);
  assert.deepEqual(studies.map(study => study.status), ['mismatch']);
  assert.equal(await page.locator('input:checked').count(), 0);
  assert.equal(await page.locator('#count').textContent(), '0/2');
});

test('rejects a stale completion notice despite accurate counts', async t => {
  const page = await pageFor(t, group() + countScript("n===0?'선택하세요':'한 개 더 선택하세요'"));
  assert.deepEqual((await probeSelections(page)).map(study => study.status), ['mismatch']);
  assert.equal(await page.locator('input:checked').count(), 0);
  assert.equal(await page.locator('#notice').textContent(), '선택하세요');
});

test('reports stale count as mismatch, not a confirmed rule', async t => {
  const page = await pageFor(t, group());
  assert.deepEqual((await probeSelections(page)).map(study => study.status), ['mismatch']);
  assert.equal(await page.locator('input:checked').count(), 0);
});

test('stops on failed restoration without probing a second group', async t => {
  const first = group();
  const second = group().replaceAll('id="count"', 'id="nextCount"').replaceAll('id="notice"', 'id="nextNotice"');
  const page = await pageFor(t, first + second + `<script>
    document.querySelector('fieldset').addEventListener('change',()=>{
      document.querySelector('#count').textContent='9/2';
    });
    document.querySelectorAll('fieldset')[1].addEventListener('change',()=>{window.secondTouched=true});
  </script>`);
  assert.deepEqual((await probeSelections(page)).map(study => study.status), ['notRestored']);
  assert.equal(await page.evaluate(() => (window as typeof window & { secondTouched?: boolean }).secondTouched), undefined);
});

test('ignores unsafe groups and ambiguous outputs without touching controls', async t => {
  const page = await pageFor(t, `<form>${group()}</form>
    <fieldset><legend>결제 선택</legend><label><input type="checkbox">첫째</label>
      <label><input type="checkbox">둘째</label><output>0/2</output></fieldset>
    ${group('<output>0/2</output>')}
    <fieldset><legend>도구 선택</legend><label><input type="checkbox" disabled>첫째</label>
      <label><input type="checkbox">둘째</label><output>0/2</output></fieldset>
    <fieldset><legend>준비물 선택</legend><label><input type="checkbox">첫째</label>
      <label><input type="checkbox">둘째</label><output>0/2</output>
      <a href="#do-not-click">결제</a></fieldset>`);
  assert.deepEqual(await probeSelections(page), []);
  assert.equal(await page.locator('input:checked').count(), 0);
});

test('reports a covered checkbox as unreachable without dispatching a change', async t => {
  const page = await pageFor(t, `<style>#cover{position:absolute;left:0;top:0;width:900px;height:700px;z-index:10;background:white}</style>
    ${group()}<div id="cover"></div>${countScript()}`);
  assert.deepEqual((await probeSelections(page)).map(study => study.status), ['unreachable']);
  assert.equal(await page.locator('input:checked').count(), 0);
});

test('validator rejects unapproved strings, unexpected fields, wrong plans and count mismatch', async t => {
  const page = await pageFor(t, group() + countScript());
  const [study] = await probeSelections(page);
  assert.equal(study.status, 'confirmed');
  const clone = () => structuredClone(study) as SelectionStudy;
  if (study.status !== 'confirmed') return;
  const altered = clone();
  if (altered.status !== 'confirmed') return;
  altered.steps[2].notice = '사용자 데이터';
  assert.equal(validSelectionStudies([altered]), false);
  altered.steps[2].notice = '한 개 더 선택하세요';
  assert.equal(validSelectionStudies([altered]), false);
  altered.steps[2].notice = '준비 완료';
  altered.steps[2].count = '1/2';
  assert.equal(validSelectionStudies([altered]), false);
  altered.steps[2].count = '2/2';
  altered.steps[2].source = 0;
  assert.equal(validSelectionStudies([altered]), false);
  const injected = clone() as SelectionStudy & { raw?: string };
  injected.raw = '원본 라벨';
  assert.equal(validSelectionStudies([injected]), false);
});
