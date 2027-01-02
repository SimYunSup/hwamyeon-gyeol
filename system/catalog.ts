import {
  badge,
  button,
  buttonSizes,
  card,
  cardCheckbox,
  cardRadio,
  carousel,
  confirmDialog,
  dimensionInput,
  hexColorInput,
  sliderInput,
  field,
  popover,
  rating,
  ratingInput,
  removableChip,
  stepSlider,
  selection,
  stepper,
} from './index.ts';
import { createTheme } from './theme.ts';
import { choiceCode, choiceContract, choiceExamples, contractHTML } from '../src/screen/component-contract.ts';
import { mountChoicePreview } from '../src/screen/choice-preview.ts';
import { numberContracts } from '../src/screen/number-contracts.ts';
import { chipExample } from '../src/review/chip-example.ts';
import { inputCompositionExample, unitInputsExample } from '../src/review/input-examples.ts';

const root = document.body;
const styles = getComputedStyle(root);
const initial = styles.getPropertyValue('--ds-brand').trim();
const contrast = document.querySelector<HTMLOutputElement>('#contrast')!;
const save = document.querySelector<HTMLButtonElement>('#export')!;
const palette = document.querySelector('#palette')!;
const swatches = ['배경', '테두리', '기본', '호버', '누름'].map((label) => {
  const box = document.createElement('div');
  box.className = 'swatch';
  const name = document.createElement('b');
  name.textContent = label;
  const value = document.createElement('span');
  box.append(name, value);
  palette.append(box);
  return { box, value };
});
const ramp = document.querySelector('#brand-scale')!;
let css: string;
let contrastSummary: string;
function applyTheme(value: string) {
  const theme = createTheme(value);
  css = theme.css;
  ramp.replaceChildren(
    ...theme.steps.map(({ role, background, foreground }) => {
      const cell = document.createElement('span');
      cell.style.backgroundColor = `var(${role})`;
      cell.style.color = foreground;
      cell.title = role;
      cell.textContent = `${role.slice(-2)}${background === value.toUpperCase() ? ' · 기본' : ''}\n${background}`;
      return cell;
    }),
  );
  for (const [key, token] of Object.entries(theme.tokens)) root.style.setProperty(key, token);
  let minimum = Infinity;
  for (const [index, sample] of theme.swatches.entries()) {
    const swatch = swatches[index];
    swatch.box.style.backgroundColor = sample.background;
    swatch.box.style.color = sample.foreground;
    swatch.value.textContent = sample.background;
    if (sample.role === 'brand' || sample.role === 'hover' || sample.role === 'pressed')
      minimum = Math.min(minimum, sample.ratio);
  }
  contrast.textContent = contrastSummary = `기본·호버·누름 중 최저 글자 대비 ${Math.floor(minimum * 100) / 100}:1`;
}
const color = hexColorInput({
  label: '기본색', value: initial, onChange: applyTheme,
  onInvalid(invalid) {
    save.disabled = invalid;
    contrast.textContent = invalid ? '색상 코드를 완성하면 대비를 확인할 수 있습니다.' : contrastSummary;
  },
});
save.before(color.element);
document.querySelector<HTMLButtonElement>('#reset')!.onclick = () => {
  color.update({value: initial});
  save.disabled = false;
  applyTheme(initial);
};
save.onclick = () => {
  const href = URL.createObjectURL(new Blob([css], { type: 'text/css' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = 'theme.css';
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};
applyTheme(initial);

const initialSize = 'sm';
const actionRow = document.createElement('div');
actionRow.className = 'row';
const feedback = document.createElement('output');
feedback.className = 'ds-hint';
feedback.textContent = '버튼을 눌러 동작을 확인하세요.';
for (const [variant, label] of [
  ['primary', '저장'],
  ['outline', '취소'],
  ['soft', '추가'],
  ['ghost', '건너뛰기'],
  ['danger', '삭제'],
] as const) {
  actionRow.append(
    button(label, {
      variant,
      size: initialSize,
      onClick: () => {
        feedback.textContent = `${label} · ${variant} 버튼을 눌렀습니다.`;
      },
    }),
  );
}
actionRow.append(button('비활성', { disabled: true, size: initialSize }));
document.querySelector('#buttons')!.append(actionRow, feedback);

for (const kind of ['dimensionInput','sliderInput'] as const) {
  const panel = document.getElementById(kind)!;
  panel.innerHTML = contractHTML(numberContracts[kind]);
  const stage = panel.querySelector('.api-stage')!;
  if (kind === 'dimensionInput') {
    const guide = document.createElement('output');
    guide.textContent = '비율을 잠근 상태와 풀었을 때를 비교해 보세요.';
    const size = dimensionInput({label:'작업 영역',unit:'px',width:1200,height:800,
      onInvalid: invalid => {guide.hidden = invalid;},
      onChange: ({width,height,locked}) => {guide.value = `${width} × ${height} px · 비율 ${locked?'잠금':'해제'}`;}});
    stage.append(size.element,guide);
  } else {
    const tile = document.createElement('div');
    tile.className='position-sample';
    const position = sliderInput({label:'가로 위치',unit:'px',min:-100,max:100,value:-18,
      onChange:value=>tile.style.setProperty('--offset',`${value}px`)});
    const opacity = sliderInput({label:'불투명도',min:0,max:1,step:0.01,value:0.38,
      onChange:value=>tile.style.setProperty('--opacity',String(value))});
    stage.append(tile,position.element,opacity.element);
  }
}
document.getElementById('inputComposition')!.append(inputCompositionExample());
document.getElementById('unitInputs')!.append(unitInputsExample());
for (const kind of ['cardCheckbox', 'cardRadio'] as const) {
  const panel = document.getElementById(kind)!;
  const example = choiceExamples[kind];
  panel.innerHTML = contractHTML(choiceContract(kind,example));
  mountChoicePreview(panel,kind,example,{cardCheckbox,cardRadio},choiceCode);
}
document.querySelector('#size')!.append(
  selection(
    '버튼 크기',
    buttonSizes.map((size) => size.toUpperCase()),
    (i) => {
      for (const el of actionRow.querySelectorAll('button')) el.dataset.size = buttonSizes[i];
    },
    buttonSizes.indexOf(initialSize),
  ),
);
const title = field({ id: 'subject', label: '제목', placeholder: '제목을 입력하세요.', required: true });
const place = field({ id: 'place', label: '장소', placeholder: '건물과 층을 입력하세요.', required: true });
place.setError('장소를 입력해 주세요.');
for (const [item, message] of [[title, '제목을 입력해 주세요.'], [place, '장소를 입력해 주세요.']] as const)
  item.input.addEventListener('blur', () => {
    if (!item.input.value.trim()) item.setError(message);
  });
const inline = field({ id: 'address', label: '웹 주소', placeholder: 'example.org', borderless: true });
const address = document.createElement('div');
address.className = 'ds-input-group';
const prefix = document.createElement('span');
prefix.textContent = 'https://';
prefix.id = 'address-prefix';
inline.input.setAttribute('aria-describedby', prefix.id);
prefix.style.paddingInlineStart = 'var(--ds-space-3)';
address.append(prefix, inline.input);
inline.root.insertBefore(address, inline.root.querySelector('.ds-error'));
document.querySelector('#fields')!.append(title.root, place.root, inline.root);
const badges = document.createElement('div');
badges.className = 'row';
badges.append(
  badge('진행 중'),
  badge('완료', 'success'),
  badge('확인 필요', 'danger'),
  badge('종료', 'neutral'),
);
document.querySelector('#options')!.append(chipExample(['진행 중', '완료', '보관됨']));
document.querySelector('#badges')!.append(badges);
const status = document.createElement('output');
status.textContent = '작성 중인 문서';
const dialog = confirmDialog({
  id: 'publish',
  title: '작성을 완료할까요?',
  description: '미리보기의 문서 상태만 변경합니다.',
  confirm: '완료',
  onConfirm: () => {
    status.textContent = '작성 완료';
  },
});
const open = button('확인 창 열기', { onClick: () => dialog.showModal() });
const summary = card(status, open);
summary.classList.add('summary');
document.querySelector('#composition')!.append(summary, dialog);

const count = document.createElement('output');
count.textContent = '2개 선택';
const quantity = stepper({
  label: '수량',
  value: 2,
  max: 5,
  onChange: (n) => {
    count.textContent = `${n}개 선택`;
  },
});
const help = button('수량 안내', { variant: 'outline' });
const guide = popover(help, '한 번에 1개부터 5개까지 선택할 수 있습니다.');
document.querySelector('#quantity')!.append(quantity, count, help, guide);
document.querySelector('#scores')!.append(rating('평균 평점', 9.1), ratingInput('내 별점'));
const levels = ['낮음', '보통', '높음', '전체'];
const applied = document.createElement('div');
const level = stepSlider({ label: '우선순위', options: levels, index: 1, onChange: showLevel });
function showLevel(index: number) {
  applied.replaceChildren();
  if (index === levels.length - 1) {
    applied.textContent = '모든 우선순위';
    return;
  }
  applied.append(
    removableChip(`우선순위: ${levels[index]}`, () => {
      level.set(levels.length - 1);
      showLevel(levels.length - 1);
      level.root.querySelector('input')!.focus();
    }),
  );
}
showLevel(1);
document.querySelector('#level-filter')!.append(level.root, applied);
const featured = ['최근 업데이트', '자주 묻는 질문', '설정 안내'].map((label) => {
  const item = card(label);
  item.classList.add('summary');
  return item;
});
document.querySelector('#featured')!.append(carousel('추천 문서', featured));

function tokenRow(group: string, key: string, sample: HTMLElement) {
  const row = document.createElement('div');
  row.className = 'token';
  const code = document.createElement('code');
  code.textContent = `--ds-${key}${sample.title ? ' · ' + sample.title : ''}`;
  row.append(sample, code);
  document.getElementById(group)!.append(row);
}
for (const [key, text] of [
  ['display', '페이지 제목'],
  ['title', '영역 제목'],
  ['text', '본문 텍스트'],
  ['label', '입력 레이블'],
  ['caption', '보조 설명'],
]) {
  const sample = document.createElement('span');
  sample.style.font = `var(--ds-${key})`;
  sample.textContent = text;
  tokenRow('type', key, sample);
}
for (let step = 1; step <= 12; step++) {
  const sample = document.createElement('i');
  const key = `space-${step}`;
  sample.style.width = `var(--ds-${key})`;
  sample.title = styles.getPropertyValue(`--ds-${key}`);
  tokenRow('space', key, sample);
}
for (const role of ['ink', 'muted', 'danger', 'success', 'warning', 'info']) {
  const sample = document.createElement('em');
  sample.style.background = `var(--ds-${role})`;
  sample.title = styles.getPropertyValue(`--ds-${role}`);
  tokenRow('colors', role, sample);
}
const depth = document.querySelector('#depth')!;
depth.className = 'depth';
for (const [radius, shadow] of [
  ['sm', 1],
  ['md', 2],
  ['lg', 4],
]) {
  const sample = document.createElement('div');
  sample.style.borderRadius = `var(--ds-radius-${radius})`;
  sample.style.boxShadow = `var(--ds-shadow-${shadow})`;
  sample.textContent = `${radius} · ${styles.getPropertyValue(`--ds-radius-${radius}`)}`;
  sample.title = `--ds-radius-${radius} / --ds-shadow-${shadow}`;
  depth.append(sample);
}
