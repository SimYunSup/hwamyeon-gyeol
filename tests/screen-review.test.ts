import test from 'node:test';
import assert from 'node:assert/strict';
import { candidatesFor, createReview } from '../src/screen/screen-review.ts';
import { buildPlans } from '../src/screen/screen-structure.ts';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import { guardrail } from '../src/screen/screen-evidence.ts';
import { observed } from './fixtures/screen-evidence.ts';
const snapshot: Snapshot = {
  schema: 'screen-styles/1',
  viewport: [800, 600],
  variants: ['image', 'button', 'text', 'button', 'input', 'link'].map((role) => ({
    role,
    count: 2,
    style: { color: 'red' },
  })),
  groups: [
    { family: 1, kind: 'card', parts: [0, 1], count: 1, align: 'left' },
    { family: 1, kind: 'card', parts: [0, 2, 3], count: 1, align: 'left' },
    { family: 2, kind: 'form', parts: [4, 1], count: 1, align: 'left' },
  ],
};
const candidates = candidatesFor(snapshot, new Map([['link', '링크']]));
// These unit tests exercise review storage and CSS with compatible synthetic decisions.
const compatible = candidates.map((c) => ({
  ...c, boundary: 'synthetic boundary', guardrail: guardrail([observed()]),
}));
const input = {
  fingerprint: 'a',
  scales: [],
  groups: snapshot.groups,
  candidates: compatible,
  plans: buildPlans(snapshot, compatible),
  classes: snapshot.variants.map((_, i) => `v${i}`),
  rules: [
    ...snapshot.variants.map((_, i) => `.v${i}{color:var(--ui-color-${i})}`),
    ...snapshot.groups.map((_, i) => `.group${i}{display:grid}`),
  ],
  tokens: snapshot.variants.map((_, i) => ({ name: `--ui-color-${i}`, value: 'red', count: 1 })),
};

