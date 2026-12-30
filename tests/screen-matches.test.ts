import test from 'node:test';
import assert from 'node:assert/strict';
import type { Snapshot } from '../src/screen/observe-screen.ts';
import type { ExtractionEvidence } from '../src/screen/screen-evidence.ts';
import { observed } from './fixtures/screen-evidence.ts';
import { combineScreens, compileScreen } from '../src/screen/screen-system.ts';
import { createReview } from '../src/screen/screen-review.ts';

function capture(name: string, behavior?: ExtractionEvidence, count = 1) {
  const snapshot: Snapshot = {
    schema: 'screen-styles/1', viewport: [900, 700],
    captures: behavior && [{ run: behavior.run, source: behavior.source }],
    variants: ['image', 'button'].map((role) => ({ role, style: { color: 'black' }, count })),
    groups: [{ kind: 'card', family: 1, parts: [0, 1], count, align: 'left', behavior }],
  };
  return { name, snapshot };
}

test('같은 동작이라도 세대가 다른 사용처는 대조만 하고 자동·수동으로 합치지 않는다', () => {
  const a = capture('목록', observed('card', 'list'));
  const b = capture('상세', observed('card', 'detail'));
  const task = '도서 담기';
  a.snapshot.groups[0].generation = { kind: 'legacy', task, revision: 'v1', source: 'List', reason: '교체 전' };
  b.snapshot.groups[0].generation = { kind: 'modern', task, revision: 'v2', source: 'Detail', reason: '교체 후' };
  const input = compileScreen(combineScreens([a, b]));
  assert.deepEqual(input.generations.tasks[task].legacy.groups, [0]);
  assert.deepEqual(input.generations.tasks[task].modern.groups, [1]);
  const review = createReview(input);
  assert.deepEqual(review.rows.map(r => review.candidates[r.sources[0]].generation), ['legacy', 'modern']);
  assert.throws(() => review.merge([0, 1], task), /동일 후보/);
  b.snapshot.groups[0].generation.revision = '';
  assert.throws(() => compileScreen(b.snapshot), /세대/);
});

test('옛 부품과 새 부품이 섞인 조합과 세대가 확인되지 않은 조합을 구분한다', () => {
  const { snapshot } = capture('목록');
  const source = { task: '도서 담기', source: 'List', reason: '호출부 확인' };
  snapshot.variants[0].generation = { ...source, kind: 'legacy', revision: 'v1' };
  assert.deepEqual(compileScreen(snapshot).generations.byGeneration.unknown.groups, [0]);
  snapshot.variants[1].generation = { ...source, kind: 'modern', revision: 'v2' };
  const input = compileScreen(snapshot);
  assert.deepEqual(input.generations.byGeneration.mixed.groups, [0]);
  assert.equal(input.candidates[0].generation, 'mixed');
  assert.equal(input.generations.byGeneration.modern.variants.includes(1),true);
  assert.deepEqual(input.branches.candidates,[]);
});

test('같은 문구의 스타일 차이는 개편 증거가 아니다', () => {
  const { snapshot } = capture('목록');
  const sample = { width: 50, height: 30, runs: [
    { text: '구매', x: 0, y: 0, height: 20, weight: 400, size: 14, spacing: 0 },
  ] };
  snapshot.variants[1].sample = sample;
  snapshot.variants.push({ ...snapshot.variants[1], style: { color: 'red' } });
  const { generations } = compileScreen(snapshot);
  assert.deepEqual(generations.differences, [{ role: 'button', label: '구매', variants: [1, 2], changed: ['color'] }]);
  assert.deepEqual(generations.byGeneration.unknown.variants, [0, 1, 2]);
  assert.deepEqual(generations.tasks, {});
});
test('시각적으로 다른 동일 계약을 합쳐도 실측 스타일과 화면 출처를 각각 보존한다', () => {
  const a = capture('목록', observed('card', 'list'));
  const b = capture('상세', observed('card', 'detail'));
  b.snapshot.variants[1].style = { color: 'red', 'font-size': '18px' };
  const input = compileScreen(combineScreens([a, b]));
  assert.deepEqual(input.candidates.map((c) => [c.screenIds, c.count]), [[[0, 1], 2]]);
  assert.equal(input.plans[0].parent, undefined);
  const review = createReview(input);
  review.decide(0, 'approved');
  const restored = createReview(input);
  restored.restore(JSON.stringify(review.snapshot()));
  assert.deepEqual(restored.snapshot().decisions[0].members[0].screens, [
    { name: '목록', classes: ['ui-image-1', 'ui-button-1'], compositions: ['ui-composition-1'] },
    { name: '상세', classes: ['ui-image-2', 'ui-button-2'], compositions: ['ui-composition-2'] },
  ]);
  assert.match(restored.approvedCSS(), /var\(--ui-size-1\)/);
});

