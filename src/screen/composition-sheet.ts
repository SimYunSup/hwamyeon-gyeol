import type { inputComposition } from '../../system/input-composition.ts';
import type { unitInputs, UnitInputDefinition } from '../../system/unit-inputs.ts';
import { contractHTML } from './component-contract.ts';
import { exampleResult, type ExampleView } from './composition-example.ts';
import { previewProperties, type PreviewProperty } from './input-checks.ts';
import type { InputDesign } from './input-design.ts';

export interface CompositionExample {
  definition: InputDesign['definition'];
  conversion?: UnitInputDefinition;
  label: string;
  values: Record<string, number>;
  views: Record<string, ExampleView>;
}

// A measured converter starts blank. Other designs get illustrative data
// here, never in the exported module.
export function compositionExample(design: InputDesign): CompositionExample {
  if (design.conversion) return { definition:design.definition, conversion:design.conversion, label:design.label, values:{}, views:{} };
  const { fields, outputs } = design.definition;
  const values: Record<string, number> = {};
  const views: Record<string, ExampleView> = {};
  for (const field of fields) values[field.id] = 24;
  for (const output of outputs) {
    const sources = fields
      .filter((field) => field.targets.includes(output.id))
      .map(({ id }) => {
        const changes = design.changes.filter(
          (c) => c.source === id && (c.target === output.id || output.kind === 'code'),
        );
        return { id, properties: [...new Set(changes.flatMap((c) => c.properties))] };
      });
    views[output.id] = { kind: output.kind, sources };
  }
  return { definition: design.definition, label: design.label, values, views };
}

// Embedded in the offline board. Only our own functions run, not the displayed source.
export function mountComposition(
  root: HTMLElement,
  example: CompositionExample,
  compose: typeof inputComposition,
  result: typeof exampleResult,
  convert: typeof unitInputs | null,
) {
  const { definition, label, values, views } = example;
  const stage = root.querySelector<HTMLElement>('.api-stage');
  if (!stage) return;
  const status = stage.querySelector('output')!;
  // UnitInputs announces the formatted peer values, not just the edited field.
  if (example.conversion) status.setAttribute('aria-live', 'off');
  const component = example.conversion ? convert!(example.conversion)({
    label,
    onChange(source, next) {
      const field = definition.fields.find(f => f.id === source)!;
      status.value = next[source] === null ? '모든 입력을 비웠습니다.' : `${field.label} 기준으로 환산했습니다.`;
    },
  }) : compose(definition)({
    label,
    values,
    derive: (_target, source, next) => next[source],
    render: (target, next) => result(views[target], next),
    onChange(source, next) {
      const field = definition.fields.find((f) => f.id === source)!;
      status.value = `${source} = ${next[source]} → ${field.targets.join(', ')}`;
    },
  });
  stage.querySelector('button')!.onclick = () => {
    component.reset();
    status.value = example.conversion ? '모든 입력을 비웠습니다.' : '처음 값으로 돌아왔습니다.';
  };
  stage.querySelector('.composition-events')!.before(component.element);
}

export function moduleSource({ id, definition, conversion }: InputDesign) {
  const rows = (items: readonly object[]) => items.map((item) => `    ${JSON.stringify(item)},`).join('\n');
  if (conversion) return `import { unitInputs } from 'hwamyeon-gyeol';
import 'hwamyeon-gyeol/styles.css';

export const ${id} = unitInputs({
  fields: [
${rows(conversion.fields)}
  ],
  rules: [
${rows(conversion.rules)}
  ],
});`;
  return `import { inputComposition } from 'hwamyeon-gyeol';
import 'hwamyeon-gyeol/styles.css';

export const ${id} = inputComposition({
  fields: [
${rows(definition.fields)}
  ],
  outputs: ${definition.outputs.length ? `[\n${rows(definition.outputs)}\n  ]` : '[]'},
});`;
}

