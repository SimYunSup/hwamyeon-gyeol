import {
  badge,
  button,
  card,
  chips,
  confirmDialog,
  field,
  popover,
  rating,
  ratingInput,
  selection,
  stepper,
} from './index.ts';
import type { Size } from './index.ts';
import { createTheme } from './theme.ts';

const root = document.body;
const styles = getComputedStyle(root);
const initial = styles.getPropertyValue('--ds-brand').trim();
const color = document.querySelector<HTMLInputElement>('#color')!;
const hex = document.querySelector<HTMLInputElement>('#hex')!;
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
let css: string;
function applyTheme(value: string) {
  const valid = /^#[0-9a-f]{6}$/i.test(value);
  hex.setAttribute('aria-invalid', String(!valid));
  save.disabled = !valid;
  if (!valid) {
    contrast.textContent = '색상은 # 뒤에 16진수 여섯 자리를 입력하세요.';
    return;
  }
  color.value = value;
  if (hex.value.toLowerCase() !== value.toLowerCase()) hex.value = value.toUpperCase();
  const theme = createTheme(value);
  css = theme.css;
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
  contrast.textContent = `기본·호버·누름 중 최저 글자 대비 ${minimum.toFixed(2)}:1`;
}
color.oninput = () => applyTheme(color.value);
hex.oninput = () => applyTheme(hex.value);
document.querySelector<HTMLButtonElement>('#reset')!.onclick = () => applyTheme(initial);
save.onclick = () => {
  const href = URL.createObjectURL(new Blob([css], { type: 'text/css' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = 'theme.css';
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};
applyTheme(initial);

const sizes: Size[] = ['sm', 'md', 'lg', 'xl'];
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
      size: 'sm',
      onClick: () => {
        feedback.textContent = `${label} · ${variant} 버튼을 눌렀습니다.`;
      },
    }),
  );
}
actionRow.append(button('비활성', { disabled: true, size: 'sm' }));
document.querySelector('#buttons')!.append(actionRow, feedback);
document.querySelector('#size')!.append(
  selection('버튼 크기', ['작게', '보통', '크게', '아주 크게'], (i) => {
    for (const el of actionRow.querySelectorAll('button')) el.dataset.size = sizes[i];
  }),
);
const title = field({ id: 'subject', label: '제목', placeholder: '제목을 입력하세요.', required: true });
const place = field({ id: 'place', label: '장소', placeholder: '건물과 층을 입력하세요.', required: true });
place.setError('장소를 입력해 주세요.');
for (const item of [title, place])
  item.input.addEventListener('blur', () => {
    if (!item.input.value.trim()) item.setError('필수 항목입니다.');
  });
document.querySelector('#fields')!.append(title.root, place.root);
const badges = document.createElement('div');
badges.className = 'row';
badges.append(
  badge('진행 중'),
  badge('완료', 'success'),
  badge('확인 필요', 'danger'),
  badge('종료', 'neutral'),
);
document.querySelector('#options')!.append(
  chips('filter', '목록 필터', [
    { value: 'all', label: '전체', checked: true },
    { value: 'active', label: '진행 중' },
    { value: 'done', label: '완료' },
    { value: 'archived', label: '보관됨', disabled: true },
  ]),
  badges,
);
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
for (const step of [1, 2, 3, 4, 6, 8, 10]) {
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