test('동일 외형의 역할·동작·결과·트리거·회차 충돌은 자동과 수동 및 불러오기 병합을 차단한다', () => {
  for (const change of [
    (e: ExtractionEvidence) => { e.contract.role = 'link'; },
    (e: ExtractionEvidence) => { e.contract.action = 'open product'; },
    (e: ExtractionEvidence) => { e.contract.result = 'select all items'; },
    (e: ExtractionEvidence) => { e.transitions[0].trigger = 'hover'; },
    (e: ExtractionEvidence) => { e.run = 'old-run'; },
  ]) {
    const incompatible = observed('card', 'detail');
    change(incompatible);
    const input = compileScreen(combineScreens([capture('A', observed('card', 'list')), capture('B', incompatible)]));
    assert.deepEqual(input.candidates.map((c) => c.screenIds), [[0], [1]]);
    const review = createReview(input);
    const saved = review.snapshot();
    assert.throws(() => review.merge([0, 1], 'unsafe'), /동일 후보/);
    assert.throws(() => review.restore(JSON.stringify({ ...saved, decisions: [
      { title: 'unsafe', status: 'approved', sources: [0, 1] },
    ] })), /동일 후보/);
    assert.deepEqual(review.snapshot(), saved);
  }
});

test('정적 캡처와 부분·실패 근거는 병합, 동작 API와 승인 CSS를 만들지 않는다', () => {
  const partial = observed('card', 'partial');
  partial.transitions[1].verification = 'unverified';
  const failed = observed('card', 'failed');
  failed.transitions[1].verification = 'failed';
  const input = compileScreen(combineScreens([capture('static'), capture('partial', partial), capture('failed', failed)]));
  const review = createReview(input);
  assert.deepEqual(review.rows.map((r) => r.disposition), ['hold', 'hold', 'hold']);
  assert.throws(() => review.decide([0, 1, 2], 'approved'), /필수 상태/);
  const forged = review.snapshot();
  forged.decisions[0].status = 'approved';
  forged.decisions[1].status = 'approved';
  forged.decisions[1].disposition = 'extract';
  review.restore(JSON.stringify(forged));
  assert.deepEqual(review.rows.map((r) => r.status), ['pending', 'pending', 'pending']);
  assert.equal(review.approvedCSS(), '');
  assert.ok(review.snapshot().decisions.every((r) => !Object.hasOwn(r.members[0].plan, 'contract')));
  assert.deepEqual(input.plans[0].options, {});
});

test('유지해야 할 속성이나 기준 단계가 다른 사용처는 같은 행동으로 합치지 않는다',()=>{
  const base=observed('card','목록');
  base.transitions[1].retention={from:'activate',property:'checked',result:'kept'};
  for (const property of [undefined,'pressed'] as const) {
    const other=observed('card','상세');
    if (property) other.transitions[1].retention={from:'activate',property,result:'kept'};
    const review=createReview(compileScreen(combineScreens([capture('목록',base),capture('상세',other)])));
    assert.equal(review.rows.length,2);
    assert.throws(()=>review.merge([0,1],'다른 조건'),/동일 후보/);
  }
  const wrong=structuredClone(base);
  wrong.transitions[1].retention!.from='restore';
  assert.throws(()=>compileScreen(capture('상세',wrong).snapshot),/동작 근거/);
});