function usage(design: InputDesign, example: CompositionExample, source: string) {
  if (design.conversion) return `${source}

const demo = ${design.id}({ label: ${JSON.stringify(design.label)} });
document.body.append(demo.element);`;
  const { views, values } = example;
  const derive = design.props.some(([name]) => name === 'derive');
  const render = design.definition.outputs.length > 0;
  const lines = [source, '', '// 예시 전용 · 실제 계산과 결과 표시는 호출부에서 정합니다.'];
  if (render) lines.push(`const views = ${JSON.stringify(views)};`);
  lines.push(
    `const demo = ${design.id}({`,
    `  label: ${JSON.stringify(design.label)},`,
    `  values: ${JSON.stringify(values)},`,
  );
  if (derive) lines.push('  derive: (_target, source, next) => next[source],');
  if (render) lines.push('  render: (target, next) => exampleResult(views[target], next),');
  lines.push(
    '  onChange: (source, next) => console.log(source, next),',
    '});',
    'document.body.append(demo.element);',
  );
  if (render) lines.push('', String(exampleResult));
  return lines.join('\n');
}

function functionDetails({ conversion, replay }: InputDesign) {
  const check = replay?.functional;
  const status = check?.status ?? 'unverified';
  const title = { match:'검증값 일치', mismatch:'불일치', invalid:'실행 무효', unverified:'미검증' }[status];
  const number = (n: number) => String(Number(n.toPrecision(12)));
  const first = check?.first;
  const count = check?.total ? ` · ${check.passed}/${check.total}개 입력` : '';
  const mismatch = first ? `<p>${first.source+1}번에 ${first.input || '빈 값'} 입력 → ${first.target+1}번 · 원본 ${first.expected || '빈 값'} / 설계안 ${first.actual || '빈 값'}</p>` : '';
  let details = '';
  if (conversion && status === 'match') {
    const {fields, rules} = conversion;
    const bounds = fields.map(field => {
      const range = [field.min !== undefined && `${number(field.min)} 이상`, field.max !== undefined && `${number(field.max)} 이하`].filter(Boolean).join(' · ');
      const step = field.step === 'any' ? '간격 제한 없음' : field.step === undefined ? '간격 미지정' : `간격 ${field.step}`;
      return `<li><b>${field.label}</b> · ${range || '범위 미지정'} · ${step}</li>`;
    });
    const terms = (n: number) => n ? ` ${n > 0 ? '+' : '−'} ${number(Math.abs(n))}` : '';
    const formulas = rules.map(({source, target, format}) => {
      const from = fields.find(f => f.id === source)!, to = fields.find(f => f.id === target)!;
      const x = from.offset ? `(x${terms(-from.offset)})` : 'x';
      const result = `${x}${from.scale === 1 ? '' : ` ÷ ${number(from.scale)}`}${to.scale === 1 ? '' : ` × ${number(to.scale)}`}${terms(to.offset)}`;
      const precision = format.digits === 'raw' ? '원래 정밀도' : format.digits === 0 ? '정수' : `${format.trim ? '최대 ' : ''}소수 ${format.digits}자리`;
      return `<li>${from.label} → ${to.label} · <code>${result}</code> · ${precision}</li>`;
    });
    details = `<p>표시 형식을 정할 때 쓰지 않은 값으로 원본과 모듈을 비교했습니다. 시험하지 않은 값까지 보장하지 않습니다.</p>
      <details><summary>원본 범위와 환산식 보기</summary><ul>${bounds.join('')}</ul><ul>${formulas.join('')}</ul></details>`;
  }
  return `<div class="composition-function" data-status="${status}"><strong>계산 기능 · ${title}${count}</strong>
    ${check?.issue ? `<p>${check.issue}</p>` : ''}${mismatch}${details}</div>`;
}

