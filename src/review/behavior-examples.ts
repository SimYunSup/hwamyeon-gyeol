import { badge, button, cardCheckbox, cardRadio, rating, ratingInput } from '../../system/index.ts';

type ChoiceId = 'single' | 'multiple';
type CopyId = 'copy-command' | 'copy-table';
type CheckId = 'plain' | 'guidance';
type ButtonFactory = (label: string) => HTMLButtonElement;
type ChoiceFactory = (label: string, name: string, value: string) => HTMLLabelElement;

const nativeButton: ButtonFactory = (label) => {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = label;
  return control;
};

function textElement<K extends keyof HTMLElementTagNameMap>(tag: K, text: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function resetControl(makeButton: ButtonFactory, reset?: () => void): HTMLButtonElement {
  const control = makeButton('초기화');
  control.id = 'reset';
  if (reset) control.addEventListener('click', reset);
  document.body.append(control);
  return control;
}

function nativeChoice(type: 'radio' | 'checkbox'): ChoiceFactory {
  return (label, name, value) => {
    const wrapper = document.createElement('label');
    const control = document.createElement('input');
    control.type = type;
    control.name = name;
    control.value = value;
    wrapper.append(control, textElement('span', label));
    return wrapper;
  };
}

function choiceControls(id: ChoiceId, create: ChoiceFactory) {
  const group = document.createElement('fieldset');
  group.append(textElement('legend', id === 'single' ? '한 가지 선택' : '여러 가지 선택'));
  const first = create('첫 번째 항목', 'items', 'first');
  const second = create('두 번째 항목', 'items', 'second');
  first.querySelector('input')!.id = 'first';
  second.querySelector('input')!.id = 'second';
  group.append(first, second);
  document.body.append(group);
  return {
    first: first.querySelector('input')!,
    second: second.querySelector('input')!,
  };
}

function mountOriginalChoice(id: ChoiceId) {
  const { first, second } = choiceControls(id, nativeChoice(id === 'single' ? 'radio' : 'checkbox'));
  resetControl(nativeButton, () => {
    first.checked = false;
    second.checked = false;
  });
}

function mountProposalChoice(id: ChoiceId) {
  const create: ChoiceFactory = id === 'single'
    ? (label, name, value) => cardRadio({ label, name, value })
    : (label, name, value) => cardCheckbox({ label, name, value });
  const controls = choiceControls(id, create);
  resetControl(button, () => {
    for (const input of [controls.first, controls.second]) input.checked = false;
  });
}

const copyValues = {
  'copy-command': 'npm ci',
  'copy-table': 'build-42',
} as const;

function copyLayout(id: CopyId, makeButton: ButtonFactory) {
  const source = textElement('span', copyValues[id]);
  source.id = 'source';
  const copy = makeButton('복사');
  copy.id = 'copy';
  if (id === 'copy-command') {
    const paragraph = document.createElement('p');
    paragraph.append('설치 명령: ', source, ' ', copy);
    document.body.append(paragraph);
  } else {
    const table = document.createElement('table');
    table.append(textElement('caption', '배포 결과'));
    const heading = table.createTHead().insertRow();
    const name = textElement('th', '항목');
    name.scope = 'col';
    const value = textElement('th', '값');
    value.scope = 'col';
    const action = textElement('th', '작업');
    action.scope = 'col';
    heading.append(name, value, action);
    const row = table.createTBody().insertRow();
    const rowName = textElement('th', '빌드 번호');
    rowName.scope = 'row';
    const cell = document.createElement('td');
    cell.append(source);
    const actionCell = document.createElement('td');
    actionCell.append(copy);
    row.append(rowName, cell, actionCell);
    document.body.append(table);
  }
  const other = textElement('span', '다른 값');
  other.id = 'other';
  const notice = document.createElement('output');
  notice.id = 'notice';
  document.body.append(other, notice);
  return { source, copy, notice };
}

function mountOriginalCopy(id: CopyId) {
  const { source, copy, notice } = copyLayout(id, nativeButton);
  let generation = 0;
  copy.addEventListener('click', async () => {
    const pending = ++generation;
    notice.textContent = '';
    try {
      await navigator.clipboard.writeText(source.textContent ?? '');
    } catch {
      if (generation === pending && document.activeElement === copy) notice.textContent = '복사 거절';
      return;
    }
    if (generation === pending && document.activeElement === copy) notice.textContent = '복사 완료';
  });
  copy.addEventListener('blur', () => {
    generation++;
    notice.textContent = '';
  });
  resetControl(nativeButton, () => {
    generation++;
    notice.textContent = '';
  });
}

function mountProposalCopy(id: CopyId) {
  const { source, copy, notice } = copyLayout(id, button);
  let request = 0;
  copy.addEventListener('click', () => {
    const current = ++request;
    notice.textContent = '';
    navigator.clipboard.writeText(source.textContent ?? '').then(
      () => {
        if (current === request && document.activeElement === copy) notice.textContent = '복사 완료';
      },
      () => {
        if (current === request && document.activeElement === copy) notice.textContent = '복사 거절';
      },
    );
  });
  copy.addEventListener('blur', () => {
    request++;
    notice.textContent = '';
  });
  resetControl(button, () => {
    request++;
    notice.textContent = '';
  });
}

function originalRatingInput() {
  const group = document.createElement('fieldset');
  group.append(textElement('legend', '평점 입력'));
  const result = document.createElement('output');
  result.id = 'result';
  result.textContent = '미선택';
  const choices: HTMLInputElement[] = [];
  for (let score = 1; score <= 5; score++) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'score';
    input.value = String(score);
    input.id = score === 1 ? 'first' : score === 2 ? 'second' : `score-${score}`;
    label.append(input, `${score}점`);
    group.append(label);
    choices.push(input);
  }
  group.append(result);
  group.addEventListener('change', () => {
    result.textContent = `${choices.find((input) => input.checked)!.value}점`;
  });
  document.body.append(group);
  resetControl(nativeButton, () => {
    for (const input of choices) input.checked = false;
    result.textContent = '미선택';
  });
}

