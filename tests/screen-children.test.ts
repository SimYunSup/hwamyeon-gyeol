import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compileScreen, combineScreens } from '../src/screen/screen-system.ts';
import { createReview } from '../src/screen/screen-review.ts';
import type { Snapshot, LinkEvidence } from '../src/screen/observe-screen.ts';
import { observed } from './fixtures/screen-evidence.ts';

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
    ['link', 'button'],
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
  const second = structuredClone(capture);
  second.groups[0].links![1].action = 'external';
  const compiled = compileScreen(
    combineScreens([
      { name: 'A', snapshot: capture },
      { name: 'B', snapshot: second },
    ]),
  );
  assert.deepEqual(
    compiled.candidates.map((c) => c.screenIds),
    [[0], [1]],
  );
});
