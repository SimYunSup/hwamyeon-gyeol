import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { observeScreen, type Snapshot } from '../src/screen/observe-screen.ts';
import { compileScreen } from '../src/screen/screen-system.ts';
import { radiusReports } from '../src/screen/screen-radii.ts';
import { currentSystem } from '../src/screen/screen-baseline.ts';
import { componentInventory } from '../src/screen/screen-inventory.ts';
import { reviewRadii } from '../src/review/review-theme.ts';

type Item = Snapshot['variants'][number];
function sample(screen: number, radius: string, count = 1, kind?: 'modern' | 'legacy'): Item {
  return {
    screen,
    role: 'button',
    style: { 'border-radius': radius },
    count,
    box: [0, 0, 120, 40],
    generation: kind && {
      kind,
      task: '일정 저장',
      source: 'src/dialog.ts',
      revision: kind === 'legacy' ? 'v1' : 'v2',
      reason: '공개 버전 확인',
    },
  };
}
function inspect(variants: Item[], sources = ['home', 'list', 'detail']) {
  const snapshot: Snapshot = {
    schema: 'screen-styles/1',
    viewport: [1365, 900],
    variants,
    groups: [],
    screens: ['홈', '목록', '상세'],
    captures: sources.map((source) => ({ run: 'one', source })),
  };
  const { scales } = compileScreen(snapshot);
  const reports = radiusReports(snapshot, scales);
  const current = currentSystem(snapshot, reports, new Map([['button', '버튼']]));
  const theme = reviewRadii(
    { color: 'sky-07', ink: 'sky-09', soft: 'sky-01', radiusEvidence: reports },
    scales,
  );
  return { reports, current, theme };
}

test('브라우저가 지수로 표기하는 큰 원형 끝 반지름도 안전한 길이 토큰으로 분류한다', async t=>{
  const browser=await chromium.launch();t.after(()=>browser.close());
  const p=await browser.newPage({offline:true});
  await p.setContent('<button style="width:132px;height:48px;border-radius:calc(infinity * 1px)">열기</button>');
  const data=await p.evaluate<Snapshot>(`(${observeScreen})(false,true)`);
  const result=radiusReports(data,compileScreen(data).scales);
  assert.equal(result.find(r=>r.component==='button')?.choices[0].shape,'pill');
  const button=data.variants.find(v=>v.role==='button')!;
  button.style['border-radius']='1px; color: red';
  assert.throws(()=>compileScreen(data),/지원하지 않는 스타일 값/);
});

test('같은 부품의 모던 출처 두 곳이 단일 화면의 대량 반복보다 우선한다', () => {
  const { reports, theme, current } = inspect([
    sample(0, '8px', 1, 'modern'),
    sample(1, '8px', 1, 'modern'),
    sample(2, '4px', 200, 'modern'),
    sample(0, '4px', 400, 'legacy'),
    { ...sample(1, '4px'), role: 'select' },
  ]);
  assert.equal(reports[0].status, 'supported');
  assert.deepEqual(reports[0].choices[0].ratio, [0.2, 0.2]);
  assert.equal(reports[1].status, 'hold');
  assert.equal(theme[0].display, '8px');
  assert.deepEqual(
    current.repeated.map((m) => m.screens),
    [['홈', '목록']],
  );
});

test('같은 출처 재촬영·세대 미확인·동률·단일 출처는 확정하지 않는다', () => {
  const a = sample(0, '6px', 1, 'modern'),
    b = sample(1, '6px', 1, 'modern');
  const duplicate = inspect([a, b], ['list', 'list', 'item']);
  assert.equal(duplicate.reports[0].status, 'proposal');
  assert.equal(duplicate.current.repeated.length, 0);
  assert.equal(inspect([sample(0, '6px'), sample(1, '6px')]).theme[0].status, '제안');
  assert.equal(inspect([a, sample(1, '8px', 50, 'modern')]).reports[0].status, 'hold');
  assert.equal(inspect([sample(0, '8px', 200)]).theme.length, 0);
  assert.equal(inspect([a, sample(2, '6px', 1, 'legacy')]).current.repeated.length, 0);
});

test('20/40과 999px는 같은 pill이며 원·타원·부분 모서리는 별도로 남는다', () => {
  const { reports, theme } = inspect([
    sample(0, '20px'),
    {
      ...sample(1, '999px', 6),
      radiusSizes: [
        [120, 40, 1],
        [40, 40, 5],
      ],
    },
    sample(2, '50%'),
    sample(2, '8px 0px 0px 8px'),
  ]);
  const r = reports[0];
  assert.equal(r.recommended, 'pill');
  assert.equal(theme[0].css, 'var(--ds-pill)');
  assert.deepEqual(r.choices[0].values, ['20px', '999px']);
  assert.deepEqual(r.choices[0].ratio, [0.5, 0.5]);
  assert.deepEqual(
    r.choices
      .slice(1)
      .map((c) => c.shape)
      .sort(),
    ['circle', 'ellipse', 'partial'],
  );
  assert.throws(() => inspect([{ ...sample(0, '10px'), radiusSizes: [[40, 0, 1]] }]), /모서리/);
});

test('검색 조합은 관찰만 하고 내부 선택·입력·버튼을 유지하며 서로 다른 실측 크기를 보존한다', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage();
  await p.setContent(
    `<style>button {height:40px;width:120px;border-radius:999px}button:last-child{width:40px}</style><form role="search"><select><option>전체</option></select><input type="search"><button>검색</button><button>×</button></form><form><input placeholder="제목 검색"><button>찾기</button></form>`,
  );
  const snap = await p.evaluate(observeScreen, false);
  const compiled = compileScreen(snap);
  assert.equal(snap.groups.filter((g) => g.kind === 'search').length, 2);
  const families = componentInventory(snap);
  assert(!families.some(row => row.kind === 'search'));
  for (const kind of ['button', 'input', 'select']) assert(families.some(row => row.kind === kind));
  assert.ok(compiled.candidates.every((c) => c.groups.length === 0));
  assert.deepEqual(
    [...new Set(compiled.candidates.flatMap((c) => c.variants.map((i) => snap.variants[i].role)))].sort(),
    ['button', 'input', 'select'],
  );
  assert.deepEqual(
    radiusReports(snap, compiled.scales)
      .find((r) => r.component === 'button')
      ?.choices.map((c) => c.shape)
      .sort(),
    ['circle', 'pill'],
  );
});