test('확인된 계약이 같아도 같은 화면에 대응 경계가 두 개면 자동 병합하지 않는다', () => {
  const a = capture('A', observed('card', 'list'));
  a.snapshot.groups.push({ ...a.snapshot.groups[0], family: 2 });
  const b = capture('B', observed('card', 'detail'));
  for (const order of [[a, b], [b, a]]) {
    const { candidates } = compileScreen(combineScreens(order));
    assert.deepEqual(candidates.map((c) => c.screenIds?.length), [1, 1, 1]);
  }
});

test('중복 캡처, 다른 뷰포트, 다른 화면의 요소와 과거 회차 근거를 거부한다', () => {
  const a = capture('A', observed('card', 'list'));
  const b = capture('B', observed('card', 'detail'));
  assert.throws(() => combineScreens([a, { ...a, name: 'B' }]), /중복/);
  assert.throws(() => combineScreens([a, { ...b, name: 'A' }]), /이름/);
  const data = combineScreens([a, b]);
  data.groups[0].parts[1] = 2;
  assert.throws(() => compileScreen(data), /구성/);
  const stale = structuredClone(a.snapshot);
  stale.groups[0].behavior!.run = 'old-run';
  assert.throws(() => compileScreen(stale), /회차·출처/);
  b.snapshot.viewport = [390, 844];
  assert.throws(() => combineScreens([a, b]), /뷰포트/);
});

