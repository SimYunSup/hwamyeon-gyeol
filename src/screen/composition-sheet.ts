import type { inputComposition } from '../../system/input-composition.ts';
import { contractHTML } from './component-contract.ts';
import { exampleResult, type ExampleView } from './composition-example.ts';
import { previewProperties, type PreviewProperty } from './input-checks.ts';
import type { InputDesign } from './input-design.ts';

export interface CompositionExample {
  definition: InputDesign['definition'];
  label: string;
  values: Record<string, number>;
  views: Record<string, ExampleView>;
}

// Only the example supplies values and rendering rules. Keep them out of the
// exported component, which takes the caller's actual calculations and views.
export function compositionExample(design: InputDesign): CompositionExample {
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
) {
  const { definition, label, values, views } = example;
  const stage = root.querySelector<HTMLElement>('.api-stage')!;
  const status = stage.querySelector('output')!;
  const component = compose(definition)({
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
    status.value = '처음 값으로 돌아왔습니다.';
  };
  stage.querySelector('.composition-events')!.before(component.element);
}

export function moduleSource({ id, definition }: InputDesign) {
  const rows = (items: readonly object[]) => items.map((item) => `    ${JSON.stringify(item)},`).join('\n');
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

function replayDetails({ replay, screen }: InputDesign) {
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
    <summary>설계안 동작 대조 · ${state}${replay.steps.length ? ` · ${replay.steps.length}단계` : ''}</summary>
    ${replay.issue ? `<strong>${replay.issue}</strong>` : ''}
    ${replay.status === 'invalid' ? '' : '<p>예시 값을 연이어 바꾸고 직접 되돌린 뒤, 다시 편집해 초기화 버튼을 시험합니다. 원본에 기록된 반응 방향과 미리보기 속성을 대조하며 원본 계산식은 검증하지 않습니다.</p>'}
    ${rows.length ? `<ol>${rows.join('')}</ol>` : ''}</details>`;
}

export function compositionTemplate(design: InputDesign, example: CompositionExample) {
  const { id, title, screen, label, evidence, changes, definition } = design;
  const source = moduleSource(design);
  const code = usage(design, example, source);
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
  const stage = `<div class="composition-note"><strong>동작 예시</strong> · 0~100의 임의 값과 예시 계산을 사용합니다. 원본 계산식은 확인하지 않았습니다.</div>
    <div class="composition-events"><output>입력을 바꾸면 연결된 위치가 표시됩니다.</output><button type="button">초기화</button></div>`;
  // Names, IDs and property labels above come from our vocabulary, never from page text.
  return `<template data-component="${id}" data-title="${title}" data-screen="${screen}" data-label="${label}">
    <div class="composition-source"><span>확인한 방향만 연결한 화면별 설계안 · 공용 승인 전</span>
      <a download="${id}.js" href="data:text/javascript;charset=utf-8,${encodeURIComponent(source)}">컴포넌트 코드 받기</a></div>
    ${replayDetails(design)}
    ${contractHTML({ ...design, code }, stage)}
    <div class="composition-evidence"><h3>사용 근거 · 확인한 입력과 결과</h3>
      <p>번호를 누르면 조작 전 원본과 검증 내역을 볼 수 있습니다. 화살표는 직접 확인한 방향입니다.</p>
      <ul>${connections.join('')}</ul></div>
  </template>`;
}