function proposalRatingInput() {
  const group = ratingInput('평점 입력', 0, undefined, { count: 5, max: 5 });
  const choices = group.querySelectorAll<HTMLInputElement>('input');
  choices[0].id = 'first';
  choices[1].id = 'second';
  const result = group.querySelector('output')!;
  result.id = 'result';
  document.body.append(group);
  resetControl(button, () => {
    for (const input of choices) input.checked = false;
    for (const label of group.querySelectorAll('label')) label.classList.remove('is-filled');
    result.textContent = '미선택';
  });
}

function mountOriginalRating(readOnly: boolean) {
  if (!readOnly) {
    originalRatingInput();
    return;
  }
  const display = textElement('span', '★★★☆☆ 3.0');
  display.id = 'rating';
  display.setAttribute('role', 'img');
  display.setAttribute('aria-label', '평점 5점 만점에 3.0점');
  document.body.append(display);
  resetControl(nativeButton);
}

function mountProposalRating(readOnly: boolean) {
  if (!readOnly) {
    proposalRatingInput();
    return;
  }
  const display = rating('평점', 3, { count: 5, max: 5 });
  display.id = 'rating';
  document.body.append(display);
  resetControl(button);
}

function statusContent(history: boolean, makeStatus: (label: string, tone: 'success' | 'danger' | 'neutral') => HTMLElement) {
  const current = makeStatus('정상', 'success');
  current.id = 'current';
  document.body.append(textElement('h2', '현재 상태'), current);
  if (history) {
    const previous = makeStatus('6월 1일 · 장애', 'danger');
    previous.id = 'previous';
    const missing = makeStatus('6월 2일 · 기록 없음', 'neutral');
    missing.id = 'missing';
    document.body.append(textElement('h2', '기간별 이력'), previous, missing);
  }
}

function checkControls(id: CheckId, create: ChoiceFactory) {
  const group = document.createElement('fieldset');
  group.append(textElement('legend', '항목 선택'));
  const a = create('첫 번째 항목', 'checks', 'first');
  const b = create('두 번째 항목', 'checks', 'second');
  const first = a.querySelector('input')!;
  const second = b.querySelector('input')!;
  first.id = 'first';
  second.id = 'second';
  group.append(a, b);
  const count = document.createElement('output');
  count.id = 'count';
  count.textContent = '0/2';
  document.body.append(group, count);
  let notice: HTMLOutputElement | undefined;
  if (id === 'guidance') {
    notice = document.createElement('output');
    notice.id = 'notice';
    notice.textContent = '선택하세요';
    document.body.append(notice);
  }
  return { group, first, second, count, notice };
}

function mountOriginalChecks(id: CheckId) {
  const controls = checkControls(id, nativeChoice('checkbox'));
  const { group, first, second, count, notice } = controls;
  function update() {
    const selected = Number(first.checked) + Number(second.checked);
    count.textContent = `${selected}/2`;
    if (notice) notice.textContent = selected === 0 ? '선택하세요' : selected === 1 ? '한 개 더 선택하세요' : '준비 완료';
  }
  group.addEventListener('change', update);
  resetControl(nativeButton, () => {
    first.checked = false;
    second.checked = false;
    update();
  });
}

function mountProposalChecks(id: CheckId) {
  const { group, first, second, count, notice } = checkControls(id, (label, name, value) =>
    cardCheckbox({ label, name, value }));
  const inputs = [first, second];
  function refresh() {
    const selected = inputs.filter((input) => input.checked).length;
    count.textContent = `${selected}/2`;
    if (notice) {
      const messages = ['선택하세요', '한 개 더 선택하세요', '준비 완료'];
      notice.textContent = messages[selected];
    }
  }
  group.addEventListener('change', refresh);
  resetControl(button, () => {
    inputs.forEach((input) => { input.checked = false; });
    refresh();
  });
}

export function mountOriginal(id: string): void {
  switch (id) {
    case 'single': case 'multiple': mountOriginalChoice(id); break;
    case 'copy-command': case 'copy-table': mountOriginalCopy(id); break;
    case 'rating-read': mountOriginalRating(true); break;
    case 'rating-edit': mountOriginalRating(false); break;
    case 'current': case 'history':
      statusContent(id === 'history', (label) => textElement('span', label));
      resetControl(nativeButton);
      break;
    case 'plain': case 'guidance': mountOriginalChecks(id); break;
    default: throw new RangeError(`지원하지 않는 예제: ${id}`);
  }
}

export function mountProposal(id: string): void {
  switch (id) {
    case 'single': case 'multiple': mountProposalChoice(id); break;
    case 'copy-command': case 'copy-table': mountProposalCopy(id); break;
    case 'rating-read': mountProposalRating(true); break;
    case 'rating-edit': mountProposalRating(false); break;
    case 'current': case 'history':
      statusContent(id === 'history', badge);
      resetControl(button);
      break;
    case 'plain': case 'guidance': mountProposalChecks(id); break;
    default: throw new RangeError(`지원하지 않는 예제: ${id}`);
  }
}
