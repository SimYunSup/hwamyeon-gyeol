import test from 'node:test';
import assert from 'node:assert/strict';
import type { LinkEvidence, Snapshot } from '../src/screen/observe-screen.ts';
import { buildPlans } from '../src/screen/screen-structure.ts';
import { compileScreen as compile } from '../src/screen/screen-system.ts';
import { observed } from './fixtures/screen-evidence.ts';
import { guardrail } from '../src/screen/screen-evidence.ts';

function compileScreen(snapshot: Snapshot) {
  const { run, source } = observed();
  return compile({
    ...snapshot,
    captures: [{ run, source }],
    groups: snapshot.groups.map((g) => ({ ...g, behavior: observed(g.kind) })),
    variants: snapshot.variants.map((v) => ({ ...v, behavior: observed(v.role) })),
  });
}

const variants = ['checkbox', 'image', 'heading', 'text', 'link', 'link', 'notice', 'button'].map(
  (role, i) => ({ role, count: 8, style: { 'font-size': `${12 + i}px` } }),
);
function row(chunks: number[][], count: number) {
  let end = 0;
  return {
    family: 1,
    kind: 'card',
    align: 'left',
    parts: chunks.flat(),
    count,
    regions: chunks.map((chunk) => ({ start: end, end: (end += chunk.length), direction: 'row' as const })),
  };
}
const fixed = row([[0], [1], [2, 3], [4, 4]], 5);
const capture: Snapshot = {
  schema: 'screen-styles/1',
  viewport: [1080, 800],
  variants,
  groups: [fixed, row([[0], [1], [2, 3, 6], [5]], 3)],
};

test('링크와 아이콘의 반복은 항목별 props가 아니라 하나의 컬렉션으로 전달한다', () => {
  const plan = compileScreen({
    ...capture,
    groups: [{ parts: [1, 4, 1, 5, 1, 4], kind: 'menu', family: 1, align: 'left', count: 1 }],
  }).plans[0];
  assert.deepEqual(
    plan.regions.map((r) => r.key),
    ['items'],
  );
  assert.match(plan.options.composite!.api, /items: ReadonlyArray/);
});

function evidence(part: number, action: LinkEvidence['action']): LinkEvidence {
  return {
    part,
    action,
    newWindow: false,
    current: false,
    selected: false,
    disabled: false,
    marker: false,
    icon: false,
    samePath: false,
  };
}