test('독립 사용처와 선정에 쓰지 않은 반례가 검증된 경우에만 Extract가 열린다', () => {
  const list = observed('card', 'list', 'browse');
  const detail = observed('card', 'detail', 'inspect');
  const other = observed('card', 'held-out', 'compare');
  for (const record of [list,detail,other]) for (const state of record.transitions) {
    state.before=`${record.source}/${state.before}`;
    state.after=`${record.source}/${state.after}`;
  }
  other.contract.result = 'select all items';
  const id = 'ui/card.tsx#Card', revision = 'v2';
  list.implementation = { id, revision, consumer:{file:'screens/catalog.tsx',owner:'List',lines:[18,34]} };
  detail.implementation = { id, revision, consumer:{file:'screens/catalog.tsx',owner:'Detail',lines:[62]} };
  list.extraction = { tried: 'Button + Card', gap: 'duplicate selection policy', improvement: 'one policy',
    counterexample: { source: other.source, flow: other.flow, expected: 'exclude', observation: other } };
  function reviewFor(a: ExtractionEvidence, b: ExtractionEvidence) {
    return createReview(compileScreen(combineScreens([capture('A', a, 100), capture('B', b)])));
  }
  const review = reviewFor(list, detail);
  assert.equal(review.rows[0].disposition, 'extract');
  assert.equal(review.plans[0].recommended,undefined);
  const measured = [capture('목록',list),capture('상세',detail)];
  for (const {snapshot} of measured) snapshot.groups[0].regions=[
    {start:0,end:1,direction:'row'},{start:1,end:2,direction:'row'},
  ];
  const shared = createReview(compileScreen(combineScreens(measured)));
  assert.equal(shared.snapshot().decisions[0].members[0].strategy,'composite');
  shared.setDisposition(0,'local');
  const [local] = shared.snapshot().decisions[0].members;
  assert.equal(local.strategy,undefined);
  assert(!('recommended' in local.plan) && !('contract' in local.plan));
  const positive=structuredClone(list);
  positive.extraction!.counterexample.expected='match';
  positive.extraction!.counterexample.observation.contract={...list.contract};
  assert.equal(reviewFor(positive,detail).rows[0].disposition,'extract');
  review.decide(0, 'approved');
  review.setDisposition(0, 'local');
  assert.equal(review.rows[0].status, 'pending');
  for (const edit of [
    (a: ExtractionEvidence, b: ExtractionEvidence) => { b.transitions=structuredClone(a.transitions); },
    (a: ExtractionEvidence) => {
      const copied=a.extraction!.counterexample.observation.transitions[0];
      copied.before=a.transitions[0].after;
      copied.after=a.transitions[0].before;
    },
    (a: ExtractionEvidence, b: ExtractionEvidence) => { b.flow = a.flow; },
    (a: ExtractionEvidence, b: ExtractionEvidence) => { b.source = a.source; },
    (a: ExtractionEvidence) => { a.extraction!.counterexample.expected = 'match'; },
    (a: ExtractionEvidence) => { a.extraction!.counterexample.observation.transitions.pop(); },
    (a: ExtractionEvidence) => { a.extraction!.counterexample.observation.run = 'old-run'; },
    (a: ExtractionEvidence) => { a.extraction!.counterexample.observation.transitions[0].trigger='hover'; },
    (a: ExtractionEvidence) => {
      a.extraction!.counterexample.observation.transitions[1].retention={from:'activate',property:'checked',result:'changed'};
    },
    (a: ExtractionEvidence) => {
      const observed=a.extraction!.counterexample.observation;
      observed.contract={...a.contract};
      observed.transitions[0].trigger='Enter';
    },
    (a: ExtractionEvidence) => {
      const partial=a.extraction!.counterexample.observation;
      partial.required.pop();
      partial.transitions.pop();
    },
    (a: ExtractionEvidence, b: ExtractionEvidence) => { delete a.implementation; delete b.implementation; },
    (a: ExtractionEvidence, b: ExtractionEvidence) => { b.implementation!.consumer.owner = a.implementation!.consumer.owner; },
    (_: ExtractionEvidence, b: ExtractionEvidence) => { b.implementation!.id = 'copy/card.tsx#Card'; },
    (_: ExtractionEvidence, b: ExtractionEvidence) => { b.implementation!.revision = 'v1'; },
    (a: ExtractionEvidence) => {
      const short = a.extraction!.counterexample.observation;
      short.contract = { ...a.contract };
      short.required = short.required.slice(0,1);
      short.transitions = short.transitions.slice(0,1);
    },
    (a: ExtractionEvidence) => { delete a.extraction; },
  ]) {
    const a = structuredClone(list), b = structuredClone(detail);
    edit(a, b);
    const result = reviewFor(a, b);
    assert.equal(result.rows[0].disposition, 'local');
    assert.throws(() => result.setDisposition(0, 'extract'), /근거/);
  }
  const bad = structuredClone(list);
  bad.implementation!.consumer.lines = [0];
  assert.throws(()=>reviewFor(bad,detail),/호출부/);
  bad.implementation!.consumer.lines = [8];
  bad.implementation!.consumer.file = 'screens/../screens/catalog.tsx';
  assert.throws(()=>reviewFor(bad,detail),/호출부/);
  const changed = structuredClone(detail);
  changed.implementation!.revision = 'v3';
  const split = reviewFor(list,changed);
  assert.deepEqual(split.rows.map(r=>r.disposition),['local','local']);
  assert.throws(()=>split.merge([0,1],'같은 카드'),/동일 후보/);
  const withoutProof = structuredClone(list);
  delete withoutProof.implementation;
  const forged = reviewFor(withoutProof,structuredClone(detail));
  const stored = forged.snapshot();
  stored.decisions[0].disposition='extract';
  stored.decisions[0].status='approved';
  forged.restore(JSON.stringify(stored));
  assert.equal(forged.rows[0].status,'pending');
  assert.equal(forged.approvedCSS(),'');
  for (const kind of ['reuse', 'compose'] as const) {
    const existing = { kind, reference: 'design-system/action' };
    assert.equal(reviewFor({ ...list, existing }, { ...detail, existing }).rows[0].disposition, kind);
  }
});
