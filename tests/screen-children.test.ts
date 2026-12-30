import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compileScreen, combineScreens } from '../src/screen/screen-system.ts';
import { createReview } from '../src/screen/screen-review.ts';
import type { Snapshot, LinkEvidence } from '../src/screen/observe-screen.ts';
import { observed } from './fixtures/screen-evidence.ts';
import { chromium } from 'playwright';
import { observeScreen } from '../src/screen/observe-screen.ts';
import { componentInventory } from '../src/screen/screen-inventory.ts';

test('같은 스타일의 링크, 분류 펼침, 묶음 카드와 조건 스위치를 동작 단위로 나눈다', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`<base href="https://example.org/"><style>a{display:block}li{position:relative;width:240px;height:60px}li a{position:absolute;inset:0}</style>
    <nav><a href="/a" aria-haspopup="dialog" aria-expanded="false">분류</a><a href="/b">일반</a></nav>
    <ul><li><b>두 개</b><span>단위가</span><a href="/c" aria-label="묶음"></a></li></ul>
    <a href="/d"><img alt="" width="84" height="110" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='84' height='110' fill='green'/%3E%3C/svg%3E"><strong>상세</strong></a>
    <a href="/icons"><img alt="" width="16" height="16" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='8' cy='8' r='6'/%3E%3C/svg%3E"><span>연락처</span></a>
    <button role="switch" aria-checked="false">배송비 포함</button>
    <a href="/e"><span>조건</span><button>비교</button></a>`);
  const data = await page.evaluate(observeScreen, false);
  const links = data.variants.filter(v => v.role === 'link');
  assert.equal(links.filter(v => v.pattern === 'LinkDropdown').length, 1);
  assert.equal(links.filter(v => v.pattern === 'CardLink').reduce((n,v)=>n+v.count,0), 2);
  assert.ok(links.some(v => !v.pattern));
  const compiled = compileScreen(data);
  const names = new Set(componentInventory(data).map(f=>f.kind));
  for (const name of ['LinkDropdown', 'link', 'CardLink', 'toggle']) assert.ok(names.has(name), name);
  assert.equal(compiled.branches.candidates.length,0);
  const passive: Snapshot = {...capture, variants: ['heading','text'].map(role => ({role,style:{color:'red'},count:3})),
    groups:[{parts:[0,1],count:3,align:'left',kind:'section'}]};
  assert.deepEqual(compileScreen(passive).candidates, []);
});

const link: LinkEvidence = {
  part: 0,
  action: 'internal',
  disabled: false,
  current: false,
  selected: false,
  marker: false,
  newWindow: false,
  icon: false,
  samePath: false,
};
const capture: Snapshot = {
  schema: 'screen-styles/1',
  viewport: [900, 700],
  variants: ['link', 'link', 'button', 'text'].map((role, i) => ({
    role,
    count: 4,
    style: { color: `rgb(${i}, 0, 0)` },
  })),
  groups: [
    {
      kind: 'menu',
      family: 1,
      align: 'left',
      parts: [0, 1, 2, 3],
      count: 4,
      links: [link, { ...link, part: 1, action: 'command' }],
    },
  ],
};
test('전체 목록은 화면 한 곳에만 있는 역할과 조합 내부 동작을 원본 번호로 보존한다', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'screen-inventory-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const detail = structuredClone(capture);
  detail.variants.push({ role: 'input', count: 1, style: { color: 'black' } });
  detail.groups[0].links = [link, { ...link, part: 1 }];
  const source = join(dir, 'screens.json');
  writeFileSync(source, JSON.stringify(combineScreens([
    { name: '메뉴', snapshot: capture },
    { name: '상세', snapshot: detail },
  ])));
  execFileSync(process.execPath, [join(import.meta.dirname, '../src/cli/hwamyeon-gyeol.ts'), 'review', source, '--static', '--out', dir]);
  const { screens } = JSON.parse(readFileSync(join(dir, 'inventory.json'), 'utf8'));
  assert.deepEqual(screens[0].variants.button, [2]);
  assert.deepEqual(screens[0].linkGroups, { internal: [0], command: [0] });
  assert.deepEqual(screens[1].variants.input, [8]);
  assert.deepEqual(screens[1].groups.menu, [1]);
  assert.deepEqual(screens[1].linkGroups, { internal: [1] });
});
test('하위 Button 후보만 승인하면 상위 구성과 이동 링크 CSS는 제외하고 실행형 앵커는 포함한다', () => {
  const behavior = observed();
  const input = compileScreen({
    ...capture,
    captures: [{ run: behavior.run, source: behavior.source }],
    groups: [{ ...capture.groups[0], partBehavior: [null, behavior, behavior, null] }],
  });
  const review = createReview(input);
  assert.equal(review.rows.length, 1);
  const child = review.candidates.findIndex((c) => c.controlRole === 'button');
  const row = review.promote(child);
  assert.equal(review.promote(child), row);
  assert.equal(review.rows.length, 2);
  assert.equal(review.plans[child].name, 'Button');
  assert.throws(() => review.decide([0, row], 'approved'), /필수 상태/);
  assert.ok(review.rows.every((r) => r.status === 'pending'));
  review.decide(0, 'rejected');
  review.decide(row, 'approved');
  assert.match(review.approvedCSS(), /ui-link-2/);
  assert.match(review.approvedCSS(), /ui-button-1/);
  assert.doesNotMatch(review.approvedCSS(), /ui-link-1|ui-text-|ui-composition-/);
  const resumed = createReview(input);
  resumed.restore(JSON.stringify(review.snapshot()));
  assert.equal(resumed.approvedCSS(), review.approvedCSS());
  assert.equal(resumed.snapshot().decisions[row].members[0].child?.parent, 0);
  assert.deepEqual(
    resumed.candidates.filter((c) => c.child).map((c) => c.controlRole),
    ['button'],
  );
});
test('프로젝트가 다른 기록은 합치거나 승인 기록을 교환할 수 없다', () => {
  const first = { ...capture, project: 'A' },
    second = { ...capture, project: 'B' };
  assert.throws(
    () =>
      combineScreens([
        { name: 'A', snapshot: first },
        { name: 'B', snapshot: second },
      ]),
    /프로젝트/,
  );
  const review = createReview(compileScreen(first));
  assert.throws(
    () => createReview(compileScreen(second)).restore(JSON.stringify(review.snapshot())),
    /다른 화면/,
  );
});
test('마크업과 스타일이 같아도 실행형과 실제 이동은 분리한다', () => {
  function menu(name: string) {
    const snapshot = structuredClone(capture);
    const behavior = observed('menu', name);
    snapshot.captures = [{ run: behavior.run, source: name }];
    snapshot.groups[0].behavior = behavior;
    return { name, snapshot };
  }
  const first = menu('A'), second = menu('B');
  second.snapshot.groups[0].links![1].action = 'external';
  const compiled = compileScreen(combineScreens([first, second]));
  assert.deepEqual(
    compiled.candidates.map((c) => c.screenIds),
    [[0], [1]],
  );
});
