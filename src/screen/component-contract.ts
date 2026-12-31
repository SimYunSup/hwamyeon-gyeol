import type { CardCheckboxProps, CardRadioProps } from '../../system/card-choice-props.ts';

export interface ComponentContract {
  signature: string;
  // null means required. An optional input without a default is marked '없음'.
  props: readonly (readonly [name: string, type: string, defaultValue: string | null, description: string])[];
  code: string;
  reason: string;
  boundary: string;
}

export type ChoiceKind = 'cardCheckbox' | 'cardRadio';
export interface ChoiceExample {
  legend: string;
  name: string;
  items: readonly (readonly [label: string, value: string])[];
}

export const choiceExamples: Record<ChoiceKind, ChoiceExample> = {
  cardCheckbox: {legend:'알림 받을 곳',name:'channels',items:[['이메일','email'],['문자 메시지','sms']]},
  cardRadio: {legend:'알림 주기',name:'frequency',items:[['매일','day'],['매주','week']]},
};

export function choiceCode(kind: ChoiceKind, props: CardCheckboxProps | CardRadioProps, example: ChoiceExample) {
  const { label, name, value, checked, disabled, hint } = props;
  const quote = (text: string) => JSON.stringify(text);
  const lines = [
    `  label: ${quote(label)},`,
    `  name: ${quote(name)},`,
    `  value: ${quote(value)},`,
  ];
  if (hint) lines.push(`  hint: ${quote(hint)},`);
  if (checked) lines.push('  checked: true,');
  if (disabled) lines.push('  disabled: true,');
  if ('indeterminate' in props && props.indeterminate) lines.push('  indeterminate: true,');
  const args = kind === 'cardCheckbox' ? 'checked, value' : 'value';
  lines.push(`  onChange: (${args}) => {`, `    console.log(${args});`, '  },');
  return [
    `import { ${kind} } from 'hwamyeon-gyeol';`,
    `import 'hwamyeon-gyeol/styles.css';`,
    '',
    `const first = ${kind}({`, ...lines, '});',
    ...(kind === 'cardRadio' ? [
      `const second = cardRadio({`,
      `  name: ${quote(name)}, label: ${quote(example.items[1][0])},`,
      `  value: ${quote(example.items[1][1])},`,
      '  onChange: value => console.log(value),',
      '});',
      `const group = document.createElement('fieldset');`,
      `const legend = document.createElement('legend');`,
      `legend.textContent = ${quote(example.legend)};`,
      'group.append(legend, first, second);',
      'document.body.append(group);',
    ] : ['document.body.append(first);']),
  ].join('\n');
}

export function choiceContract(kind: ChoiceKind, example: ChoiceExample): ComponentContract {
  const multiple = kind === 'cardCheckbox';
  const [label, value] = example.items[0];
  return {
    signature: `${kind}(props) → HTMLLabelElement`,
    props: [
      ['label', 'string', null, '카드에 표시할 선택지 이름'],
      ['name', 'string', null, multiple ? '폼에 선택한 값을 담을 필드 이름' : '같은 폼에서 하나만 선택할 카드끼리 공유하는 이름'],
      ['value', 'string', null, '선택했을 때 폼과 콜백에 전달하는 값'],
      ['checked', 'boolean', 'false', '처음 표시하거나 폼을 초기화했을 때의 선택 상태'],
      ['disabled', 'boolean', 'false', '선택과 키보드 접근을 막고 폼 전송에서 제외'],
      ['hint', 'string', '없음', '이름 아래에 덧붙일 설명'],
      ...(multiple ? [['indeterminate', 'boolean', 'false', '일부만 선택된 상태를 표시합니다. 전송 값은 checked가 결정합니다.'] as const] : []),
      ['onChange', multiple ? '(checked: boolean, value: string) => void' : '(value: string) => void', '없음',
        multiple ? '사용자가 선택하거나 해제하면 새 상태와 값을 전달' : '선택한 카드에서만 새 값을 전달합니다. 해제된 카드는 호출하지 않습니다.'],
    ],
    code: choiceCode(kind, { label, value, name: example.name }, example),
    reason: multiple ? '체크 표시와 텍스트를 한 레이블로 묶었습니다. 카드 안쪽 여백을 눌러도 다른 선택은 그대로입니다.' : '같은 이름의 라디오 입력을 묶었습니다. 다른 카드를 고르면 이전 선택이 풀리고 방향키로도 바꿀 수 있습니다.',
    boundary: multiple ? '선택 개수에 따른 안내나 특정 선택지의 예외는 이 입력을 쓰는 화면이 처리합니다.' : '그룹별 초기값과 선택 후 다음 단계로 넘어가는 조건은 화면에서 정합니다.',
  };
}

// Only pass locally rendered markup as the specimen. All contract text, including source code, is escaped.
export function contractHTML(contract: ComponentContract, specimen = '') {
  const esc = (text: string) => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const rows = contract.props.map(([name,type,initial,help]) => `<tr>
    <th scope="row"><code>${esc(name)}</code></th><td><code>${esc(type)}</code></td>
    <td>${initial === null ? '<strong>필수</strong>' : '선택'}</td><td>${initial === null ? '—' : `<code>${esc(initial)}</code>`}</td>
    <td>${esc(help)}</td></tr>`).join('');
  return `<div class="component-api">
    <div class="api-demo-code">
      <div class="api-demo"><div class="api-label">미리보기</div><div class="api-stage">${specimen}</div></div>
      <div class="api-usage"><div class="api-label">사용 코드</div><pre tabindex="0" role="region" aria-label="사용 코드"><code>${esc(contract.code)}</code></pre></div>
      <div class="api-inputs">
        <div class="api-title"><b>Props</b><code>${esc(contract.signature)}</code></div>
        <table class="api-props" aria-label="Props"><thead><tr><th scope="col">이름</th><th scope="col">타입</th><th scope="col">구분</th><th scope="col">기본값</th><th scope="col">역할</th></tr></thead><tbody>${rows}</tbody></table>
      </div>
      <div class="api-reason"><b>이렇게 나눈 이유</b><p>${esc(contract.reason)}</p><p>${esc(contract.boundary)}</p></div>
    </div>
  </div>`;
}