test('반복 횟수가 높은 레이아웃과 단독 문구는 검토에서 제외하고 구성과 조작부를 유지한다', () => {
  const wrappers = ['table', 'cell', 'group', 'navigation', 'text', 'heading', 'image'].map((role) => ({
    role,
    count: 500,
    style: { color: 'red' },
  }));
  const data = { ...snapshot, variants: [...snapshot.variants, ...wrappers] };
  const result = candidatesFor(data, new Map([['link', '링크']]));
  assert.deepEqual(result, candidates);
  assert.deepEqual(candidatesFor({ ...snapshot, groups: [], variants: wrappers }, new Map()), []);
});
test('링크 내부 텍스트와 탐색 래퍼를 별도 후보로 중복 제안하지 않는다', () => {
  const data: Snapshot = {
    ...snapshot,
    variants: ['link', 'text', 'navigation', 'link'].map((role) => ({
      role,
      count: 2,
      style: { color: 'black' },
    })),
    groups: [{ family: 1, kind: 'navigation', parts: [3, 3], count: 1, align: 'left' }],
  };
  const result = candidatesFor(data, new Map([['link', '링크']]));
  assert.deepEqual(result.map(c => c.variants), [[0], [3]]);
  assert.ok(result.every(c => !c.groups.length));
});
test('이전 관찰의 독립 버튼 행은 개별 후보로 돌리고 같은 선택값을 바꾸는 그룹은 구분한다', () => {
  const group = { kind: 'toolbar', family: 1, parts: [1,3], count: 2, align: 'left' };
  const data: Snapshot = { ...snapshot, groups: [group] };
  const labels = new Map([['button','버튼'],['link','링크'],['input','입력']]);
  const independent = candidatesFor(data, labels);
  assert.deepEqual(independent.map(c => c.variants), [[1],[3],[4],[5]]);
  assert.ok(independent.every(c => !c.groups.length));
  data.groups[0].interaction = 'selection';
  const selected = candidatesFor(data, labels);
  assert.deepEqual(selected[0].groups, [0]);
  assert.deepEqual(selected[0].variants, [1,3]);
  assert.deepEqual(selected[0].guardrail?.allowed, ['hold']);
});
test('배지와 버튼 모양이 달라도 형제 카드는 하나, 다른 폼과 남은 링크는 별개', () => {
  assert.deepEqual(
    candidates.map((c) => c.groups),
    [[0, 1], [2], []],
  );
  assert.deepEqual(candidates[0].variants, [0, 1, 2, 3]);
  assert.deepEqual(candidates[2].variants, [5]);
});
test('이미지와 링크 교대 목록을 상품 카드로 잘못 묶지 않는다', () => {
  const data: Snapshot = {
    ...snapshot,
    groups: [
      { family: 1, kind: 'card', parts: [0, 5, 0, 5, 0, 5, 0, 5], count: 1, align: 'left' },
      ...snapshot.groups.slice(0, 1).map((g) => ({ ...g, family: 2 })),
    ],
  };
  const mixed = candidatesFor(data, new Map());
  assert.deepEqual(mixed.flatMap(c => c.groups), [1]);
  assert.ok(mixed.some(c => !c.groups.length && c.variants.includes(5)));
});
test('거절된 폼의 전용 규칙은 제외하고 승인 카드와 공유하는 버튼만 유지', () => {
  const review = createReview(input);
  review.decide(0, 'approved');
  review.decide(1, 'rejected');
  const css = review.approvedCSS();
  assert.match(css, /\.v1\{/);
  assert.match(css, /\.group1\{/);
  assert.doesNotMatch(css, /\.group2|\.v4|--ui-color-4|\.v5/);
  review.merge([0, 1], '목록');
  assert.equal(review.approvedCSS(), '');
  assert.equal(review.rows[0].status, 'pending');
  review.decide(0, 'approved');
  assert.match(review.approvedCSS(), /\.group2/);
  assert.equal(review.approvedCSS().match(/\.v1\{/g)?.length, 1);
  review.undo();
  review.undo();
  assert.equal(review.approvedCSS(), css);
  assert.equal(review.rows[1].status, 'rejected');
});
test('집합과 단일 요소 병합 후에도 출처가 나뉘고, 재시작 후 해제하면 원래 순서로 돌아간다', () => {
  const review = createReview(input);
  review.merge([2, 0], '합친 항목');
  review.decide(0, 'approved');
  const snapshot = review.snapshot();
  assert.deepEqual(
    snapshot.decisions[0].members.map((m) => m.classes),
    [['v0', 'v1', 'v2', 'v3'], ['v5']],
  );
  const restored = createReview(input);
  restored.restore(JSON.stringify(snapshot), true);
  restored.split(0);
  assert.deepEqual(restored.rows, createReview(input).rows);
  assert.equal(restored.approvedCSS(), '');
  restored.undo();
  assert.deepEqual(restored.snapshot(), snapshot);
});
test('병합 전후에 선택한 구성 방식은 원본별로 저장되고 복원·분리·실행 취소해도 유지된다', () => {
  const review = createReview(input);
  const first = 'layered';
  review.choose(0, 0, first);
  review.choose(2, 2, 'primitive');
  review.merge([0, 2], '목록');
  review.merge([0, 1], '전체');
  review.decide(0, 'approved');
  const before = review.snapshot();
  const choice = 'managed';
  review.choose(0, 1, choice);
  assert.equal(review.approvedCSS(), '');
  assert.equal(review.rows[0].status, 'pending');
  review.undo();
  assert.deepEqual(review.snapshot(), before);
  review.choose(0, 1, choice);
  review.decide(0, 'approved');
  const saved = review.snapshot();
  const { members } = saved.decisions[0];
  assert.deepEqual(
    members.map((m) => [m.source, m.strategy]),
    [
      [0, first],
      [2, 'primitive'],
      [1, choice],
    ],
  );
  const layered = members[0].plan;
  const primitive = members[2].plan;
  assert.ok('contract' in layered && layered.contract);
  assert.ok('contract' in primitive && primitive.contract);
  assert.deepEqual(layered.contract, input.plans[0].options.layered);
  assert.match(layered.contract.usage, /slotProps=/);
  assert.match(primitive.contract.usage, /onAction=\{handleAction\}/);
  const { options, ...design } = input.plans[1];
  assert.deepEqual(members[2].plan, { ...design, contract: options[choice] });

  const restored = createReview(input);
  restored.restore(JSON.stringify(saved), true);
  restored.choose(0, 1, choice);
  assert.equal(restored.canUndo, false);
  assert.equal(restored.rows[0].status, 'approved');
  restored.split(0);
  assert.deepEqual(
    restored.rows.map((r) => r.strategies),
    [[first], [choice], ['primitive']],
  );
  restored.undo();
  assert.deepEqual(restored.snapshot(), saved);
});
test('구성 방식을 고르지 않은 검토 기록은 승인 상태를 유지하고 API를 임의로 붙이지 않는다', () => {
  const review = createReview(input);
  review.merge([0, 2], '목록');
  review.decide(0, 'approved');
  const saved = review.snapshot();
  const decisions = saved.decisions.map(({ title, status, sources }) => ({ title, status, sources }));
  assert.ok(saved.decisions.every(row=>row.members.every(m=>!m.strategy && !('contract' in m.plan))));
  const restored = createReview(input);
  restored.restore(JSON.stringify({ ...saved, decisions }));
  assert.deepEqual(restored.snapshot(), saved);
});
test('이전 자동 추천은 직접 선택으로 둔갑하지 않고 승인 기록과 명시한 다른 선택은 유지한다',()=>{
  const review=createReview(input);
  review.decide(0,'approved');
  const stored=review.snapshot();
  const choices=['hybrid','managed','primitive'];
  const decisions=stored.decisions.map((row,i)=>({...row,strategies:[choices[i]],
    members:[{...row.members[0],plan:{...row.members[0].plan,recommended:i===1?'composite':choices[i]}}]}));
  review.restore(JSON.stringify({...stored,decisions}));
  assert.deepEqual(review.rows.map(row=>row.strategies),[[null],['managed'],[null]]);
  assert.equal(review.rows[0].status,'approved');
});

test('다른 행의 원본이나 지원하지 않는 구성 방식은 선택하거나 불러올 수 없다', () => {
  const review = createReview(input);
  review.merge([0, 2], '목록');
  review.decide(0, 'approved');
  const state = review.snapshot();
  assert.throws(() => review.choose(0, 1, 'slot'));
  assert.throws(() => review.choose(0, 2, 'composite'));
  assert.throws(() => review.choose(0, 2, 'managed'));
  assert.throws(() => review.choose(0, 0, 'primitive'));
  const [merged, other] = state.decisions;
  for (const strategies of [
    null,
    'ab',
    ['slot'],
    ['slot', 'slot'],
    ['managed', 'layered'],
    ['toString', 'primitive'],
    [['slot'], 'primitive'],
  ]) {
    const decisions = [{ ...merged, strategies }, other];
    assert.throws(() => review.restore(JSON.stringify({ ...state, decisions })));
  }
  assert.deepEqual(review.snapshot(), state);
});
const story = {
  rule: '목록 항목은 제목으로 이동한다.',
  reason: '카드 안의 버튼과 이동 동작이 겹치지 않게 한다.',
  record: {
    trigger: '카드 선택 시 상세 페이지로 이동했다.',
    alternatives: '카드 전체 링크, 제목 링크',
    evidence: '내부 버튼으로도 포커스가 이동한다.',
    cost: '이동 영역이 좁아진다.',
    outcome: '선택과 이동을 분리했다.',
    revisit: '항목 내 버튼을 없앨 때',
    owner: '목록 팀',
    reviewDate: '2028-02-29',
  },
};
test('결정 기록은 승인과 독립적이며 편집·삭제·이전 JSON 복원은 각각 되돌릴 수 있다', () => {
  const review = createReview(input);
  const legacy = JSON.stringify(review.snapshot());
  const brief = { rule: story.rule, reason: story.reason };
  review.setStory(0, { ...brief, rule: ` ${brief.rule} ` });
  assert.equal(review.rows[0].status, 'pending');
  assert.equal(review.approvedCSS(), '');
  assert.deepEqual(review.snapshot().decisions[0].story, brief);
  review.decide(0, 'approved');
  const css = review.approvedCSS();
  review.setStory(0, story);
  assert.equal(review.approvedCSS(), css);
  const full = JSON.stringify(review.snapshot());
  review.undo();
  assert.deepEqual(review.rows[0].story, brief);
  assert.equal(review.rows[0].status, 'approved');
  const resumed = createReview(input);
  resumed.restore(full, true);
  resumed.setStory(0, story);
  assert.equal(resumed.canUndo, false);
  assert.deepEqual(resumed.rows[0].story, story);
  resumed.setStory(0, undefined);
  assert.equal(resumed.rows[0].story, undefined);
  resumed.undo();
  resumed.restore(legacy);
  assert.equal(resumed.rows[0].story, undefined);
  resumed.undo();
  assert.deepEqual(resumed.rows[0].story, story);
  assert.equal(resumed.approvedCSS(), css);
});
test('불완전한 결정 기록이나 존재하지 않는 검토일을 거부하고 기존 검토를 보존한다', () => {
  const review = createReview(input);
  review.setStory(1, story);
  const saved = review.snapshot();
  for (const invalid of [
    null,
    { reason: '근거' },
    { rule: '규칙', reason: '  ' },
    { ...story, record: null },
    { ...story, record: { owner: '팀' } },
    { ...story, record: { ...story.record, cost: ' ' } },
    { ...story, record: { ...story.record, owner: 1 } },
    { ...story, record: { ...story.record, reviewDate: '2027-02-29' } },
  ]) {
    const decisions = saved.decisions.map((row, i) => i === 1 ? { ...row, story: invalid } : row);
    assert.throws(() => review.restore(JSON.stringify({ ...saved, decisions }), true));
  }
  assert.throws(() => review.setStory(0, { ...story, reason: ' ' }));
  assert.deepEqual(review.snapshot(), saved);
  review.undo();
  assert.equal(review.rows[1].story, undefined);
});
test('병합·분리는 결정 기록 삭제에 동의해야 하며 기록을 다른 구성에 넘기지 않는다', () => {
  const review = createReview(input);
  review.setStory(2, story);
  assert.throws(() => review.merge([0, 2], '병합'), /결정 기록/);
  assert.deepEqual(review.rows[2].story, story);
  review.merge([0, 2], '병합', true);
  assert.equal(review.rows[0].story, undefined);
  review.undo();
  assert.deepEqual(review.rows[2].story, story);
  review.merge([0, 2], '병합', true);
  review.setStory(0, { rule: '하나로 관리한다.', reason: '동일한 동작이 확인됐다.' });
  const merged = review.snapshot();
  review.restore(JSON.stringify(merged), true);
  assert.throws(() => review.split(0), /결정 기록/);
  review.split(0, true);
  assert.ok(review.rows.every((row) => !row.story));
  review.undo();
  assert.deepEqual(review.snapshot(), merged);
});
test('검토 기록 복원은 동일한 입력에만 허용하고 중복·누락은 기존 결정을 훼손하지 않는다', () => {
  const review = createReview(input);
  review.merge([0, 2], '상품');
  review.decide(0, 'approved');
  const state = review.snapshot();
  const restored = createReview(input);
  restored.restore(JSON.stringify(state));
  assert.deepEqual(restored.snapshot(), state);
  for (const data of [
    { ...state, fingerprint: 'b' },
    { ...state, decisions: state.decisions.slice(1) },
    { ...state, decisions: [...state.decisions, ...state.decisions] },
  ]) {
    assert.throws(() => restored.restore(JSON.stringify(data)));
    assert.deepEqual(restored.snapshot(), state);
  }
});
