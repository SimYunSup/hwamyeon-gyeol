import test from 'node:test';
import assert from 'node:assert/strict';
import type { Snapshot } from './observe-screen.ts';
import { combineScreens, compileScreen } from './screen-system.ts';
import { createReview } from './screen-review.ts';

function capture(name: string, family: number, parts = [0, 1], count = 1) {
  const snapshot: Snapshot = {
    schema: 'screen-styles/1',
    viewport: [900, 700],
    variants: ['input', 'button'].map((role) => ({
      role,
      style: { color: 'black' },
      count: count * parts.length,
    })),
    groups: [{ kind: 'form', family, parts, count, align: 'left' }],
  };
  return { name, snapshot };
}

test('화면별 번호와 반복 횟수는 독립적이고 공통 구성의 원본은 승인·복원 후에도 추적된다', () => {
  const a = capture('목록', 1, [0, 1], 12),
    b = capture('상세', 8, [0, 1, 1]);
  for (const record of [a, b]) {
    record.snapshot.groups[0].kind = 'navigation';
    record.snapshot.variants[0].role = 'heading';
    record.snapshot.variants[1].role = 'link';
  }
  const all = combineScreens([a, b]);
  assert.deepEqual(
    all.groups.map((g) => g.parts),
    [
      [0, 1],
      [2, 3, 3],
    ],
  );
  const compiled = compileScreen(all);
  assert.deepEqual(
    compiled.candidates.map((c) => [c.screenIds, c.count]),
    [[[0, 1], 13]],
  );
  const review = createReview(compiled);
  review.decide(0, 'approved');
  const saved = review.snapshot();
  const restored = createReview(compiled);
  restored.restore(JSON.stringify(saved));
  assert.deepEqual(restored.snapshot().decisions[0].members[0].screens, [
    { name: '목록', classes: ['ui-heading-1', 'ui-link-1'], compositions: ['ui-composition-1'] },
    { name: '상세', classes: ['ui-heading-2', 'ui-link-2'], compositions: ['ui-composition-2'] },
  ]);
  assert.match(restored.approvedCSS(), /\.ui-composition-2/);
});

test('화면별로 하나씩 있는 카드를 한 화면의 반복 목록으로 제안하지 않는다', () => {
  const a = capture('A', 1),
    b = capture('B', 2);
  for (const example of [a, b]) {
    example.snapshot.groups[0].kind = 'card';
    example.snapshot.variants[0].role = 'image';
  }
  const result = compileScreen(combineScreens([a, b]));
  assert.deepEqual(result.candidates[0].screenIds, [0, 1]);
  assert.equal(result.plans[0].parent, undefined);
});
test('입력과 버튼이 같은 스타일이어도 버튼 하나가 추가된 폼은 자동으로 합치지 않는다', () => {
  const a = capture('A', 1),
    b = capture('B', 1, [0, 1, 1]);
  assert.equal(compileScreen(combineScreens([a, b])).candidates.length, 2);
});
test('같은 로컬 번호라도 배치, 스타일, 역할 순서가 다른 후보는 합치지 않는다', () => {
  const a = capture('A', 1);
  const b = capture('B', 1, [1, 0]);
  const c = capture('C', 1);
  c.snapshot.groups[0].align = 'right';
  const d = capture('D', 1);
  d.snapshot.variants[1].style.color = 'red';
  const result = compileScreen(combineScreens([a, b, c, d]));
  assert.deepEqual(
    result.candidates.map((c) => c.screenIds),
    [[0], [1], [2], [3]],
  );
});

test('같은 화면 안에 대응 구조가 두 개면 어느 쪽도 선택하지 않는다', () => {
  const a = capture('A', 1);
  a.snapshot.groups.push({ ...a.snapshot.groups[0], family: 2 });
  const b = capture('B', 3);
  for (const order of [
    [a, b],
    [b, a],
  ]) {
    const { candidates } = compileScreen(combineScreens(order));
    assert.deepEqual(
      candidates.map((c) => c.screenIds?.length),
      [1, 1, 1],
    );
  }
});

test('중복 캡처, 같은 이름, 다른 뷰포트 또는 다른 화면의 요소를 빌린 기록은 거부한다', () => {
  const a = capture('A', 1),
    b = capture('B', 2);
  assert.throws(() => combineScreens([a, { ...a, name: 'B' }]), /중복/);
  assert.throws(() => combineScreens([a, { ...b, name: 'A' }]), /이름/);
  const data = combineScreens([a, b]);
  data.groups[0].parts[1] = 2;
  assert.throws(() => compileScreen(data), /구성/);
  b.snapshot.viewport = [390, 844];
  assert.throws(() => combineScreens([a, b]), /뷰포트/);
});