test('한 스타일을 공유해도 이동과 스크립트 실행을 구별하고 비활성 링크는 이동을 막는다', () => {
  const plan = compileScreen({
    ...capture,
    groups: [
      {
        kind: 'menu',
        family: 1,
        align: 'left',
        count: 1,
        parts: [4, 4, 4],
        links: [
          { ...evidence(0, 'external'), newWindow: true, current: true },
          { ...evidence(1, 'command'), expanded: false },
          { ...evidence(2, 'download'), disabled: true },
        ],
      },
    ],
  }).plans[0];
  assert.equal(plan.recommended, undefined);
  for (const mode of ['composite', 'managed', 'layered'] as const) {
    const { api, composition } = plan.options[mode]!;
    assert.match(api, /kind: 'link'; href: string/);
    assert.match(api, /kind: 'action'/);
    assert.doesNotMatch(api, /href\?: string/);
    assert.match(composition, /item.kind === 'action' \? <button type="button" disabled=\{item.disabled\}/);
    assert.match(composition, /aria-expanded=\{item.expanded\}/);
    assert.match(composition, /href=\{item.disabled \? undefined : item.href\}/);
    assert.match(composition, /aria-disabled=\{item.disabled\}/);
    assert.match(composition, /aria-current=\{item.current \? 'page'/);
    assert.match(composition, /item.newWindow \? '_blank'/);
    assert.match(composition, /noopener noreferrer/);
    assert.match(composition, /download=\{item.disabled \? undefined : item.download\}/);
    if (mode === 'composite') {
      assert.match(api, /onPress: \(\) => void/);
      assert.match(composition, /onClick=\{item.onPress\}/);
    } else {
      assert.match(api, /onAction: \(id: string\) => void/);
      assert.doesNotMatch(api, /onPress/);
      assert.match(composition, /onClick=\{item.disabled \? undefined : /);
    }
  }
});

test('실행 전용 목록은 주소 없이 버튼으로 동작하고 이동 목록은 명령 핸들러가 필요 없다', () => {
  const menu = { kind: 'menu', family: 1, align: 'left', count: 1, parts: [4, 4] };
  const command = { ...menu, links: [evidence(0, 'command'), evidence(1, 'command')] };
  const navigation = {
    ...menu,
    links: [evidence(0, 'anchor'), { ...evidence(1, 'internal'), marker: true }],
  };
  const [actions] = compileScreen({ ...capture, groups: [command] }).plans;
  for (const mode of ['composite', 'managed', 'layered'] as const) {
    const { api, composition } = actions.options[mode]!;
    assert.doesNotMatch(api, /href|newWindow/);
    assert.doesNotMatch(composition, /<a\b/);
    assert.match(composition, /<button type="button"/);
  }
  assert.match(actions.options.layered!.usage, /onAction=\{handleAction\}/);
  const [links] = compileScreen({ ...capture, groups: [navigation] }).plans;
  assert.doesNotMatch(links.options.managed!.composition, /<button|item.marker/);
  assert.doesNotMatch(links.options.managed!.usage, /onAction/);
  const [both] = compileScreen({
    ...capture,
    groups: [{ ...menu, links: [evidence(0, 'internal'), evidence(1, 'command')] }],
  }).plans;
  assert.equal(both.recommended, undefined);
  assert.match(both.options.managed!.api, /kind: 'action'/);
  assert.match(both.options.managed!.api, /kind: 'link'/);
});

test('같은 링크 스타일의 실행 근거는 카드의 해당 부분에만 적용한다', () => {
  const card = {
    ...row([[4], [2, 3], [4, 4]], 3),
    links: [evidence(0, 'internal'), evidence(3, 'command'), evidence(4, 'command')],
  };
  const [plan] = compileScreen({ ...capture, groups: [card] }).plans;
  const [links, , actions] = plan.regions;
  assert.match(links.dataType!, /href: string/);
  assert.doesNotMatch(links.dataType!, /onPress/);
  assert.match(actions.dataType!, /onPress/);
  assert.doesNotMatch(actions.dataType!, /href/);
  assert.match(plan.options.managed!.composition, /data.actions.map[^]*?<button type="button"/);
  assert.match(plan.options.managed!.usage, /onAction=\{handleAction\}/);
});

test('링크 스타일에서 꺼낸 실행 후보는 Button으로, 이동 후보는 Link로 계약한다', () => {
  const plans = buildPlans(
    capture,
    (['button', 'link'] as const).map((controlRole) => ({
      title: controlRole,
      controlRole,
      guardrail: guardrail([observed(controlRole)]),
      variants: [4],
      groups: [],
      count: 2,
    })),
  );
  const [button, link] = plans.map((plan) => plan.options.primitive!);
  assert.match(button.api, /type ButtonProps/);
  assert.match(button.api, /onPress: \(\) => void/);
  assert.doesNotMatch(button.api, /href/);
  assert.match(button.composition, /<button type="button"/);
  assert.match(link.api, /type LinkProps/);
  assert.match(link.api, /href: string/);
  assert.match(link.composition, /<a\s+href=/);
});

test('같은 화면의 반복은 추천 없이 직접 고른 방식에서만 본문을 슬롯으로 바꾼다', () => {
  const plan = compileScreen(capture).plans[0];
  assert.equal(plan.parent, 'CardList');
  assert.equal(plan.name, 'CardRow');
  assert.equal(plan.measured, true);
  assert.deepEqual(
    plan.regions.map((r) => [r.key, r.observed, r.shapes]),
    [
      ['selection', 8, 1],
      ['media', 8, 1],
      ['content', 8, 2],
      ['actions', 8, 1],
    ],
  );
  assert.equal(plan.recommended, undefined);
  assert.deepEqual(plan.options.hybrid?.bindings, ['fixed', 'fixed', 'slot', 'fixed']);
  assert.match(plan.options.hybrid!.api, /content: ReactNode/);
  assert.match(plan.options.hybrid!.composition, /\{props.content\}/);
  assert.match(plan.options.composite!.composition, /<Content value=\{props.content\}/);
  assert.match(plan.options.slot!.usage, /media=\{<Media item=\{item\}/);
});

test('실측 영역 키는 빈도순 정렬이나 중간 생략, 같은 역할의 반복에도 원본 그룹 기준이다', () => {
  const short = row([[0], [2, 3], [5]], 2);
  const repeated = row([[0], [1], [2, 3], [2, 3], [4]], 5);
  const { regions, ...legacy } = fixed;
  const plan = compileScreen({ ...capture, groups: [short, legacy, repeated] }).plans[0];
  assert.equal(plan.measured, false);
  assert.deepEqual(plan.groupKeys, {
    0: ['selection', 'content', 'actions'],
    2: ['selection', 'media', 'content', 'content2', 'actions'],
  });
  assert.match(plan.options.layered!.composition, /data.content2 != null && \(<Content2 /);
  assert.match(plan.options.layered!.composition, /props.slots\?\.content2 \?\? defaults.content2/);
});

test('완성형은 행 데이터를 받고 기본 선택 상태를 관리하되 외부 제어 시 자체 상태를 덮어쓰지 않는다', () => {
  const plan = compileScreen(capture).plans[0];
  const managed = plan.options.managed!;
  assert.equal(plan.recommended, undefined);
  assert.deepEqual(managed.bindings, ['managed', 'managed', 'managed', 'managed']);
  assert.match(managed.api, /data: CardRowData/);
  assert.match(managed.api, /defaultState\?: Partial<CardRowState>/);
  assert.match(managed.composition, /props.state \?\? local/);
  assert.match(managed.composition, /if \(props.state === undefined\) setLocal\(next\)/);
  assert.match(managed.composition, /props.onStateChange\?\.\(next\)/);
  assert.match(managed.composition, /checked=\{state.selection\}/);
  assert.match(managed.usage, /<CardRow data=\{item\} \/>/);
  assert.match(managed.usage, /onStateChange=\{setState\}/);
  assert.doesNotMatch(managed.api, /slots|ReactNode/);
});

test('단계별 계약은 동일한 행의 기본 렌더링과 본문 속성 변경, 본문 교체를 함께 제공한다', () => {
  const layered = compileScreen(capture).plans[0].options.layered!;
  assert.deepEqual(layered.bindings, ['override', 'override', 'override', 'override']);
  assert.match(layered.api, /slots\?: Partial<CardRowSlots>/);
  assert.match(layered.composition, /props.slots\?\.content \?\? defaults.content/);
  assert.match(layered.composition, /<Content \{\.\.\.props.slotProps\?\.content\} data=\{data.content\}/);
  const examples = layered.usage.split('<CardRow data={item}').slice(1);
  assert.equal(examples.length, 3);
  assert.doesNotMatch(examples[0], /slotProps|slots=/);
  assert.match(examples[1], /slotProps=\{\{ content:/);
  assert.doesNotMatch(examples[1], /slots=/);
  assert.match(examples[2], /slots=\{\{ content: CustomContent/);
});

test('검증된 슬라이더는 단독·내부 상태·교체형 제안 모두 숫자 범위와 숫자 이벤트를 전달한다', () => {
  const [plan] = compileScreen({ ...capture, variants: [{ role: 'slider', count: 1, style: { color: 'teal' } }], groups: [] }).plans;
  for (const mode of ['primitive', 'managed', 'layered'] as const) {
    const proposal = plan.options[mode]!;
    assert.match(proposal.api, /min: number; max: number; step\?: number/);
    assert.match(proposal.api, mode === 'primitive' ? /onChange: \(value: number\)/ : /slider: number;/);
    assert.match(proposal.composition, /<label[^>]*>\s*\{[\w.]+\.label\}\s*<input type="range" min=.*max=.*step=.*value=/);
    assert.match(proposal.composition, /e\.currentTarget\.valueAsNumber/);
    assert.doesNotMatch(proposal.composition, /<a |onPress|checked=/);
  }
});

test('숫자 칸과 색상 선택기는 문자열 상태를 유지하고 숫자 칸을 지웠다고 0을 저장하지 않는다', () => {
  for (const [role, type] of [['spinbutton','number'],['colorInput','color']]) {
    const [plan]=compileScreen({...capture,groups:[],variants:[{role,count:1,style:{color:'red'}}]}).plans;
    for(const mode of ['primitive','managed','layered'] as const) {
      const {composition,api}=plan.options[mode]!;
      assert.match(composition, /<label[^>]*>\s*\{[\w.]+\.label\}\s*<input/);
      assert.match(composition,new RegExp(`type="${type}"`));
      assert.match(composition,/e\.currentTarget\.value\b/);
      assert.doesNotMatch(composition,/valueAsNumber|parseInt|Number\(/);
      assert.match(api,mode==='primitive' ? /value: string/ : new RegExp(`${role}: string;`));
      if(type==='number')assert.match(composition,/min=.*max=.*step=/);
      else assert.doesNotMatch(composition,/min=|max=|step=/);
    }
  }
});

test('입력 단독 후보도 상태를 관리하고 정적 목록에는 불필요한 상태를 추가하지 않는다', () => {
  const [menu, input] = compileScreen({
    ...capture,
    variants: [...variants, { role: 'input', count: 1, style: { color: 'red' } }],
    groups: [{ parts: [1, 4, 1, 5], kind: 'menu', family: 1, align: 'left', count: 1 }],
  }).plans.filter((p) => p.name === 'LinkMenu' || p.name === 'Input');
  assert.doesNotMatch(menu.options.managed!.api, /useState|onStateChange/);
  assert.match(menu.options.managed!.composition, /data.items.map/);
  assert.equal(input.recommended, undefined);
  assert.deepEqual(input.groupKeys, {});
  assert.match(input.options.managed!.composition, /input: e.currentTarget.value/);
  assert.match(input.options.layered!.composition, /props.slots\?\.input \?\? defaults.input/);
});

test('한 번 생략된 영역은 선택 입력으로 남기며 스타일만 달라져도 슬롯을 강제하지 않는다', () => {
  const plan = compileScreen({ ...capture, groups: [fixed, row([[0], [2, 3], [5]], 3)] }).plans[0];
  assert.equal(plan.recommended, undefined);
  assert.match(plan.options.composite!.api, /media\?:/);
  assert.equal(plan.regions.find((r) => r.key === 'media')?.observed, 5);
});

test('이전 스냅샷은 영역을 추정으로 구분하고 영역이 겹치거나 누락된 자료를 받지 않는다', () => {
  const { regions, ...legacy } = fixed;
  assert.equal(compileScreen({ ...capture, groups: [legacy] }).plans[0].measured, false);
  for (const invalid of [
    regions.slice(0, -1),
    [...regions, { start: 2, end: 3, direction: 'row' as const }],
    [],
  ]) {
    assert.throws(() => compileScreen({ ...capture, groups: [{ ...fixed, regions: invalid }] }), /영역/);
  }
});