function replayDetails({ replay, screen, conversion }: InputDesign) {
  if (!replay) return '';
  const state = { match: '일치', partial: '부분 일치', mismatch: '불일치', invalid: '실행 무효' }[replay.status];
  const phases = { edit: '첫 편집', again: '연속 편집', return: '직접 복원', beforeReset: '다시 편집', reset: '초기화 버튼' };
  const positions = (ids: number[]) => ids.map(i => `${i + 1}번`).join(', ') || '없음';
  const properties = (keys: PreviewProperty[]) => keys.map(k => previewProperties[k]).join('·') || '없음';
  const rows = replay.steps.filter(step => step.issue || step.phase === 'reset').map(step => {
    const label = `${step.source + 1}번 ${step.control === 'slider' ? '슬라이더' : '숫자 입력'}`;
    return `<li><a href="#input-effects-${screen}-${step.source}">${label}</a>
      <span>기록 ${positions(step.expected)} → 실행 ${positions(step.changed)}</span>
      ${step.previews?.map(p => `<span>${p.target + 1}번 미리보기 · ${properties(p.expected)} → ${properties(p.changed)}</span>`).join('') ?? ''}
      <b>${step.issue ? `첫 불일치 · ${phases[step.phase]}${step.remaining ? ` · 남은 위치 ${positions(step.remaining)}` : ''}` : '초점·직접 복원·초기화 일치'}</b></li>`;
  });
  return `<details class="composition-replay" data-status="${replay.status}"${replay.status === 'match' ? '' : ' open'}>
    <summary>입력 관계 대조 · ${state}${replay.steps.length ? ` · ${replay.steps.length}단계` : ''}</summary>
    ${replay.issue ? `<strong>${replay.issue}</strong>` : ''}
    ${replay.status === 'invalid' ? '' : conversion
      ? '<p>각 입력에서 실제로 바뀐 위치와 초점을 확인하고 직접 비우기와 초기화 버튼을 따로 시험합니다. 환산 결과는 계산 기능에서 확인하세요.</p>'
      : '<p>예시 값을 연이어 바꾸고 직접 되돌린 뒤, 다시 편집해 초기화 버튼을 시험합니다. 원본에 기록된 반응 방향과 미리보기 속성을 대조합니다.</p>'}
    ${rows.length ? `<ol>${rows.join('')}</ol>` : ''}</details>`;
}

export function compositionTemplate(design: InputDesign, example: CompositionExample) {
  const { id, title, screen, label, evidence, changes, definition } = design;
  const blocked = design.conversion && (design.replay?.status !== 'match' || design.replay.functional.status !== 'match');
  const source = blocked ? '' : moduleSource(design);
  const link = (key: string) => {
    const { node } = evidence.find((item) => item.id === key)!;
    return `<a href="#input-effects-${screen}-${node}">${key}</a>`;
  };
  const connections = definition.fields
    .filter((field) => field.targets.length)
    .map((field) => {
      const targets = field.targets.map((target) => {
        const change = changes.find((c) => c.target === target && c.source === field.id);
        return (
          link(target) + (change ? ` (${change.properties.map((p) => previewProperties[p]).join('·')})` : '')
        );
      });
      const check = evidence.find((item) => item.id === field.id)!.check;
      const pair =
        check === undefined
          ? ''
          : ` · <a href="#input-check-screen-${screen}-result-${check}">SliderInput 검증</a>`;
      return `<li>${link(field.id)} → ${targets.join(', ')}${pair}</li>`;
    });
  const hint = design.conversion
    ? '<strong>단위 변환</strong> · 원하는 칸에 숫자를 입력하세요. 한 칸을 비우면 모두 지워집니다.'
    : '<strong>연결 예시</strong> · 0~100의 임의 값과 예시 계산을 사용합니다. 원본 계산식은 확인하지 않았습니다.';
  const stage = `<div class="composition-note">${hint}</div>
    <div class="composition-events"><output>${design.conversion ? '환산할 값을 입력하세요.' : '입력을 바꾸면 연결된 위치가 표시됩니다.'}</output><button type="button">초기화</button></div>`;
  // Names, IDs and property labels above come from our vocabulary, never from page text.
  return `<template data-component="${id}" data-title="${title}" data-screen="${screen}" data-label="${label}">
    <div class="composition-source"><span>확인한 방향만 연결한 화면별 설계안 · 공용 승인 전</span>
      ${blocked ? '환산 모듈 검증 전 · 내보내기 보류' : `<a download="${id}.js" href="data:text/javascript;charset=utf-8,${encodeURIComponent(source)}">컴포넌트 코드 받기</a>`}</div>
    ${functionDetails(design)}
    ${replayDetails(design)}
    ${blocked ? '' : contractHTML({ ...design, code:usage(design, example, source) }, stage)}
    <div class="composition-evidence"><h3>사용 근거 · 확인한 입력과 결과</h3>
      <p>번호를 누르면 조작 전 원본과 검증 내역을 볼 수 있습니다. 화살표는 직접 확인한 방향입니다.</p>
      <ul>${connections.join('')}</ul></div>
  </template>`;
}
